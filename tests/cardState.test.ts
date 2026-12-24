import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildShareUrl,
  decodeCardState,
  DEFAULT_CARD_STATE,
  encodeCardState,
  readCardStateFromUrl,
  type CardState,
} from '../src/state/cardState.ts';

test('encodes and decodes a full personalized English indoor/outdoor card state cleanly', () => {
  const input: CardState = {
    lang: 'en',
    to: 'Elena',
    from: 'Warmly, Alex',
    message: 'May your winter evening glow with starlight & crackling cedarwood — Merry Christmas!',
    startRealm: 'indoor',
    mood: 'hearth',
    song: 'winter-without-you',
    ornaments: [
      { realm: 'outdoor', x: 0.412, y: 1.255, z: -0.311, color: 'crimson' },
      { realm: 'indoor', x: -0.52, y: 1.88, z: 0.64, color: 'gold' },
    ],
  };

  const encoded = encodeCardState(input);
  assert.ok(encoded.length > 0 && !/[+/=]/.test(encoded), 'encoded token must be URL-safe base64');

  const decoded = decodeCardState(encoded);
  assert.deepEqual(decoded, input);
});

test('buildShareUrl and readCardStateFromUrl round-trip Simplified Chinese & Unicode text safely', () => {
  const input: CardState = {
    lang: 'zh',
    to: '小满 ✨',
    from: '永远温暖你的阿明',
    message: '愿你在这个飘雪的圣诞夜里，手里有热可可，心中有星光！',
    startRealm: 'outdoor',
    mood: 'moonlit',
    song: 'every-summertime',
    ornaments: [{ realm: 'outdoor', x: 0.15, y: 0.9, z: 0.45, color: 'sapphire' }],
  };

  const url = buildShareUrl('https://solstice.example.com/card/?old=1#ignored', input);
  assert.ok(url.startsWith('https://solstice.example.com/card/#c='));

  const parsed = readCardStateFromUrl(url, 'en');
  assert.deepEqual(parsed, input);
});

test('malformed hash falls back safely to DEFAULT_CARD_STATE', () => {
  const decoded = decodeCardState('!!!not-valid-base64-json!!!');
  assert.deepEqual(decoded, DEFAULT_CARD_STATE);

  const fromUrl = readCardStateFromUrl('https://solstice.example.com/#c=broken');
  assert.deepEqual(fromUrl, DEFAULT_CARD_STATE);
});

test('friendly query parameters work as fallback personalization', () => {
  const parsed = readCardStateFromUrl(
    'https://solstice.example.com/?lang=zh&to=林溪&from=晨光&msg=圣诞快乐！&realm=indoor',
  );
  assert.equal(parsed.lang, 'zh');
  assert.equal(parsed.to, '林溪');
  assert.equal(parsed.from, '晨光');
  assert.equal(parsed.message, '圣诞快乐！');
  assert.equal(parsed.startRealm, 'indoor');
});
