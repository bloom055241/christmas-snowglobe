import { detectDefaultLocale, TRANSLATIONS, type Locale, type StampId } from './i18n/translations';
import { SONG_ORDER, type CardState, type SceneRealm } from './state/cardState';
import { resolveCardStateFromUrl } from './state/shortLinks';
import { MusicBoxEngine } from './audio/musicBox';
import { SnowGlobeApp, type PickType } from './scene/SnowGlobeApp';
import { createOverlayController } from './ui/overlay';
import { createLetterCardController } from './ui/letterCard';
import { createShareModalController } from './ui/shareModal';
import { createTreasureHuntController } from './ui/treasureHunt';
import { createFrostWindowController } from './ui/frostWindow';

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function adaptUntouchedDefaults(state: CardState, fromLang: Locale, toLang: Locale): CardState {
  const oldDef = TRANSLATIONS[fromLang].defaults;
  const newDef = TRANSLATIONS[toLang].defaults;

  let to = state.to;
  if (to === oldDef.to) to = newDef.to;

  let from = state.from;
  if (from === oldDef.from) from = newDef.from;

  let message = state.message;
  for (const key of ['solstice', 'hearth', 'miles'] as const) {
    if (message === oldDef.presets[key]) {
      message = newDef.presets[key];
      break;
    }
  }

  return { ...state, lang: toLang, to, from, message };
}

function hoverTextForPick(locale: Locale, pickType: PickType | null): string | null {
  if (!pickType) return null;
  const h = TRANSLATIONS[locale].hover;
  switch (pickType) {
    case 'enter-cabin':
      return h.enterCabin;
    case 'exit-cabin':
      return h.exitCabin;
    case 'open-letter':
      return h.openLetter;
    case 'fireplace':
      return h.fireplace;
    case 'stocking':
      return h.stocking;
    case 'fox':
      return h.fox;
    case 'telescope':
      return h.telescope;
    case 'train':
      return h.train;
    case 'lamp':
      return h.lamp;
    case 'cocoa':
      return h.cocoa;
    case 'gramophone':
      return h.gramophone;
    case 'piano':
      return h.piano;
    case 'nutcracker':
      return h.nutcracker;
    case 'clock':
      return h.clock;
    case 'gift':
      return h.gift;
    case 'star':
      return h.star;
    case 'ornament':
      return h.ornament;
    case 'tree-surface':
      return h.treeSurface;
    default:
      return null;
  }
}

