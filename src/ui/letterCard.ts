import { TRANSLATIONS, type Locale } from '../i18n/translations';
import type { CardState } from '../state/cardState';

export interface LetterCardController {
  applyLocale: (locale: Locale, state: CardState) => void;
  open: (state: CardState) => void;
  close: () => void;
  isOpen: () => boolean;
}

export function createLetterCardController(onPersonalize: () => void): LetterCardController {
  const modal = document.getElementById('letter-modal')!;
  const closeBtn = document.getElementById('letter-close-btn')!;
  const returnBtn = document.getElementById('letter-return-btn')!;
  const personalizeBtn = document.getElementById('letter-personalize-btn')!;
  const dateEl = document.getElementById('letter-date')!;
  const salutationEl = document.getElementById('letter-salutation')!;
  const messageEl = document.getElementById('letter-message')!;
  const signatureEl = document.getElementById('letter-signature')!;

  let currentLocale: Locale = 'zh';

  const renderContent = (locale: Locale, state: CardState) => {
    const t = TRANSLATIONS[locale].letter;
    dateEl.textContent = t.date;
    returnBtn.textContent = t.returnBtn;
    personalizeBtn.textContent = t.personalizeBtn;

    const recipient = state.to.trim();
    const isGeneric =
      !recipient || recipient.toLowerCase() === 'you' || recipient === '你' || recipient === '朋友';
    salutationEl.textContent = isGeneric ? t.salutationDefault : t.salutationNamed(recipient);
    messageEl.textContent = state.message.trim();
    signatureEl.textContent = state.from.trim();
  };

  const close = () => {
    modal.hidden = true;
  };

  const open = (state: CardState) => {
    renderContent(currentLocale, state);
    modal.hidden = false;
    closeBtn.focus();
  };

  closeBtn.addEventListener('click', close);
  returnBtn.addEventListener('click', close);
  personalizeBtn.addEventListener('click', () => {
    close();
    onPersonalize();
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close();
  });

  return {
    applyLocale(locale: Locale, state: CardState) {
      currentLocale = locale;
      renderContent(locale, state);
    },
    open,
    close,
    isOpen: () => !modal.hidden,
  };
}
