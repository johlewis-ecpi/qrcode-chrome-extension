import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import jsQR from 'jsqr';
import { getUrlViews } from '../urls.mjs';
import { createQr, drawQr } from '../qr.mjs';

test('full URLs are preserved exactly; alternatives remove only intended components', () => {
  const raw = 'https://EXAMPLE.com:443/a%2fb?x=a+b&x=%2f&token=abc#section?keep=yes';
  const views = getUrlViews(raw);
  assert.equal(views.full, raw);
  assert.equal(views.partial, 'https://EXAMPLE.com:443/a%2fb#section?keep=yes');
  assert.equal(views.base, 'https://example.com/');
  assert.equal(getUrlViews('http://example.com:8080/a?x=1').base, 'http://example.com:8080/');
});

test('partial is absent without a query, including fragment-only question marks', () => {
  for (const raw of ['https://example.com/a', 'https://example.com/a#x?y=2', 'https://example.com/a?#b', 'https://example.com/a?&&']) {
    assert.equal(getUrlViews(raw).partial, null);
  }
  assert.equal(getUrlViews('https://example.com/?q=1').partial, 'https://example.com/');
});

test('unsupported, invalid, and credential-bearing URLs are rejected', () => {
  for (const raw of [undefined, '', 'not a URL', 'chrome://extensions', 'file:///private/a', 'javascript:alert(1)', 'data:text/html,test', 'https://user:secret@example.com/']) {
    assert.throws(() => getUrlViews(raw));
  }
});

test('local addresses receive a reachability notice', () => {
  for (const host of ['localhost:3000', '127.0.0.1', '[::1]', '192.168.1.2', '10.0.0.1', '172.16.0.1', 'printer.local']) {
    assert.equal(getUrlViews(`http://${host}/a`).local, true);
  }
  assert.equal(getUrlViews('https://example.com/').local, false);
});

// Exercise the same renderer as the popup, then decode its pixels independently.
function pixelsFor(text) {
  let pixels;
  const canvas = {
    width: 0, height: 0,
    getContext() {
      pixels = new Uint8ClampedArray(canvas.width * canvas.height * 4);
      return {
        fillStyle: '#fff',
        fillRect(x, y, width, height) {
          const value = this.fillStyle === '#fff' ? 255 : 0;
          for (let row = y; row < y + height; row++) {
            for (let col = x; col < x + width; col++) {
              const offset = (row * canvas.width + col) * 4;
              pixels.set([value, value, value, 255], offset);
            }
          }
        }
      };
    }
  };
  drawQr(canvas, createQr(text));
  return { pixels, width: canvas.width, height: canvas.height };
}

test('independent decoder recovers exact full, partial, base, and Unicode URLs', () => {
  const views = getUrlViews('https://example.com/a%2Fb?x=a+b&x=%2F#section');
  for (const text of [views.full, views.partial, views.base, 'https://例え.jp/日本語?q=☕😀', 'https://example.com/?q=' + 'a'.repeat(900)]) {
    const { pixels, width, height } = pixelsFor(text);
    assert.equal(jsQR(pixels, width, height)?.data, text);
    assert.deepEqual(Array.from(pixels.slice(0, 4)), [255, 255, 255, 255]);
  }
});

test('over-capacity URLs fail instead of truncating', () => {
  assert.throws(() => createQr('a'.repeat(2332)));
  assert.throws(() => createQr('😀'.repeat(600)));
  assert.doesNotThrow(() => createQr('a'.repeat(2331)));
});

test('manifest has only activeTab and blocks network connections', async () => {
  const manifest = JSON.parse(await readFile(new URL('../manifest.json', import.meta.url)));
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['activeTab']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.background, undefined);
  assert.equal(manifest.content_scripts, undefined);
  assert.match(manifest.content_security_policy.extension_pages, /connect-src 'none'/);
});