async function bootstrap(): Promise<void> {
  const host = document.getElementById('canvas-host')!;
  const fallback = document.getElementById('webgl-fallback')!;

  const fallbackLocale = detectDefaultLocale();
  let cardState: CardState = await resolveCardStateFromUrl(window.location.href, fallbackLocale);
  let activeLocale: Locale = cardState.lang;

  if (!hasWebGL()) {
    const t = TRANSLATIONS[activeLocale];
    document.getElementById('fallback-title')!.textContent = t.webglFallbackTitle;
    document.getElementById('fallback-body')!.textContent = t.webglFallbackBody;
    fallback.hidden = false;
    document.body.classList.add('is-ready');
    return;
  }

  const audio = new MusicBoxEngine();
  await audio.refreshDevManifest();
  audio.setSong(cardState.song, false);

  let fortuneCursor = 0;

  const updatePlaque = () => {
    const t = TRANSLATIONS[activeLocale];
    const cleanTo = cardState.to.trim() || t.defaults.to;
    app.setPlaqueText(t.plaqueFor(cleanTo), t.plaqueDateLine);
  };

  const originalCheck = (s: CardState['song']) => audio.hasOriginalAudio(s);

  const syncAllLocaleUI = () => {
    overlay.applyLocale(activeLocale, cardState, app.getRealm(), app.getTotalUserOrnamentCount());
    overlay.setMusicUI(audio.getPlaying(), audio.getSong(), originalCheck);
    letterCard.applyLocale(activeLocale, cardState);
    shareModal.applyLocale(activeLocale);
    treasureHunt.applyLocale(activeLocale);
    frostWindow.applyLocale(activeLocale);
    updatePlaque();
  };

  const triggerStamp = (id: StampId, fallbackToast?: string, toastDuration = 2800) => {
    const res = treasureHunt.unlock(id);
    const t = TRANSLATIONS[activeLocale];
    if (res.milestone === 'finale') {
      app.launchFireworksShow(true);
      audio.playFireworksShow(true);
      overlay.showToast(t.toasts.huntFinaleUnlocked, 5200);
      return;
    }
    if (res.milestone === 'half') {
      app.launchFireworksShow(false);
      audio.playFireworksShow(false);
      overlay.showToast(t.toasts.huntHalfMilestone, 4200);
      return;
    }
    if (res.newlyUnlocked) {
      audio.playStampCollected();
      overlay.showToast(t.toasts.stampUnlocked(t.hunt.stamps[id].title, res.count, res.total), 3400);
      return;
    }
    if (fallbackToast) {
      overlay.showToast(fallbackToast, toastDuration);
    }
  };

  const treasureHunt = createTreasureHuntController(() => {
    app.launchFireworksShow(true);
    audio.playFireworksShow(true);
    overlay.showToast(TRANSLATIONS[activeLocale].toasts.huntFinaleUnlocked, 4600);
  });

  const frostWindow = createFrostWindowController({
    onOpen: () => {
      app.setFrostWindowFocus(true);
    },
    onClose: () => {
      app.setFrostWindowFocus(false);
    },
    onBreathFog: () => {
      audio.playBreathFog();
    },
    onFirstDrawingComplete: () => {
      triggerStamp('frost-draw');
    },
  });

  const letterCard = createLetterCardController(() => {
    shareModal.open(cardState);
  });

  const shareModal = createShareModalController({
    getLocale: () => activeLocale,
    getCurrentOrnaments: () => app.getAllUserOrnaments(),
    onLiveChange: (next) => {
      cardState = next;
      updatePlaque();
      app.setMood(next.mood);
      overlay.setMoodUI(next.mood);
      overlay.applyState(next);
      if (audio.getSong() !== next.song) {
        audio.setSong(next.song, true);
        overlay.setMusicUI(audio.getPlaying(), next.song, originalCheck);
      }
    },
    onPreviewRecipient: (next) => {
      cardState = next;
      updatePlaque();
      app.setMood(next.mood);
      overlay.setMoodUI(next.mood);
      if (app.getRealm() !== next.startRealm) {
        app.switchRealm(next.startRealm);
      }
      overlay.showOpeningVeil(next);
    },
    onCopied: (msg) => {
      overlay.showToast(msg);
    },
  });

  const overlay = createOverlayController({
    onEnvelopeOpened: () => {
      audio.playEnvelopeOpen();
    },
    onOpenKeepsake: () => {
      app.playOpeningSweep();
      audio.setIndoorMix(app.getRealm() === 'indoor' ? 1 : 0);
      audio.start();
      app.setMusicPlaying(true);
      overlay.setMusicUI(true, audio.getSong(), originalCheck);
    },
    onToggleRealm: () => {
      const dest: SceneRealm = app.getRealm() === 'outdoor' ? 'indoor' : 'outdoor';
      app.switchRealm(dest);
    },
    onShakeSnow: () => {
      app.shakeSnow(1.0);
      audio.playSnowShake();
      triggerStamp('shake-snow');
    },
    onChangeOuterSnow: (level) => {
      app.setOuterSnowIntensity(level);
    },
    onToggleWishMode: (enabled) => {
      app.setWishMode(enabled);
      if (enabled) {
        overlay.showToast(TRANSLATIONS[activeLocale].toasts.wishModeHint, 2600);
      }
    },
    onSelectColor: (color) => {
      app.setSelectedOrnamentColor(color);
      audio.playChimeNote();
    },
    onLightTree: () => {
      app.igniteActiveTree();
    },
    onToggleMusic: () => {
      const playing = audio.toggle();
      app.setMusicPlaying(playing);
      overlay.setMusicUI(playing, audio.getSong(), originalCheck);
    },
    onSelectSong: (song) => {
      cardState = { ...cardState, song };
      audio.setSong(song, true);
      if (!audio.getPlaying()) {
        audio.start();
        app.setMusicPlaying(true);
      }
      overlay.setMusicUI(true, song, originalCheck);
    },
    onImportAudioFiles: (files) => {
      const result = audio.importLocalFiles(files);
      if (result.count > 0) {
        cardState = { ...cardState, song: result.targetSong };
        app.setMusicPlaying(true);
        overlay.setMusicUI(true, result.targetSong, originalCheck);
        overlay.showToast(TRANSLATIONS[activeLocale].audioImportedToast(result.count), 3200);
      }
    },
    onOpenLetter: () => {
      audio.playChimeNote(6);
      letterCard.open(cardState);
    },
    onOpenShare: () => {
      shareModal.open(cardState);
    },
    onOpenHunt: () => {
      audio.playChimeNote(4);
      treasureHunt.open();
    },
    onSelectMood: (mood) => {
      cardState = { ...cardState, mood };
      app.setMood(mood);
      audio.playChimeNote(mood === 'aurora' ? 2 : mood === 'hearth' ? 5 : 7);
      const t = TRANSLATIONS[activeLocale];
      overlay.showToast(t.toasts.moodSwitched(t.moods[mood]), 2400);
    },
    onSummonSleigh: () => {
      app.summonSleigh();
      app.spawnShootingStar();
      audio.playSleighBells();
      triggerStamp('sky-wish', TRANSLATIONS[activeLocale].toasts.sleighSummoned, 3400);
    },
    onOpenFrostWindow: () => {
      if (app.getRealm() === 'indoor') {
        frostWindow.open();
      }
    },
    onVirtualLandscapeChange: (active) => {
      app.setVirtualLandscape(active);
    },
    onToggleLanguage: () => {
      const nextLang: Locale = activeLocale === 'zh' ? 'en' : 'zh';
      cardState = adaptUntouchedDefaults(cardState, activeLocale, nextLang);
      activeLocale = nextLang;
      syncAllLocaleUI();
    },
  });

  const initialPack = TRANSLATIONS[activeLocale];
  const app = new SnowGlobeApp(
    host,
    initialPack.plaqueFor(cardState.to.trim() || initialPack.defaults.to),
    initialPack.plaqueDateLine,
    cardState.startRealm,
    cardState.mood,
    {
      onRealmTransitionStart: (target) => {
        audio.playPortalChime(target === 'indoor');
      },
      onInteriorMixChange: (mix) => {
        audio.setIndoorMix(mix);
      },
      onRealmChanged: (realm) => {
        overlay.setRealmUI(realm);
        audio.setIndoorMix(realm === 'indoor' ? 1 : 0);
        if (realm === 'indoor') {
          triggerStamp('enter-cabin');
        } else if (frostWindow.isOpen()) {
          frostWindow.close();
        }
      },
      onOrnamentPlaced: (totalCount) => {
        audio.playChimeNote();
        overlay.setWishCount(totalCount);
        const t = TRANSLATIONS[activeLocale].toasts;
        triggerStamp('hang-wish', totalCount % 5 === 0 ? t.wishMilestone : t.wishHung, 2400);
      },
      onOrnamentChimed: (chimeIdx) => {
        audio.playChimeNote(chimeIdx);
      },
      onStarIgnited: () => {
        audio.playStarIgnition();
        triggerStamp('light-tree');
      },
      onGiftUnwrapped: (giftIndex, opened) => {
        audio.playGiftUnwrap();
        if (opened) {
          const fortunes = TRANSLATIONS[activeLocale].defaults.giftFortunes;
          const note = fortunes[(giftIndex + fortuneCursor++) % fortunes.length];
          triggerStamp('gift-open', note, 4400);
        }
      },
      onOpenLetter: () => {
        audio.playChimeNote(5);
        letterCard.open(cardState);
      },
      onFireplaceStoked: () => {
        audio.playSnowShake();
        triggerStamp('cozy-hearth', TRANSLATIONS[activeLocale].toasts.fireplaceStoked, 2500);
      },
      onStockingPopped: () => {
        audio.playConfettiPop();
        triggerStamp('stocking', TRANSLATIONS[activeLocale].toasts.stockingPopped, 2800);
      },
      onFoxPetted: () => {
        audio.playCatPurr();
        triggerStamp('fox', TRANSLATIONS[activeLocale].toasts.foxPetted, 3200);
      },
      onTelescopeAimed: () => {
        audio.playSleighBells();
        triggerStamp('sky-wish', TRANSLATIONS[activeLocale].toasts.telescopeAimed, 3400);
      },
      onSkyStarWished: () => {
        audio.playShootingStar();
        triggerStamp('sky-wish', TRANSLATIONS[activeLocale].toasts.skyStarWished, 3000);
      },
      onTrainBoosted: () => {
        audio.playTrainWhistle();
        overlay.showToast(TRANSLATIONS[activeLocale].toasts.trainBoosted, 3000);
      },
      onLampToggled: (isOn) => {
        audio.playLampClick();
        const t = TRANSLATIONS[activeLocale].toasts;
        overlay.showToast(isOn ? t.lampOn : t.lampOff, 2600);
      },
      onCocoaSipped: () => {
        audio.playChimeNote(3);
        triggerStamp('cozy-hearth', TRANSLATIONS[activeLocale].toasts.cocoaSipped, 2800);
      },
      onGramophoneClicked: () => {
        const curIdx = SONG_ORDER.indexOf(audio.getSong());
        const nextSong = SONG_ORDER[(curIdx + 1) % SONG_ORDER.length];
        cardState = { ...cardState, song: nextSong };
        audio.setSong(nextSong, true);
        if (!audio.getPlaying()) {
          audio.start();
          app.setMusicPlaying(true);
        }
        overlay.setMusicUI(true, nextSong, originalCheck);
        overlay.showToast(
          TRANSLATIONS[activeLocale].toasts.gramophoneSwitched(
            TRANSLATIONS[activeLocale].songs[nextSong],
          ),
          3200,
        );
      },
      onPianoPlayed: (chordIndex) => {
        audio.playPianoChord(chordIndex);
        overlay.showToast(TRANSLATIONS[activeLocale].toasts.pianoPlayed, 2400);
      },
      onNutcrackerSaluted: () => {
        audio.playNutcrackerMarch();
        overlay.showToast(TRANSLATIONS[activeLocale].toasts.nutcrackerSaluted, 2800);
      },
      onClockChimed: () => {
        audio.playClockChime();
        overlay.showToast(TRANSLATIONS[activeLocale].toasts.clockChimed, 2800);
      },
      onHoverTarget: (pickType) => {
        overlay.setHoverHint(hoverTextForPick(activeLocale, pickType));
      },
      onFirstInteraction: () => {
        overlay.fadeHint();
      },
    },
  );

  audio.setNotePulseListener((strength) => {
    app.pulseMusic(strength);
  });

  if (cardState.ornaments.length > 0) {
    app.loadSavedOrnaments(cardState.ornaments);
  }

  syncAllLocaleUI();

  await app.initialize();

  // Reveal the already-live 3D winter night & launch the flying wax-sealed envelope smoothly (zero FOUC/pop-in!)
  requestAnimationFrame(() => {
    document.body.classList.add('is-ready');
    const curtain = document.getElementById('boot-curtain');
    if (curtain) {
      window.setTimeout(() => curtain.remove(), 600);
    }
  });

  // Re-engrave the 3D brass dedication plaque once webfonts finish loading
  if (document.fonts && document.fonts.ready) {
    void document.fonts.ready.then(() => {
      updatePlaque();
    });
  }

  window.addEventListener('hashchange', () => {
    void (async () => {
      const updated = await resolveCardStateFromUrl(window.location.href, activeLocale);
    cardState = updated;
    activeLocale = updated.lang;
    app.setMood(updated.mood);
    app.loadSavedOrnaments(updated.ornaments);
    audio.setSong(updated.song, audio.getPlaying());
    syncAllLocaleUI();
    overlay.setMusicUI(audio.getPlaying(), updated.song, originalCheck);
      if (app.getRealm() !== updated.startRealm) {
        app.switchRealm(updated.startRealm);
      }
    })();
  });

  window.addEventListener('keydown', (e) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.key === 'Escape') {
      if (frostWindow.isOpen()) frostWindow.close();
      if (treasureHunt.isOpen()) treasureHunt.close();
      if (letterCard.isOpen()) letterCard.close();
      if (shareModal.isOpen()) shareModal.close();
      return;
    }

    if (isTyping) return;

    if (e.code === 'Space') {
      e.preventDefault();
      app.shakeSnow(1.0);
      audio.playSnowShake();
    } else if (e.key.toLowerCase() === 'i') {
      const dest: SceneRealm = app.getRealm() === 'outdoor' ? 'indoor' : 'outdoor';
      app.switchRealm(dest);
    } else if (e.key.toLowerCase() === 'l') {
      app.igniteActiveTree();
    } else if (e.key.toLowerCase() === 'm') {
      const playing = audio.toggle();
      app.setMusicPlaying(playing);
      overlay.setMusicUI(playing, audio.getSong(), originalCheck);
    }
  });
}

void bootstrap();
