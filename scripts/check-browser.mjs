// Plain Playwright/CDP integration checks, with no test framework or URL stubs.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import jsQR from 'jsqr';

const root = fileURLToPath(new URL('../', import.meta.url));
const temporary = await mkdtemp(path.join(tmpdir(), 'page-qr-browser-'));
const extension = path.join(temporary, 'extension');
const output = path.join(root, 'output/playwright');
let context;
let incognito;
const pause = () => new Promise((resolve) => setTimeout(resolve, 30));
async function until(read, message) {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    const value = await read();
    if (value) return value;
    await pause();
  }
  throw new Error(message);
}

try {
  await mkdir(extension);
  await mkdir(output, {recursive: true});
  // Exercise exactly the release allowlist, including no node_modules or helpers.
  for (const name of JSON.parse(await readFile(path.join(root, 'release-files.json')))) {
    const destination = path.join(extension, name);
    await mkdir(path.dirname(destination), {recursive: true});
    await writeFile(destination, await readFile(path.join(root, name)));
  }
  context = await chromium.launchPersistentContext(path.join(temporary, 'profile'), {
    // Full Chromium's new headless mode supports extensions. The default
    // reduced headless shell omits the Extensions CDP domain on Linux CI.
    channel: process.env.PAGE_QR_BROWSER_CHANNEL || 'chromium',
    headless: true,
    args: ['--enable-unsafe-extension-debugging'],
    ignoreDefaultArgs: ['--disable-extensions']
  });
  const browser = context.browser();
  console.log(`Browser: ${browser.version()}`);
  const cdp = await browser.newBrowserCDPSession();
  const {id} = await cdp.send('Extensions.loadUnpacked', {path: extension, enableInIncognito: true});
  const extensionOrigin = `chrome-extension://${id}/`;
  const unexpectedRequests = [];
  const pageErrors = [];
  async function routeSynthetic(ctx) {
    await ctx.route(/^https?:/, (route) => {
      const url = new URL(route.request().url());
      if (['example.test', 'localhost'].includes(url.hostname)) {
        return route.fulfill({contentType:'text/html', body:'<!doctype html><title>Synthetic Page QR test</title><p>Browser fixture</p>'});
      }
      unexpectedRequests.push(url.origin);
      return route.abort();
    });
  }
  await routeSynthetic(context);
  const tab = context.pages()[0];

  // Chrome action popups are CDP 'other' targets. Attach without converting them
  // to tabs, which would change tabs.query's current-tab behavior.
  async function openPopup(page) {
    await page.bringToFront();
    const {targetInfos: before} = await cdp.send('Target.getTargets', {filter:[{}]});
    const target = before.find((item) => item.type === 'tab' && item.url === page.url() && item.embedderData?.tabActive);
    assert.ok(target, 'Active browser tab target exists');
    const previous = new Set(before.map((item) => item.targetId));
    await cdp.send('Extensions.triggerAction', {id, targetId: target.targetId});
    const popup = await until(async () => {
      const {targetInfos} = await cdp.send('Target.getTargets', {filter:[{}]});
      return targetInfos.find((item) => !previous.has(item.targetId) && item.url === `${extensionOrigin}popup.html`);
    }, 'The real toolbar action did not open a popup');
    const {sessionId} = await cdp.send('Target.attachToTarget', {targetId: popup.targetId, flatten: false});
    let serial = 0;
    function send(method, params = {}) {
      const requestId = ++serial;
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { cdp.off('Target.receivedMessageFromTarget', receive); reject(new Error(`Popup CDP timeout: ${method}`)); }, 8000);
        function receive(event) {
          if (event.sessionId !== sessionId) return;
          const message = JSON.parse(event.message);
          if (message.id !== requestId) return;
          clearTimeout(timer);
          cdp.off('Target.receivedMessageFromTarget', receive);
          if (message.error) reject(new Error(message.error.message));
          else resolve(message.result);
        }
        cdp.on('Target.receivedMessageFromTarget', receive);
        cdp.send('Target.sendMessageToTarget', {sessionId, message: JSON.stringify({id: requestId, method, params})}).catch((error) => {
          clearTimeout(timer); cdp.off('Target.receivedMessageFromTarget', receive); reject(error);
        });
      });
    }
    async function evaluate(expression, userGesture = false) {
      const response = await send('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true, userGesture});
      if (response.exceptionDetails) throw new Error(response.exceptionDetails.text);
      return response.result.value;
    }
    function observe(event) {
      if (event.sessionId !== sessionId) return;
      const message = JSON.parse(event.message);
      if (message.method === 'Runtime.exceptionThrown') pageErrors.push(message.params.exceptionDetails.text);
      if (message.method === 'Network.requestWillBeSent' && /^https?:/.test(message.params.request.url)) {
        unexpectedRequests.push(new URL(message.params.request.url).origin);
      }
    }
    cdp.on('Target.receivedMessageFromTarget', observe);
    await send('Runtime.enable');
    await send('Network.enable');
    await until(() => evaluate(`document.querySelector('#status')?.textContent.includes('Generated')`), 'Popup initialization did not finish');
    return {
      evaluate, send,
      state: () => evaluate(`({url:document.querySelector('#url').value,full:document.querySelector('[value=full]').checked,partialHidden:document.querySelector('#partial-option').hidden,error:!document.querySelector('#error').hidden,qrError:!document.querySelector('#qr-error').hidden,downloadDisabled:document.querySelector('#download').disabled,notice:!document.querySelector('#notice').hidden,status:document.querySelector('#status').textContent})`),
      click: (selector) => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`, true),
      close: async () => { cdp.off('Target.receivedMessageFromTarget', observe); await cdp.send('Target.closeTarget', {targetId: popup.targetId}); }
    };
  }

  const raw = 'https://example.test/articles/42?ref=email&x=%2F#comments';
  await tab.goto(raw);
  let popup = await openPopup(tab);
  assert.equal((await popup.state()).url, raw, 'Real activeTab grant exposes the original URL');
  for (const [variant, expected] of [
    ['full', raw], ['partial','https://example.test/articles/42#comments'], ['base','https://example.test/']
  ]) {
    await popup.click(`[value=${variant}]`);
    assert.equal((await popup.state()).url, expected);
    const pixels = await popup.evaluate(`(() => {const c=document.querySelector('canvas'); return {width:c.width,height:c.height,data:Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)};})()`);
    assert.equal(jsQR(Uint8ClampedArray.from(pixels.data), pixels.width, pixels.height)?.data, expected);
  }
  await popup.evaluate(`document.querySelector('[value=base]').focus()`);
  for (const [key, code, expected] of [['ArrowLeft',37,'partial'],['ArrowRight',39,'base']]) {
    await popup.send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,windowsVirtualKeyCode:code});
    await popup.send('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,windowsVirtualKeyCode:code});
    assert.ok(await popup.evaluate(`document.querySelector('[value=${expected}]').checked`), 'Radio choices support native arrow-key navigation');
  }
  await popup.click('#copy');
  await until(async () => (await popup.state()).status === 'URL copied.', 'Clipboard write did not complete');
  const sourcePng = await popup.evaluate(`document.querySelector('canvas').toDataURL('image/png')`);
  const downloads = path.join(temporary, 'downloads');
  await cdp.send('Browser.setDownloadBehavior', {behavior:'allowAndName', downloadPath:downloads, eventsEnabled:true});
  const downloaded = new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cdp.off('Browser.downloadProgress', receive); reject(new Error('PNG download timed out')); },8000);
    function receive(event) {
      if (event.state === 'completed') {clearTimeout(timer);cdp.off('Browser.downloadProgress',receive);resolve(event.guid);}
    }
    cdp.on('Browser.downloadProgress',receive);
  });
  await popup.click('#download');
  assert.deepEqual(await readFile(path.join(downloads, await downloaded)), Buffer.from(sourcePng.split(',')[1], 'base64'));
  // CDP permission overrides do not reliably deny extension clipboard writes.
  // Inject failure only at this API boundary; the real write was checked above.
  await popup.evaluate(`navigator.clipboard.writeText = async () => { throw new DOMException('Synthetic clipboard denial', 'NotAllowedError'); }`);
  await popup.click('#copy');
  await until(async () => (await popup.state()).status.includes('Clipboard access was unavailable'), 'Clipboard denial fallback failed');
  assert.equal(await popup.evaluate(`document.activeElement.id`), 'url');
  await popup.close();
  popup = await openPopup(tab);
  assert.ok((await popup.state()).full, 'Selection resets when popup is reopened');
  for (const theme of ['light','dark']) {
    await popup.send('Emulation.setEmulatedMedia', {features:[{name:'prefers-color-scheme',value:theme}]});
    // Popup targets do not reliably support captureBeyondViewport. Capture
    // both ends of the scrollable viewport instead of stitching repeated tiles.
    for (const position of ['top','bottom']) {
      await popup.evaluate(`window.scrollTo(0,${position === 'top' ? '0' : 'document.documentElement.scrollHeight'}); new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`);
      const capture = await popup.send('Page.captureScreenshot', {format:'png'});
      await writeFile(path.join(output, `toolbar-${theme}-${position}.png`),Buffer.from(capture.data,'base64'));
    }
  }
  await popup.close();

  for (const [url, kind] of [
    ['https://example.test/path#fragment?not=query','no-query'],
    ['https://example.test/path?#fragment','empty-query'],
    ['chrome://extensions/','restricted'],
    [`https://example.test/?q=${'a'.repeat(2400)}`,'overflow'],
    ['http://localhost:3000/a?x=1','local']
  ]) {
    await tab.goto(url);
    popup = await openPopup(tab);
    const state = await popup.state();
    if (kind.endsWith('query')) assert.ok(state.partialHidden);
    if (kind === 'restricted') assert.ok(state.error && state.downloadDisabled);
    if (kind === 'local') assert.ok(state.notice);
    if (kind === 'overflow') {
      assert.ok(state.qrError && state.downloadDisabled);
      await popup.click('[value=base]');
      assert.ok(!(await popup.state()).downloadDisabled, 'Shorter view recovers after overflow');
    }
    await popup.close();
  }
  await tab.goto(raw);
  await context.setOffline(true);
  popup = await openPopup(tab);
  assert.equal((await popup.state()).url, raw, 'QR generation works offline');
  await popup.close();
  await context.setOffline(false);

  // API-failure paths are explicit boundary fault injection; normal URL tests
  // above always go through a real toolbar action and the native tabs API.
  for (const failure of ['missing-url','query-rejected']) {
    const failurePage = await context.newPage();
    await failurePage.addInitScript((kind) => {
      chrome.tabs.query = async () => {
        if (kind === 'query-rejected') throw new Error('Synthetic private browser diagnostic');
        return [{}];
      };
    }, failure);
    await failurePage.goto(`${extensionOrigin}popup.html`);
    await failurePage.locator('#error').waitFor({state:'visible'});
    assert.equal(await failurePage.locator('#content').isHidden(),true);
    assert.doesNotMatch(await failurePage.locator('#error').textContent(), /Synthetic|diagnostic/);
    await failurePage.close();
  }

  incognito = await browser.newContext();
  await routeSynthetic(incognito);
  const privateTab = await incognito.newPage();
  const privateUrl = 'https://example.test/private?synthetic=incognito#private';
  await privateTab.goto(privateUrl);
  popup = await openPopup(privateTab);
  assert.equal((await popup.state()).url, privateUrl, 'Explicitly enabled incognito action reads only its current tab');
  await popup.click('[value=base]');
  await popup.close();
  await privateTab.close();
  await incognito.close(); incognito = null;
  popup = await openPopup(tab);
  assert.equal((await popup.state()).url, raw, 'Regular popup does not retain private URL or selection');
  assert.ok((await popup.state()).full);
  await popup.close();
  assert.deepEqual(unexpectedRequests, [], 'No unexpected HTTP(S) request');
  assert.deepEqual(pageErrors, [], 'No popup script exception');
  console.log('Real toolbar, activeTab, exact QR variants, keyboard, PNG, clipboard/failure handling, reopen, restricted/local/overflow/offline and incognito checks passed.');
} finally {
  await incognito?.close();
  await context?.close();
  await rm(temporary, {recursive:true, force:true});
}
