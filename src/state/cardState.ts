import { TRANSLATIONS, type Locale } from '../i18n/translations.ts';

export type { Locale };
export type SceneRealm = 'outdoor' | 'indoor';
export type AmbientMood = 'aurora' | 'hearth' | 'moonlit';
export type SongId =
  | 'santa-tell-me'
  | 'all-i-want'
  | 'every-summertime'
  | 'first-love'
  | 'winter-without-you';
export type OrnamentColorId = 'crimson' | 'gold' | 'pearl' | 'sapphire' | 'rose';

export const SONG_ORDER: readonly SongId[] = [
  'santa-tell-me',
  'all-i-want',
  'every-summertime',
  'first-love',
  'winter-without-you',
];

export interface SavedOrnament {
  realm: SceneRealm;
  x: number;
  y: number;
  z: number;
  color: OrnamentColorId;
}

export interface CardState {
  lang: Locale;
  to: string;
  from: string;
  message: string;
  startRealm: SceneRealm;
  mood: AmbientMood;
  song: SongId;
  ornaments: SavedOrnament[];
}

export const MESSAGE_PRESETS = TRANSLATIONS.en.defaults.presets;
export const GIFT_FORTUNES = TRANSLATIONS.en.defaults.giftFortunes;

export function getDefaultCardState(lang: Locale = 'en'): CardState {
  const pack = TRANSLATIONS[lang].defaults;
  return {
    lang,
    to: pack.to,
    from: pack.from,
    message: pack.presets.solstice,
    startRealm: 'outdoor',
    mood: 'aurora',
    song: 'santa-tell-me',
    ornaments: [],
  };
}

export const DEFAULT_CARD_STATE: CardState = getDefaultCardState('en');

const VALID_LANGS = new Set<Locale>(['zh', 'en']);
const VALID_REALMS = new Set<SceneRealm>(['outdoor', 'indoor']);
const VALID_MOODS = new Set<AmbientMood>(['aurora', 'hearth', 'moonlit']);
const VALID_SONGS = new Set<SongId>(SONG_ORDER);
const VALID_COLORS = new Set<OrnamentColorId>(['crimson', 'gold', 'pearl', 'sapphire', 'rose']);

const LEGACY_SONG_MAP: Record<string, SongId> = {
  'silent-night': 'santa-tell-me',
  'wish-merry': 'all-i-want',
  'jingle-bells': 'every-summertime',
};

const COLOR_TO_CODE: Record<OrnamentColorId, string> = {
  crimson: 'c',
  gold: 'g',
  pearl: 'p',
  sapphire: 's',
  rose: 'r',
};

const CODE_TO_COLOR: Record<string, OrnamentColorId> = {
  c: 'crimson',
  g: 'gold',
  p: 'pearl',
  s: 'sapphire',
  r: 'rose',
};

