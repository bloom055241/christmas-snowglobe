import { TRANSLATIONS, type Locale } from '../i18n/translations';
import type { AmbientMood, CardState, OrnamentColorId, SceneRealm, SongId } from '../state/cardState';

export interface OverlayHandlers {
  onEnvelopeOpened?: () => void;
  onOpenKeepsake: () => void;
  onToggleRealm: () => void;
  onShakeSnow: () => void;
  onChangeOuterSnow: (level: number) => void;
  onToggleWishMode: (enabled: boolean) => void;
  onSelectColor: (color: OrnamentColorId) => void;
  onLightTree: () => void;
  onToggleMusic: () => void;
  onSelectSong: (song: SongId) => void;
  onImportAudioFiles: (files: FileList) => void;
  onOpenLetter: () => void;
  onOpenShare: () => void;
  onOpenHunt: () => void;
  onSelectMood: (mood: AmbientMood) => void;
  onSummonSleigh: () => void;
  onOpenFrostWindow: () => void;
  onVirtualLandscapeChange: (active: boolean) => void;
  onToggleLanguage: () => void;
}

export interface OverlayController {
  applyLocale: (locale: Locale, state: CardState, activeRealm: SceneRealm, wishCount: number) => void;
  applyState: (state: CardState) => void;
  showOpeningVeil: (state: CardState) => void;
  dismissOpeningVeil: () => void;
  setRealmUI: (realm: SceneRealm) => void;
  setMoodUI: (mood: AmbientMood) => void;
  setMusicUI: (playing: boolean, song: SongId, originalCheck: (s: SongId) => boolean) => void;
  setWishModeUI: (enabled: boolean) => void;
  setWishCount: (count: number) => void;
  setHoverHint: (label: string | null) => void;
  fadeHint: () => void;
  showToast: (text: string, durationMs?: number) => void;
}

