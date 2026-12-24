import { TRANSLATIONS, type Locale } from '../i18n/translations';
import {
  buildShareUrl,
  type AmbientMood,
  type CardState,
  type SavedOrnament,
  type SceneRealm,
  type SongId,
} from '../state/cardState';
import { createShortShareUrl } from '../state/shortLinks';

export interface ShareModalCallbacks {
  getLocale: () => Locale;
  getCurrentOrnaments: () => SavedOrnament[];
  onLiveChange: (nextState: CardState) => void;
  onPreviewRecipient: (nextState: CardState) => void;
  onCopied: (message: string) => void;
}

export interface ShareModalController {
  applyLocale: (locale: Locale) => void;
  open: (state: CardState) => void;
  close: () => void;
  isOpen: () => boolean;
}

export function createShareModalController(callbacks: ShareModalCallbacks): ShareModalController {
  const modal = document.getElementById('share-modal')!;
  const closeBtn = document.getElementById('share-close-btn')!;
  const titleEl = document.getElementById('share-heading')!;
  const subtitleEl = document.getElementById('share-subtitle')!;
  const labelTo = document.getElementById('label-to')!;
  const labelMessage = document.getElementById('label-message')!;
  const labelFrom = document.getElementById('label-from')!;
  const labelRealm = document.getElementById('label-realm')!;
  const labelMood = document.getElementById('label-mood')!;
  const labelSong = document.getElementById('label-song')!;

  const inputTo = document.getElementById('input-to') as HTMLInputElement;
  const inputMessage = document.getElementById('input-message') as HTMLTextAreaElement;
  const messageCount = document.getElementById('message-count')!;
  const inputFrom = document.getElementById('input-from') as HTMLInputElement;
  const selectRealm = document.getElementById('select-realm') as HTMLSelectElement;
  const selectMood = document.getElementById('select-mood') as HTMLSelectElement;
  const selectSong = document.getElementById('select-song') as HTMLSelectElement;
  const includeOrnaments = document.getElementById('input-include-ornaments') as HTMLInputElement;
  const includeOrnamentsLabel = document.getElementById('include-ornaments-label')!;
  const urlOutput = document.getElementById('share-url-output') as HTMLInputElement;
  const copyBtn = document.getElementById('copy-link-btn') as HTMLButtonElement;
  const previewBtn = document.getElementById('preview-recipient-btn')!;

  const presetSolstice = document.getElementById('preset-solstice')!;
  const presetHearth = document.getElementById('preset-hearth')!;
  const presetMiles = document.getElementById('preset-miles')!;
  const presetBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.preset-chip'));

  const optRealmOutdoor = document.getElementById('opt-realm-outdoor')!;
  const optRealmIndoor = document.getElementById('opt-realm-indoor')!;
  const optMoodAurora = document.getElementById('opt-mood-aurora')!;
  const optMoodHearth = document.getElementById('opt-mood-hearth')!;
  const optMoodMoonlit = document.getElementById('opt-mood-moonlit')!;
  const optSong1 = document.getElementById('opt-song-1')!;
  const optSong2 = document.getElementById('opt-song-2')!;
  const optSong3 = document.getElementById('opt-song-3')!;
  const optSong4 = document.getElementById('opt-song-4')!;
  const optSong5 = document.getElementById('opt-song-5')!;

  let isCreatingShortLink = false;

  const updateOrnamentCheckboxText = (locale: Locale) => {
    const t = TRANSLATIONS[locale].share;
    const hungCount = callbacks.getCurrentOrnaments().length;
    includeOrnamentsLabel.textContent =
      hungCount > 0 ? t.includeOrnamentsCount(hungCount) : t.includeOrnamentsNone;
  };

  const applyLocale = (locale: Locale) => {
    const t = TRANSLATIONS[locale];
    titleEl.textContent = t.share.title;
    subtitleEl.textContent = t.share.subtitle;
    labelTo.textContent = t.share.recipientLabel;
    inputTo.placeholder = t.share.recipientPlaceholder;
    labelMessage.textContent = t.share.messageLabel;
    inputMessage.placeholder = t.share.messagePlaceholder;
    presetSolstice.textContent = t.share.presetSolstice;
    presetHearth.textContent = t.share.presetHearth;
    presetMiles.textContent = t.share.presetMiles;
    labelFrom.textContent = t.share.fromLabel;
    inputFrom.placeholder = t.share.fromPlaceholder;
    labelRealm.textContent = t.share.openingViewLabel;
    labelMood.textContent = t.share.winterLightLabel;
    labelSong.textContent = t.share.melodyLabel;

    optRealmOutdoor.textContent = t.realms.outdoor;
    optRealmIndoor.textContent = t.realms.indoor;
    optMoodAurora.textContent = t.moods.aurora;
    optMoodHearth.textContent = t.moods.hearth;
    optMoodMoonlit.textContent = t.moods.moonlit;
    optSong1.textContent = t.songs['santa-tell-me'];
    optSong2.textContent = t.songs['all-i-want'];
    optSong3.textContent = t.songs['every-summertime'];
    optSong4.textContent = t.songs['first-love'];
    optSong5.textContent = t.songs['winter-without-you'];

    copyBtn.textContent = t.share.copyLinkBtn;
    previewBtn.textContent = t.share.previewBtn;
    updateOrnamentCheckboxText(locale);
  };

  const buildDraftState = (): CardState => {
    const locale = callbacks.getLocale();
    const defaults = TRANSLATIONS[locale].defaults;
    return {
      lang: locale,
      to: inputTo.value.trim() || [invalid URL],
      from: inputFrom.value.trim() || defaults.from,
      message: inputMessage.value.trim() || defaults.presets.solstice,
      startRealm: (selectRealm.value === 'indoor' ? 'indoor' : 'outdoor') as SceneRealm,
      mood: (selectMood.value as AmbientMood) || 'aurora',
      song: (selectSong.value as SongId) || 'santa-tell-me',
      ornaments: includeOrnaments.checked ? callbacks.getCurrentOrnaments() : [],
    };
  };

  const syncPreview = (notifyLive: boolean) => {
    messageCount.textContent = `${inputMessage.value.length} / 280`;
    const draft = buildDraftState();
    const shareUrl = buildShareUrl(window.location.href, draft);
    urlOutput.value = shareUrl;
    if (notifyLive) {
      callbacks.onLiveChange(draft);
    }
  };

  const open = (state: CardState) => {
    const locale = callbacks.getLocale();
    applyLocale(locale);
    const isDefaultTo = [invalid URL] === 'You' || state.to === '你';
    inputTo.value = isDefaultTo ? '' : [invalid URL];
    inputMessage.value = state.message;
    inputFrom.value = state.from;
    selectRealm.value = state.startRealm;
    selectMood.value = state.mood;
    selectSong.value = [invalid URL];
    updateOrnamentCheckboxText(locale);
    syncPreview(false);
    modal.hidden = false;
    inputTo.focus();
  };

  const close = () => {
    modal.hidden = true;
  };

  [inputTo, inputMessage, inputFrom, selectRealm, selectMood, selectSong, includeOrnaments].forEach((el) => {
    el.addEventListener('input', () => syncPreview(true));
    el.addEventListener('change', () => syncPreview(true));
  });

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset as 'solstice' | 'hearth' | 'miles' | undefined;
      if (!key) return;
      const presets = TRANSLATIONS[callbacks.getLocale()].defaults.presets;
      if (!presets[key]) return;
      inputMessage.value = presets[key];
      syncPreview(true);
    });
  });

  copyBtn.addEventListener('click', async () => {
    if (isCreatingShortLink) return;
    isCreatingShortLink = true;
    const locale = callbacks.getLocale();
    const originalLabel = TRANSLATIONS[locale].share.copyLinkBtn;
    copyBtn.disabled = true;
    copyBtn.textContent = locale === 'zh' ? '生成短链中...' : 'Shortening...';

    try {
      const draft = buildDraftState();
      callbacks.onLiveChange(draft);
      const link = await createShortShareUrl(window.location.href, draft);
      urlOutput.value = link;
      try {
        const parsed = new URL(link);
        window.history.replaceState(null, '', parsed.hash);
      } catch {
        // Ignore history errors in sandboxed frames
      }

      const copiedMsg = TRANSLATIONS[locale].toasts.linkCopied;
      try {
        await navigator.clipboard.writeText(link);
        callbacks.onCopied(copiedMsg);
      } catch {
        [invalid URL]();
        document.execCommand('copy');
        callbacks.onCopied(copiedMsg);
      }
    } finally {
      copyBtn.disabled = false;
      copyBtn.textContent = originalLabel;
      isCreatingShortLink = false;
    }
  });

  previewBtn.addEventListener('click', () => {
    const draft = buildDraftState();
    const link = buildShareUrl(window.location.href, draft);
    try {
      const parsed = new URL(link);
      window.history.replaceState(null, '', parsed.hash);
    } catch {
      // Ignore
    }
    close();
    callbacks.onPreviewRecipient(draft);
  });

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if ([invalid URL] === modal) close();
  });

  return {
    applyLocale,
    open,
    close,
    isOpen: () => !modal.hidden,
  };
}
