import { getUrlViews } from './urls.mjs';
import { createQr, drawQr } from './qr.mjs';

const $ = (id) => document.getElementById(id);
let selectedUrl = '';
let revision = 0;
const descriptions = {
  full: 'The original address, including parameters and fragment.',
  partial: 'Query parameters removed. Path and fragment kept.',
  base: 'The site’s origin only. Path, parameters, and fragment removed.'
};

function render(views, variant) {
  revision++;
  selectedUrl = views[variant];
  $('url').value = selectedUrl;
  $('hostname').textContent = views.hostname;
  $('variant-description').textContent = descriptions[variant];
  $('status').textContent = 'Generated on your device · No history saved';
  $('qr').hidden = true;
  $('qr-error').hidden = true;
  $('download').disabled = true;
  try {
    drawQr($('qr'), createQr(selectedUrl));
    $('qr').hidden = false;
    $('download').disabled = false;
  } catch {
    $('qr-error').textContent = 'This URL could not fit in a QR code. Choose a shorter URL view, or copy the link.';
    $('qr-error').hidden = false;
  }
}

$('copy').addEventListener('click', async () => {
  const currentRevision = revision;
  try {
    await navigator.clipboard.writeText(selectedUrl);
    if (currentRevision === revision) $('status').textContent = 'URL copied.';
  } catch {
    if (currentRevision !== revision) return;
    $('url').focus();
    $('url').select();
    $('status').textContent = 'Clipboard access was unavailable. The URL is selected; use your copy shortcut.';
  }
});

$('download').addEventListener('click', () => {
  try {
    const anchor = document.createElement('a');
    anchor.href = $('qr').toDataURL('image/png');
    anchor.download = 'page-qr.png';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    $('status').textContent = 'PNG download requested.';
  } catch {
    $('status').textContent = 'The PNG could not be downloaded. Please reopen the popup and try again.';
  }
});

async function initialize() {
  let raw;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    raw = tab?.url;
  } catch {
    // Do not display browser API errors that might contain private tab data.
  }
  try {
    if (!raw) throw new Error('The current page’s address is unavailable. Open a webpage and try again.');
    const views = getUrlViews(raw);
    $('partial-option').hidden = views.partial === null;
    if (views.local) {
      $('notice').textContent = 'This address may only work on this computer or your local network.';
      $('notice').hidden = false;
    }
    $('variants').addEventListener('change', (event) => {
      if (event.target.matches('input[name="variant"]')) render(views, event.target.value);
    });
    render(views, 'full');
    $('content').hidden = false;
  } catch (error) {
    $('error').textContent = error.message;
    $('error').hidden = false;
    $('status').textContent = 'Generated on your device · No history saved';
  }
}

initialize();
