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

const MOOD_ORDER: readonly AmbientMood[] = ['aurora', 'hearth', 'moonlit'];
const COLOR_ORDER: readonly OrnamentColorId[] = ['crimson', 'gold', 'pearl', 'sapphire', 'rose'];
const PRESET_KEYS = ['solstice', 'hearth', 'miles'] as const;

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
const VALID_MOODS = new Set<AmbientMood>(MOOD_ORDER);
const VALID_SONGS = new Set<SongId>(SONG_ORDER);
const VALID_COLORS = new Set<OrnamentColorId>(COLOR_ORDER);

const LEGACY_SONG_MAP: Record<string, SongId> = {
  'silent-night': 'santa-tell-me',
  'wish-merry': 'all-i-want',
  'jingle-bells': 'every-summertime',
};

const CODE_TO_COLOR: Record<string, OrnamentColorId> = {
  c: 'crimson',
  g: 'gold',
  p: 'pearl',
  s: 'sapphire',
  r: 'rose',
};

const MAX_ORNAMENTS = 32;
const COMPACT_BINARY_VERSION = 0x02;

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

function pushVarUint(out: number[], value: number): void {
  let v = value >>> 0;
  while (v >= 0x80) {
    out.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  out.push(v);
}

function readVarUint(bytes: Uint8Array, state: { offset: number }): number | null {
  let result = 0;
  let shift = 0;
  while (state.offset < bytes.length && shift <= 28) {
    const byte = bytes[state.offset];
    state.offset += 1;
    result |= (byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return result;
    }
    shift += 7;
  }
  return null;
}

function pushInt16BE(out: number[], value: number): void {
  const clamped = Math.max(-32768, Math.min(32767, Math.round(value)));
  const unsigned = clamped & 0xffff;
  out.push((unsigned >> 8) & 0xff, unsigned & 0xff);
}

function readInt16BE(bytes: Uint8Array, offset: number): number {
  const raw = (bytes[offset] << 8) | bytes[offset + 1];
  return raw >= 0x8000 ? raw - 0x10000 : raw;
}

function pushUtf8String(out: number[], encoder: TextEncoder, text: string): void {
  const encoded = encoder.encode(text);
  pushVarUint(out, encoded.length);
  for (let i = 0; i < encoded.length; i += 1) {
    out.push(encoded[i]);
  }
}

function readUtf8String(
  bytes: Uint8Array,
  decoder: TextDecoder,
  state: { offset: number },
): string | null {
  const len = readVarUint(bytes, state);
  if (len === null || state.offset + len > bytes.length) {
    return null;
  }
  const slice = bytes.subarray(state.offset, state.offset + len);
  state.offset += len;
  return decoder.decode(slice);
}

interface LegacyCompactPayload {
  l?: Locale;
  t?: string;
  f?: string;
  m?: string;
  r?: 'o' | 'i';
  d?: AmbientMood;
  s?: SongId;
  o?: Array<[string, number, number, number, string]>;
}

function decodeBinaryCardState(bytes: Uint8Array, fallbackLang: Locale): CardState | null {
  if (bytes.length < 3 || bytes[0] !== COMPACT_BINARY_VERSION) {
    return null;
  }

  const flags1 = bytes[1];
  const flags2 = bytes[2];

  const lang: Locale = (flags1 & 0x01) === 1 ? 'zh' : 'en';
  const startRealm: SceneRealm = ((flags1 >> 1) & 0x01) === 1 ? 'indoor' : 'outdoor';
  const moodIdx = (flags1 >> 2) & 0x03;
  const songIdx = (flags1 >> 4) & 0x07;
  const hasCustomTo = ((flags1 >> 7) & 0x01) === 1;

  const hasCustomFrom = (flags2 & 0x01) === 1;
  const msgMode = (flags2 >> 1) & 0x03;
  const hasOrnaments = ((flags2 >> 3) & 0x01) === 1;

  const defaultsPack = TRANSLATIONS[lang].defaults;
  const mood: AmbientMood = MOOD_ORDER[moodIdx] ?? 'aurora';
  const song: SongId = SONG_ORDER[songIdx] ?? 'santa-tell-me';

  const decoder = new TextDecoder();
  const cursor = { offset: 3 };

  let to = defaultsPack.to;
  if (hasCustomTo) {
    const parsedTo = readUtf8String(bytes, decoder, cursor);
    if (parsedTo === null) return null;
    to = parsedTo;
  }

  let from = defaultsPack.from;
  if (hasCustomFrom) {
    const parsedFrom = readUtf8String(bytes, decoder, cursor);
    if (parsedFrom === null) return null;
    from = parsedFrom;
  }

  let message: string;
  if (msgMode < 3) {
    const presetKey = PRESET_KEYS[msgMode];
    message = defaultsPack.presets[presetKey];
  } else {
    const parsedMsg = readUtf8String(bytes, decoder, cursor);
    if (parsedMsg === null) return null;
    message = parsedMsg;
  }

  const ornaments: SavedOrnament[] = [];
  if (hasOrnaments) {
    if (cursor.offset >= bytes.length) return null;
    const count = Math.min(bytes[cursor.offset], MAX_ORNAMENTS);
    cursor.offset += 1;
    if (cursor.offset + count * 7 > bytes.length) return null;

    for (let i = 0; i < count; i += 1) {
      const meta = bytes[cursor.offset];
      const realm: SceneRealm = ((meta >> 3) & 0x01) === 1 ? 'indoor' : 'outdoor';
      const color: OrnamentColorId = COLOR_ORDER[meta & 0x07] ?? 'crimson';
      const x = readInt16BE(bytes, cursor.offset + 1) / 1000;
      const y = readInt16BE(bytes, cursor.offset + 3) / 1000;
      const z = readInt16BE(bytes, cursor.offset + 5) / 1000;
      cursor.offset += 7;
      ornaments.push({ realm, x, y, z, color });
    }
  }

  return sanitizeCardState(
    { lang, to, from, message, startRealm, mood, song, ornaments },
    fallbackLang,
  );
}

export function encodeCardState(state: CardState): string {
  const clean = sanitizeCardState(state, state.lang);
  const defaultsPack = TRANSLATIONS[clean.lang].defaults;

  const langBit = clean.lang === 'zh' ? 1 : 0;
  const realmBit = clean.startRealm === 'indoor' ? 1 : 0;
  const moodIdx = Math.max(0, MOOD_ORDER.indexOf(clean.mood));
  const songIdx = Math.max(0, SONG_ORDER.indexOf(clean.song));
  const hasCustomTo = clean.to !== defaultsPack.to;
  const hasCustomFrom = clean.from !== defaultsPack.from;

  let msgMode = 3;
  for (let i = 0; i < PRESET_KEYS.length; i += 1) {
    if (clean.message === defaultsPack.presets[PRESET_KEYS[i]]) {
      msgMode = i;
      break;
    }
  }

  const hasOrnaments = clean.ornaments.length > 0;

  const flags1 =
    langBit |
    (realmBit << 1) |
    ((moodIdx & 0x03) << 2) |
    ((songIdx & 0x07) << 4) |
    (hasCustomTo ? 0x80 : 0);

  const flags2 = (hasCustomFrom ? 0x01 : 0) | ((msgMode & 0x03) << 1) | (hasOrnaments ? 0x08 : 0);

  const out: number[] = [COMPACT_BINARY_VERSION, flags1, flags2];
  const encoder = new TextEncoder();

  if (hasCustomTo) {
    pushUtf8String(out, encoder, clean.to);
  }
  if (hasCustomFrom) {
    pushUtf8String(out, encoder, clean.from);
  }
  if (msgMode === 3) {
    pushUtf8String(out, encoder, clean.message);
  }

  if (hasOrnaments) {
    out.push(clean.ornaments.length);
    for (const item of clean.ornaments) {
      const itemRealmBit = item.realm === 'indoor' ? 1 : 0;
      const colorIdx = Math.max(0, COLOR_ORDER.indexOf(item.color));
      out.push((itemRealmBit << 3) | (colorIdx & 0x07));
      pushInt16BE(out, item.x * 1000);
      pushInt16BE(out, item.y * 1000);
      pushInt16BE(out, item.z * 1000);
    }
  }

  return bytesToBase64Url(new Uint8Array(out));
}

export function decodeCardState(encoded: string, fallbackLang: Locale = 'en'): CardState {
  if (!encoded || typeof encoded !== 'string') {
    return getDefaultCardState(fallbackLang);
  }
  try {
    const bytes = base64UrlToBytes(encoded.trim());
    if (bytes.length > 0 && bytes[0] === COMPACT_BINARY_VERSION) {
      const decodedBinary = decodeBinaryCardState(bytes, fallbackLang);
      if (decodedBinary) {
        return decodedBinary;
      }
    }

    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as LegacyCompactPayload;
    if (!parsed || typeof parsed !== 'object') {
      return getDefaultCardState(fallbackLang);
    }

    const ornaments: SavedOrnament[] = Array.isArray(parsed.o)
      ? parsed.o
          .filter(
            (entry): entry is [string, number, number, number, string] =>
              Array.isArray(entry) && entry.length >= 5,
          )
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
