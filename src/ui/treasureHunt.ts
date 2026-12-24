import { TRANSLATIONS, type Locale, type StampId } from '../i18n/translations';

export const STAMP_ORDER: readonly StampId[] = [
  'shake-snow',
  'sky-wish',
  'light-tree',
  'hang-wish',
  'gift-open',
  'enter-cabin',
  'stocking',
  'fox',
  'cozy-hearth',
  'frost-draw',
];

const STAMP_ICONS: Record<StampId, string> = {
  'shake-snow': '❄️',
  'sky-wish': '🌠',
  'light-tree': '⭐',
  'hang-wish': '🔮',
  'gift-open': '🎁',
  'enter-cabin': '🏡',
  'stocking': '🎉',
  'fox': '🦊',
  'cozy-hearth': '🔥',
  'frost-draw': '🪟',
};

const STORAGE_KEY = 'solstice-hunt-stamps-v1';

export interface StampUnlockResult {
  newlyUnlocked: boolean;
  count: number;
  total: number;
  milestone: 'half' | 'finale' | null;
}

export interface TreasureHuntController {
  unlock: (id: StampId) => StampUnlockResult;
  getCount: () => number;
  getTotal: () => number;
  isComplete: () => boolean;
  applyLocale: (locale: Locale) => void;
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
}

function loadSavedStamps(): Set<StampId> {
  const valid = new Set<string>(STAMP_ORDER);
  const found = new Set<StampId>();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return found;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (typeof item === 'string' && valid.has(item)) {
          found.add(item as StampId);
        }
      }
    }
  } catch {
    // Ignore storage privacy restrictions
  }
  return found;
}

function persistStamps(stamps: Set<StampId>): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(stamps)));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function createTreasureHuntController(
  onReplayFireworks: () => void,
): TreasureHuntController {
  const modal = document.getElementById('hunt-modal')!;
  const closeBtn = document.getElementById('hunt-close-btn')!;
  const titleEl = document.getElementById('hunt-heading')!;
  const subEl = document.getElementById('hunt-subtitle')!;
  const progressText = document.getElementById('hunt-progress-text')!;
  const progressFill = document.getElementById('hunt-progress-fill')!;
  const gridEl = document.getElementById('hunt-stamp-grid')!;
  const finaleNoteEl = document.getElementById('hunt-finale-note')!;
  const replayBtn = document.getElementById('hunt-replay-fireworks-btn') as HTMLButtonElement;
  const replayLabel = document.getElementById('hunt-replay-fireworks-label')!;
  const hudCountEl = document.getElementById('hud-hunt-count')!;
  const hudBtn = document.getElementById('hud-hunt-btn')!;

  const unlocked = loadSavedStamps();
  let currentLocale: Locale = 'zh';
  let lastUnlocked: StampId | null = null;

  const render = () => {
    const t = TRANSLATIONS[currentLocale].hunt;
    const count = unlocked.size;
    const total = STAMP_ORDER.length;
    const pct = Math.round((count / total) * 100);

    titleEl.textContent = t.title;
    subEl.textContent = t.subtitle;
    progressText.textContent = `${count} / ${total}`;
    progressFill.style.width = `${pct}%`;
    hudCountEl.textContent = `${count}/${total}`;
    hudBtn.classList.toggle('is-complete', count >= total);

    const complete = count >= total;
    finaleNoteEl.textContent = complete ? t.finaleUnlocked : t.finaleLocked;
    finaleNoteEl.classList.toggle('is-complete', complete);
    replayBtn.hidden = !complete;
    replayLabel.textContent = t.replayFireworksBtn;

    gridEl.innerHTML = '';
    for (const id of STAMP_ORDER) {
      const done = unlocked.has(id);
      const copy = t.stamps[id];
      const card = document.createElement('div');
      card.className = `stamp-card${done ? ' is-unlocked' : ''}${lastUnlocked === id ? ' is-fresh' : ''}`;

      const iconWrap = document.createElement('div');
      iconWrap.className = 'stamp-icon';
      iconWrap.textContent = STAMP_ICONS[id];

      const info = document.createElement('div');
      info.className = 'stamp-info';

      const nameEl = document.createElement('div');
      nameEl.className = 'stamp-name';
      nameEl.textContent = copy.title;

      const clueEl = document.createElement('div');
      clueEl.className = 'stamp-clue';
      clueEl.textContent = done ? copy.doneNote : copy.clue;

      info.append(nameEl, clueEl);

      const seal = document.createElement('span');
      seal.className = 'stamp-seal';
      seal.setAttribute('aria-hidden', 'true');
      seal.textContent = done ? '✓' : '·';

      card.append(iconWrap, info, seal);
      gridEl.appendChild(card);
    }
  };

  const open = () => {
    render();
    modal.hidden = false;
  };

  const close = () => {
    modal.hidden = true;
    lastUnlocked = null;
  };

  closeBtn.addEventListener('click', close);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });
  replayBtn.addEventListener('click', () => {
    close();
    onReplayFireworks();
  });

  render();

  return {
    unlock(id: StampId): StampUnlockResult {
      const total = STAMP_ORDER.length;
      if (unlocked.has(id)) {
        return { newlyUnlocked: false, count: unlocked.size, total, milestone: null };
      }
      unlocked.add(id);
      lastUnlocked = id;
      persistStamps(unlocked);
      render();

      hudBtn.classList.remove('is-popping');
      void hudBtn.offsetWidth;
      hudBtn.classList.add('is-popping');

      const count = unlocked.size;
      const milestone = count === total ? 'finale' : count === 5 ? 'half' : null;
      return { newlyUnlocked: true, count, total, milestone };
    },
    getCount: () => unlocked.size,
    getTotal: () => STAMP_ORDER.length,
    isComplete: () => unlocked.size >= STAMP_ORDER.length,
    applyLocale(locale: Locale) {
      currentLocale = locale;
      render();
    },
    open,
    close,
    isOpen: () => !modal.hidden,
  };
}
