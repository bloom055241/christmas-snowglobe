import {
  buildShareUrl,
  decodeCardState,
  encodeCardState,
  getDefaultCardState,
  readCardStateFromUrl,
  type CardState,
  type Locale,
} from './cardState';

const SUPABASE_URL = 'https://qfpunlbmndlutyzroxdr.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_CrD-vpy8lDzL29kUU_Gd9Q_R7AR2KOJ';
const TABLE_NAME = 'shared_cards';
const SHORT_ID_ALPHABET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SHORT_ID_LENGTH = 6;
const REQUEST_TIMEOUT_MS = 4500;

const payloadToIdCache = new Map<string, string>();

function generateShortId(length = SHORT_ID_LENGTH): string {
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let id = '';
  for (let i = 0; i < length; i += 1) {
    id += SHORT_ID_ALPHABET[bytes[i] % SHORT_ID_ALPHABET.length];
  }
  return id;
}

function buildShortUrl(baseHref: string, id: string): string {
  const url = new URL(baseHref);
  url.search = '';
  url.hash = `s=${id}`;
  return url.toString();
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  return {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    ...extra,
  };
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export function readShortLinkIdFromUrl(urlLike: string): string | null {
  try {
    const parsed = new URL(urlLike, 'https://solstice.local');
    const hash = parsed.hash.replace(/^#/, '');
    if (!hash) return null;
    const hashParams = new URLSearchParams(hash);
    const id = hashParams.get('s')?.trim();
    if (id && /^[A-Za-z0-9]{6,12}$/.test(id)) {
      return id;
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

export async function createShortShareUrl(baseHref: string, state: CardState): Promise<string> {
  const payload = encodeCardState(state);
  const cachedId = payloadToIdCache.get(payload);
  if (cachedId) {
    return buildShortUrl(baseHref, cachedId);
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const id = generateShortId();
    try {
      const resp = await fetchWithTimeout(`${SUPABASE_URL}/rest/v1/${TABLE_NAME}`, {
        method: 'POST',
        headers: authHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        }),
        body: JSON.stringify({ id, payload }),
      });

      if (resp.ok) {
        payloadToIdCache.set(payload, id);
        return buildShortUrl(baseHref, id);
      }

      if (resp.status !== 409) {
        break;
      }
    } catch {
      break;
    }
  }

  return buildShareUrl(baseHref, state);
}

export async function resolveCardStateFromUrl(
  urlLike: string,
  fallbackLang: Locale = 'en',
): Promise<CardState> {
  const shortId = readShortLinkIdFromUrl(urlLike);
  if (shortId) {
    try {
      const query = `${SUPABASE_URL}/rest/v1/${TABLE_NAME}?id=eq.${encodeURIComponent(shortId)}&select=payload&limit=1`;
      const resp = await fetchWithTimeout(query, {
        method: 'GET',
        headers: authHeaders(),
      });
      if (resp.ok) {
        const rows = (await resp.json()) as Array<{ payload?: unknown }>;
        const payload = rows?.[0]?.payload;
        if (typeof payload === 'string' && payload.length > 0) {
          return decodeCardState(payload, fallbackLang);
        }
      }
    } catch {
      // Fall through to default state on network failure
    }
    return getDefaultCardState(fallbackLang);
  }

  return readCardStateFromUrl(urlLike, fallbackLang);
}