const MAX_ORNAMENTS = 32;

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function sanitizeCardState(
  raw: Partial<CardState> | null | undefined,
  fallbackLang: Locale = 'en',
): CardState {
  const input = raw ?? {};
  const lang: Locale = VALID_LANGS.has(input.lang as Locale) ? (input.lang as Locale) : fallbackLang;
  const defaults = getDefaultCardState(lang);

  const to =
    typeof input.to === 'string' && input.to.trim().length > 0
      ? input.to.trim().slice(0, 28)
      : defaults.to;
  const from =
    typeof input.from === 'string' && input.from.trim().length > 0
      ? input.from.trim().slice(0, 32)
      : defaults.from;
  const message =
    typeof input.message === 'string' && input.message.trim().length > 0
      ? input.message.trim().slice(0, 280)
      : defaults.message;
  const startRealm: SceneRealm = VALID_REALMS.has(input.startRealm as SceneRealm)
    ? (input.startRealm as SceneRealm)
    : defaults.startRealm;
  const mood: AmbientMood = VALID_MOODS.has(input.mood as AmbientMood)
    ? (input.mood as AmbientMood)
    : defaults.mood;

  const rawSong = input.song as string | undefined;
  const song: SongId = VALID_SONGS.has(rawSong as SongId)
    ? (rawSong as SongId)
    : (rawSong && LEGACY_SONG_MAP[rawSong]) || defaults.song;

  const ornaments: SavedOrnament[] = [];
  if (Array.isArray(input.ornaments)) {
    for (const item of input.ornaments) {
      if (ornaments.length >= MAX_ORNAMENTS) break;
      if (!item || typeof item !== 'object') continue;
      const realm: SceneRealm = VALID_REALMS.has(item.realm) ? item.realm : 'outdoor';
      const color: OrnamentColorId = VALID_COLORS.has(item.color) ? item.color : 'crimson';
      if (
        typeof item.x === 'number' &&
        Number.isFinite(item.x) &&
        typeof item.y === 'number' &&
        Number.isFinite(item.y) &&
        typeof item.z === 'number' &&
        Number.isFinite(item.z)
      ) {
        ornaments.push({
          realm,
          x: round3(clamp(item.x, -4, 4)),
          y: round3(clamp(item.y, -2, 5)),
          z: round3(clamp(item.z, -4, 4)),
          color,
        });
      }
    }
  }

  return { lang, to, from, message, startRealm, mood, song, ornaments };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

interface CompactPayload {
  l?: Locale;
  t?: string;
  f?: string;
  m?: string;
  r?: 'o' | 'i';
  d?: AmbientMood;
  s?: SongId;
  o?: Array<[string, number, number, number, string]>;
}

export function encodeCardState(state: CardState): string {
  const clean = sanitizeCardState(state, state.lang);
  const payload: CompactPayload = {
    l: clean.lang,
    t: clean.to,
    f: clean.from,
    m: clean.message,
    r: clean.startRealm === 'indoor' ? 'i' : 'o',
    d: clean.mood,
    s: clean.song,
  };
  if (clean.ornaments.length > 0) {
    payload.o = clean.ornaments.map((item) => [
      item.realm === 'indoor' ? 'i' : 'o',
      item.x,
      item.y,
      item.z,
      COLOR_TO_CODE[item.color],
    ]);
  }
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeCardState(encoded: string, fallbackLang: Locale = 'en'): CardState {
  if (!encoded || typeof encoded !== 'string') {
    return getDefaultCardState(fallbackLang);
  }
  try {
    const bytes = base64UrlToBytes(encoded.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as CompactPayload;
    if (!parsed || typeof parsed !== 'object') {
      return getDefaultCardState(fallbackLang);
    }

    const ornaments: SavedOrnament[] = Array.isArray(parsed.o)
      ? parsed.o
          .filter((entry): entry is [string, number, number, number, string] => Array.isArray(entry) && entry.length >= 5)
          .map(([r, x, y, z, c]) => ({
            realm: r === 'i' ? 'indoor' : 'outdoor',
            x,
            y,
            z,
            color: CODE_TO_COLOR[c] ?? 'crimson',
          }))
      : [];

    return sanitizeCardState(
      {
        lang: parsed.l,
        to: parsed.t,
        from: parsed.f,
        message: parsed.m,
        startRealm: parsed.r === 'i' ? 'indoor' : 'outdoor',
        mood: parsed.d,
        song: parsed.s,
        ornaments,
      },
      fallbackLang,
    );
  } catch {
    return getDefaultCardState(fallbackLang);
  }
}

export function readCardStateFromUrl(urlLike: string, fallbackLang: Locale = 'en'): CardState {
  try {
    const parsed = new URL(urlLike, 'https://solstice.local');
    const hash = parsed.hash.replace(/^#/, '');
    if (hash) {
      const hashParams = new URLSearchParams(hash);
      const token = hashParams.get('c');
      if (token) {
        return decodeCardState(token, fallbackLang);
      }
    }
    const qLang = parsed.searchParams.get('lang');
    const qTo = parsed.searchParams.get('to');
    const qFrom = parsed.searchParams.get('from');
    const qMsg = parsed.searchParams.get('msg');
    const qRealm = parsed.searchParams.get('realm');
    if (qLang || qTo || qFrom || qMsg || qRealm) {
      return sanitizeCardState(
        {
          lang: qLang === 'zh' || qLang === 'en' ? qLang : fallbackLang,
          to: qTo ?? undefined,
          from: qFrom ?? undefined,
          message: qMsg ?? undefined,
          startRealm: qRealm === 'indoor' ? 'indoor' : 'outdoor',
        },
        fallbackLang,
      );
    }
  } catch {
    // Fall back to default state on malformed URLs
  }
  return getDefaultCardState(fallbackLang);
}

export function buildShareUrl(baseHref: string, state: CardState): string {
  const token = encodeCardState(state);
  const url = new URL(baseHref);
  url.search = '';
  url.hash = `c=${token}`;
  return url.toString();
}