export function createOverlayController(handlers: OverlayHandlers): OverlayController {
  const openingVeil = document.getElementById('opening-veil')!;
  const envelopeStage = document.getElementById('envelope-stage')!;
  const envelopeFlight = document.getElementById('envelope-flight')!;
  const flyingEnvelopeBtn = document.getElementById('flying-envelope-btn') as HTMLButtonElement;
  const envelopeKicker = document.getElementById('envelope-kicker')!;
  const envelopeSub = document.getElementById('envelope-sub')!;
  const envelopeCue = document.getElementById('envelope-cue')!;
  const openingRecipient = document.getElementById('opening-recipient')!;
  const openingLetterStage = document.getElementById('opening-letter-stage')!;
  const openingLetterDate = document.getElementById('opening-letter-date')!;
  const openingLetterSalutation = document.getElementById('opening-letter-salutation')!;
  const openingLetterMessage = document.getElementById('opening-letter-message')!;
  const openingSubtitle = document.getElementById('opening-subtitle')!;
  const openingFrom = document.getElementById('opening-from')!;
  const openGlobeBtn = document.getElementById('open-globe-btn')!;
  const openGlobeLabel = document.getElementById('open-globe-label')!;
  const openingLangBtn = document.getElementById('opening-lang-btn')!;

  const topBar = document.getElementById('top-bar')!;
  const ambientQuickbar = document.getElementById('ambient-quickbar')!;
  const bottomDockWrap = document.getElementById('bottom-dock-wrap')!;
  const hudBrandTitle = document.getElementById('hud-brand-title')!;
  const hudDedication = document.getElementById('hud-dedication')!;
  const brandCardTrigger = document.getElementById('brand-card-trigger')!;
  const hudLangBtn = document.getElementById('hud-lang-btn')!;
  const hudHuntBtn = document.getElementById('hud-hunt-btn')!;
  const hudCardBtn = document.getElementById('hud-card-btn')!;
  const hudCardLabel = document.getElementById('hud-card-label')!;
  const hudShareBtn = document.getElementById('hud-share-btn')!;
  const hudShareLabel = document.getElementById('hud-share-label')!;
  const motionShakeBtn = document.getElementById('motion-shake-btn')!;
  const motionShakeLabel = document.getElementById('motion-shake-label')!;
  const moodPillGroup = document.getElementById('mood-pill-group')!;
  const moodDotBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.mood-dot-btn'));
  const sleighQuickBtn = document.getElementById('sleigh-quick-btn')!;
  const sleighQuickLabel = document.getElementById('sleigh-quick-label')!;
  const frostQuickBtn = document.getElementById('frost-quick-btn')!;
  const frostQuickLabel = document.getElementById('frost-quick-label')!;
  const landscapeToggleBtn = document.getElementById('landscape-toggle-btn') as HTMLButtonElement;
  const landscapeToggleLabel = document.getElementById('landscape-toggle-label')!;

  const sceneHint = document.getElementById('scene-hint')!;
  const snowTray = document.getElementById('snow-tray')!;
  const snowTrayLabel = document.getElementById('snow-tray-label')!;
  const outerSnowSlider = document.getElementById('outer-snow-slider') as HTMLInputElement;
  const outerSnowValue = document.getElementById('outer-snow-value')!;
  const snowTrayClose = document.getElementById('snow-tray-close')!;
  const snowPresetBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.snow-preset-btn'));
  const wishTray = document.getElementById('wish-tray')!;
  const wishTrayLabel = document.getElementById('wish-tray-label')!;
  const wishCounter = document.getElementById('wish-counter')!;
  const musicTray = document.getElementById('music-tray')!;

  const realmToggleBtn = document.getElementById('realm-toggle-btn')!;
  const realmToggleLabel = document.getElementById('realm-toggle-label')!;
  const realmIconIndoor = document.getElementById('realm-icon-indoor')!;
  const realmIconOutdoor = document.getElementById('realm-icon-outdoor')!;

  const shakeBtn = document.getElementById('shake-btn')!;
  const shakeBtnLabel = document.getElementById('shake-btn-label')!;
  const wishModeBtn = document.getElementById('wish-mode-btn')!;
  const wishModeLabel = document.getElementById('wish-mode-label')!;
  const lightTreeBtn = document.getElementById('light-tree-btn')!;
  const lightTreeLabel = document.getElementById('light-tree-label')!;
  const musicBtn = document.getElementById('music-btn')!;
  const musicBtnLabel = document.getElementById('music-btn-label')!;
  const musicPauseBtn = document.getElementById('music-pause-btn')!;
  const musicModeBadge = document.getElementById('music-mode-badge')!;
  const importAudioBtn = document.getElementById('import-audio-btn')!;
  const importAudioInput = document.getElementById('import-audio-input') as HTMLInputElement;
  const toastEl = document.getElementById('toast')!;

  const fallbackTitle = document.getElementById('fallback-title')!;
  const fallbackBody = document.getElementById('fallback-body')!;

  const swatches = Array.from(document.querySelectorAll<HTMLButtonElement>('.swatch'));
  const tuneBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.tune-btn[data-song]'));
  const langSpans = Array.from(document.querySelectorAll<HTMLElement>('[data-lang-opt]'));

  let currentLocale: Locale = 'zh';
  let currentRealm: SceneRealm = 'outdoor';
  let currentWishCount = 0;
  let wishModeActive = false;
  let musicPlayingState = false;
  let lastOriginalCheck: (s: SongId) => boolean = () => false;
  let hasFadedInitialHint = false;
  let defaultHintText = '';
  let toastTimeout: number | null = null;
  let envelopeOpenTimer: number | null = null;
  let isEnvelopeOpening = false;
  let lastShakeAt = 0;
  let virtualLandscapeActive = false;

  const showToast = (text: string, durationMs = 3400) => {
    toastEl.textContent = text;
    toastEl.hidden = false;
    requestAnimationFrame(() => {
      toastEl.classList.add('is-visible');
    });
    if (toastTimeout !== null) {
      window.clearTimeout(toastTimeout);
    }
    toastTimeout = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!toastEl.classList.contains('is-visible')) {
          toastEl.hidden = true;
        }
      }, 280);
    }, durationMs);
  };

  const applyState = (state: CardState) => {
    const t = TRANSLATIONS[currentLocale];
    const cleanTo = state.to.trim() || t.defaults.to;
    const isDefaultTo = cleanTo === 'You' || cleanTo === '你';
    openingRecipient.textContent = t.openingFor(cleanTo);
    hudDedication.textContent = t.brandFor(cleanTo);

    openingLetterDate.textContent = t.letter.date;
    openingLetterSalutation.textContent = isDefaultTo
      ? t.letter.salutationDefault
      : t.letter.salutationNamed(cleanTo);
    openingLetterMessage.textContent = state.message.trim() || t.defaults.presets.solstice;
    openingFrom.textContent = state.from.trim() || t.defaults.from;

    openingSubtitle.textContent =
      state.startRealm === 'indoor' ? t.openingSubIndoor : t.openingSubOutdoor;
    openGlobeLabel.textContent =
      state.startRealm === 'indoor' ? t.openingCtaIndoor : t.openingCtaOutdoor;
  };

  const setRealmUI = (realm: SceneRealm) => {
    currentRealm = realm;
    const t = TRANSLATIONS[currentLocale];
    document.body.dataset.realm = realm;
    if (realm === 'indoor') {
      realmToggleLabel.textContent = t.stepOutside;
      realmIconIndoor.setAttribute('hidden', '');
      realmIconOutdoor.removeAttribute('hidden');
      snowTray.hidden = true;
      sleighQuickBtn.hidden = true;
      frostQuickBtn.hidden = false;
      defaultHintText = t.defaultHintIndoor;
    } else {
      realmToggleLabel.textContent = t.stepInside;
      realmIconOutdoor.setAttribute('hidden', '');
      realmIconIndoor.removeAttribute('hidden');
      sleighQuickBtn.hidden = false;
      frostQuickBtn.hidden = true;
      defaultHintText = t.defaultHintOutdoor;
    }
    sceneHint.textContent = defaultHintText;
  };

  const setMoodUI = (mood: AmbientMood) => {
    moodDotBtns.forEach((btn) => {
      const active = btn.dataset.mood === mood;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  };

  const setMusicUI = (playing: boolean, song: SongId, originalCheck: (s: SongId) => boolean) => {
    musicPlayingState = playing;
    lastOriginalCheck = originalCheck;
    const t = TRANSLATIONS[currentLocale];
    musicBtn.setAttribute('aria-pressed', String(playing));
    musicBtnLabel.textContent = playing ? t.playing : t.music;
    musicPauseBtn.textContent = playing ? t.pause : t.play;
    importAudioBtn.textContent = t.importAudioBtn;

    const isOrig = originalCheck(song);
    musicModeBadge.textContent = isOrig ? `${t.audioModeOriginal} · ${t.songs[song]}` : t.audioModeFallback;
    musicModeBadge.classList.toggle('is-original', isOrig);

    tuneBtns.forEach((btn) => {
      const s = btn.dataset.song as SongId | undefined;
      if (s) {
        btn.textContent = t.songShort[s];
        btn.title = t.songs[s];
        btn.classList.toggle('has-original', originalCheck(s));
      }
      btn.classList.toggle('is-active', s === song);
    });
  };

  const applyLocale = (locale: Locale, state: CardState, activeRealm: SceneRealm, wishCount: number) => {
    currentLocale = locale;
    currentWishCount = wishCount;
    const t = TRANSLATIONS[locale];
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
    document.title = t.docTitle;

    langSpans.forEach((el) => {
      el.classList.toggle('is-current', el.dataset.langOpt === locale);
    });

    envelopeKicker.textContent = t.envelopeKicker;
    envelopeSub.textContent = t.envelopeSub;
    envelopeCue.textContent = t.envelopeCue;
    flyingEnvelopeBtn.setAttribute('aria-label', t.envelopeAria);
    hudBrandTitle.textContent = t.brandTitle;
    motionShakeLabel.textContent = t.enablePhoneShake;
    hudCardLabel.textContent = t.letterBtn;
    hudShareLabel.textContent = t.shareBtn;
    hudHuntBtn.title = t.hunt.title;
    moodPillGroup.setAttribute('aria-label', t.moodAria);
    moodDotBtns.forEach((btn) => {
      const m = btn.dataset.mood as AmbientMood | undefined;
      if (!m) return;
      btn.title = t.moods[m];
      btn.setAttribute('aria-label', t.moods[m]);
      const lbl = btn.querySelector<HTMLElement>('[data-mood-label]');
      if (lbl) lbl.textContent = t.moods[m];
    });
    sleighQuickLabel.textContent = t.sleighQuickBtn;
    frostQuickLabel.textContent = t.frostQuickBtn;
    landscapeToggleLabel.textContent = virtualLandscapeActive
      ? t.landscapeExitBtn
      : t.landscapeEnterBtn;
    shakeBtnLabel.textContent = t.shakeSnow;
    wishModeLabel.textContent = t.hangWish;
    lightTreeLabel.textContent = t.lightTree;
    wishTrayLabel.textContent = t.wishTrayLabel;
    wishCounter.textContent = t.wishCount(currentWishCount);
    snowTrayLabel.textContent = t.snowTrayLabel;
    const presetLabels: Record<string, string> = {
      '0': t.snowPresets.off,
      '45': t.snowPresets.light,
      '100': t.snowPresets.cozy,
      '155': t.snowPresets.heavy,
      '200': t.snowPresets.blizzard,
    };
    snowPresetBtns.forEach((btn) => {
      const k = btn.dataset.snow ?? '';
      if (presetLabels[k]) btn.textContent = presetLabels[k];
    });
    fallbackTitle.textContent = t.webglFallbackTitle;
    fallbackBody.textContent = t.webglFallbackBody;

    swatches.forEach((swatch) => {
      const col = swatch.dataset.color as OrnamentColorId | undefined;
      if (!col) return;
      swatch.title = t.colors[col];
      swatch.setAttribute('aria-label', t.colors[col]);
    });

    applyState(state);
    setRealmUI(activeRealm);
    setMoodUI(state.mood);
    setMusicUI(musicPlayingState, state.song, lastOriginalCheck);
  };

  const resetEnvelopeStage = () => {
    if (envelopeOpenTimer !== null) {
      window.clearTimeout(envelopeOpenTimer);
      envelopeOpenTimer = null;
    }
    isEnvelopeOpening = false;
    envelopeStage.hidden = false;
    envelopeStage.classList.remove('is-opening', 'is-exiting');
    openingLetterStage.hidden = true;
    flyingEnvelopeBtn.disabled = false;
    // Force reflow so the flying envelope trajectory replays cleanly on recipient preview
    envelopeFlight.style.animation = 'none';
    void envelopeFlight.offsetWidth;
    envelopeFlight.style.animation = '';
  };

  const dismissOpeningVeil = () => {
    openingVeil.classList.add('is-dismissed');
    topBar.classList.remove('is-hidden');
    ambientQuickbar.classList.remove('is-hidden');
    bottomDockWrap.classList.remove('is-hidden');
  };

  const showOpeningVeil = (state: CardState) => {
    applyState(state);
    resetEnvelopeStage();
    openingVeil.classList.remove('is-dismissed');
    topBar.classList.add('is-hidden');
    ambientQuickbar.classList.add('is-hidden');
    bottomDockWrap.classList.add('is-hidden');
  };

  const setWishModeUI = (enabled: boolean) => {
    wishModeActive = enabled;
    wishModeBtn.setAttribute('aria-pressed', String(enabled));
    wishTray.hidden = !enabled;
    if (enabled) {
      musicTray.hidden = true;
      snowTray.hidden = true;
    }
  };

  const applyOuterSnowPercent = (pct: number) => {
    const clamped = Math.max(0, Math.min(200, Math.round(pct)));
    outerSnowSlider.value = String(clamped);
    outerSnowValue.textContent = `${clamped}%`;
    snowPresetBtns.forEach((btn) => {
      const target = Number(btn.dataset.snow ?? -1);
      btn.classList.toggle('is-active', Math.abs(target - clamped) <= 12);
    });
    handlers.onChangeOuterSnow(clamped / 100);
  };

  // Subtle interactive 3D pointer tilt on the hovering envelope
  flyingEnvelopeBtn.addEventListener('pointermove', (ev) => {
    if (isEnvelopeOpening) return;
    const rect = flyingEnvelopeBtn.getBoundingClientRect();
    const nx = ((ev.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((ev.clientY - rect.top) / rect.height - 0.5) * 2;
    flyingEnvelopeBtn.style.setProperty('--tilt-y', `${(nx * 9).toFixed(2)}deg`);
    flyingEnvelopeBtn.style.setProperty('--tilt-x', `${(-ny * 7).toFixed(2)}deg`);
  });

  flyingEnvelopeBtn.addEventListener('pointerleave', () => {
    flyingEnvelopeBtn.style.setProperty('--tilt-x', '0deg');
    flyingEnvelopeBtn.style.setProperty('--tilt-y', '0deg');
  });

  // Click envelope -> break crimson wax seal -> flip 3D flap -> unfold opening letter
  flyingEnvelopeBtn.addEventListener('click', () => {
    if (isEnvelopeOpening) return;
    isEnvelopeOpening = true;
    flyingEnvelopeBtn.disabled = true;
    flyingEnvelopeBtn.style.setProperty('--tilt-x', '0deg');
    flyingEnvelopeBtn.style.setProperty('--tilt-y', '0deg');
    envelopeStage.classList.add('is-opening');
    handlers.onEnvelopeOpened?.();

    envelopeOpenTimer = window.setTimeout(() => {
      envelopeStage.classList.add('is-exiting');
      envelopeOpenTimer = window.setTimeout(() => {
        envelopeStage.hidden = true;
        openingLetterStage.hidden = false;
      }, 360);
    }, 640);
  });

  // Wire button listeners
  openGlobeBtn.addEventListener('click', () => {
    dismissOpeningVeil();
    handlers.onOpenKeepsake();
  });

  openingLangBtn.addEventListener('click', () => handlers.onToggleLanguage());
  hudLangBtn.addEventListener('click', () => handlers.onToggleLanguage());
  brandCardTrigger.addEventListener('click', () => handlers.onOpenLetter());
  hudCardBtn.addEventListener('click', () => handlers.onOpenLetter());
  hudShareBtn.addEventListener('click', () => handlers.onOpenShare());
  hudHuntBtn.addEventListener('click', () => handlers.onOpenHunt());
  moodDotBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mood = btn.dataset.mood as AmbientMood | undefined;
      if (!mood) return;
      setMoodUI(mood);
      handlers.onSelectMood(mood);
    });
  });
  sleighQuickBtn.addEventListener('click', () => handlers.onSummonSleigh());
  frostQuickBtn.addEventListener('click', () => handlers.onOpenFrostWindow());

  // 1-Tap Mobile Widescreen Landscape Button (instant 0ms 90deg stage rotation; works in iOS Safari, WeChat & portrait-locked phones!)
  const updateLandscapeButtonVisibility = () => {
    const minSide = Math.min(window.innerWidth, window.innerHeight);
    const isPhoneSize = minSide <= 540 || window.innerWidth <= 720;
    const isCoarse = window.matchMedia?.('(pointer: coarse)').matches === true && minSide <= 900;
    const isPhysicallyLandscape = window.innerWidth > window.innerHeight;

    // If user physically rotated phone to landscape while Virtual Landscape was on, auto-disable virtual rotation so it never double-rotates!
    if (virtualLandscapeActive && isPhysicallyLandscape) {
      virtualLandscapeActive = false;
      document.body.classList.remove('is-virtual-landscape');
      handlers.onVirtualLandscapeChange(false);
    }

    const showBtn = (isPhoneSize || isCoarse) && !isPhysicallyLandscape;
    landscapeToggleBtn.hidden = !showBtn;
    landscapeToggleBtn.setAttribute('aria-pressed', String(virtualLandscapeActive));
    landscapeToggleBtn.classList.toggle('is-active', virtualLandscapeActive);
    const t = TRANSLATIONS[currentLocale];
    landscapeToggleLabel.textContent = virtualLandscapeActive
      ? t.landscapeExitBtn
      : t.landscapeEnterBtn;
  };

  landscapeToggleBtn.addEventListener('click', () => {
    virtualLandscapeActive = !virtualLandscapeActive;
    document.body.classList.toggle('is-virtual-landscape', virtualLandscapeActive);
    handlers.onVirtualLandscapeChange(virtualLandscapeActive);
    if (virtualLandscapeActive) {
      showToast(TRANSLATIONS[currentLocale].landscapeTipToast, 3400);
    }
    updateLandscapeButtonVisibility();
  });

  window.addEventListener('resize', updateLandscapeButtonVisibility);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(updateLandscapeButtonVisibility, 150);
  });
  updateLandscapeButtonVisibility();

  realmToggleBtn.addEventListener('click', () => handlers.onToggleRealm());
  shakeBtn.addEventListener('click', () => {
    handlers.onShakeSnow();
    if (currentRealm === 'outdoor') {
      snowTray.hidden = !snowTray.hidden;
      if (!snowTray.hidden) {
        musicTray.hidden = true;
        if (wishModeActive) {
          setWishModeUI(false);
          handlers.onToggleWishMode(false);
        }
      }
    }
  });

  outerSnowSlider.addEventListener('input', () => {
    applyOuterSnowPercent(Number(outerSnowSlider.value));
  });

  snowPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.snow ?? 100);
      applyOuterSnowPercent(val);
    });
  });

  snowTrayClose.addEventListener('click', () => {
    snowTray.hidden = true;
  });

  wishModeBtn.addEventListener('click', () => {
    const next = !wishModeActive;
    setWishModeUI(next);
    handlers.onToggleWishMode(next);
  });

  swatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      const col = swatch.dataset.color as OrnamentColorId | undefined;
      if (!col) return;
      swatches.forEach((s) => s.classList.toggle('is-selected', s === swatch));
      handlers.onSelectColor(col);
    });
  });

  lightTreeBtn.addEventListener('click', () => handlers.onLightTree());

  musicBtn.addEventListener('click', () => {
    if (!musicPlayingState) {
      handlers.onToggleMusic();
      musicTray.hidden = false;
      if (wishModeActive) {
        setWishModeUI(false);
        handlers.onToggleWishMode(false);
      }
      return;
    }
    const willOpen = musicTray.hidden;
    musicTray.hidden = !willOpen;
    if (willOpen) {
      snowTray.hidden = true;
      if (wishModeActive) {
        setWishModeUI(false);
        handlers.onToggleWishMode(false);
      }
    }
  });

  musicPauseBtn.addEventListener('click', () => {
    handlers.onToggleMusic();
    if (!musicPlayingState) {
      musicTray.hidden = true;
    }
  });

  tuneBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const song = btn.dataset.song as SongId | undefined;
      if (!song) return;
      handlers.onSelectSong(song);
    });
  });

  importAudioBtn.addEventListener('click', () => {
    importAudioInput.click();
  });

  importAudioInput.addEventListener('change', () => {
    if (importAudioInput.files && importAudioInput.files.length > 0) {
      handlers.onImportAudioFiles(importAudioInput.files);
      importAudioInput.value = '';
    }
  });

  // Mobile physical shake-to-snow (only expose permission pill on genuine coarse-pointer mobile screens)
  const attachMotionListener = () => {
    window.addEventListener('devicemotion', (ev) => {
      const acc = ev.accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.hypot(acc.x ?? 0, acc.y ?? 0, acc.z ?? 0);
      const now = performance.now();
      if (mag > 22 && now - lastShakeAt > 1100) {
        lastShakeAt = now;
        handlers.onShakeSnow();
      }
    });
  };

  const MotionCtor = window.DeviceMotionEvent as unknown as
    | (typeof DeviceMotionEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
    | undefined;
  const isMobileCoarse =
    window.matchMedia?.('(pointer: coarse)').matches === true && window.innerWidth <= 900;
  if (isMobileCoarse && MotionCtor) {
    if (typeof MotionCtor.requestPermission === 'function') {
      motionShakeBtn.hidden = false;
      motionShakeBtn.addEventListener('click', async () => {
        try {
          const result = await MotionCtor.requestPermission!();
          if (result === 'granted') {
            attachMotionListener();
            motionShakeBtn.hidden = true;
            showToast(TRANSLATIONS[currentLocale].phoneShakeEnabledToast);
          }
        } catch {
          motionShakeBtn.hidden = true;
        }
      });
    } else {
      attachMotionListener();
    }
  }

  return {
    applyLocale,
    applyState,
    showOpeningVeil,
    dismissOpeningVeil,
    setRealmUI,
    setMoodUI,
    setMusicUI,
    setWishModeUI,
    setWishCount(count: number) {
      currentWishCount = count;
      wishCounter.textContent = TRANSLATIONS[currentLocale].wishCount(count);
    },
    setHoverHint(label: string | null) {
      if (label) {
        sceneHint.textContent = label;
        sceneHint.classList.remove('is-faded');
      } else {
        sceneHint.textContent = defaultHintText || TRANSLATIONS[currentLocale][currentRealm === 'indoor' ? 'defaultHintIndoor' : 'defaultHintOutdoor'];
        if (hasFadedInitialHint) {
          sceneHint.classList.add('is-faded');
        }
      }
    },
    fadeHint() {
      hasFadedInitialHint = true;
      sceneHint.classList.add('is-faded');
    },
    showToast,
  };
}
