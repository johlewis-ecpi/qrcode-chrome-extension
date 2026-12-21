# Page QR

A Chrome toolbar popup that generates a QR code for the current webpage, entirely on your device. No build step or runtime network access.

## Install locally

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this directory.
4. Pin **Page QR**, open an HTTP or HTTPS webpage, and click its toolbar icon.

## URL views

- **Full URL** is always selected on opening and preserves the original address exactly, including query parameters and fragment.
- **Partial URL** removes the query string, keeping the path and fragment. It appears only when the query contains parameters. An empty `?` or a `?` inside a fragment does not show this option.
- **Base URL** uses the URL’s origin plus `/`, including any non-default port, with no path, query, or fragment.

For `https://example.com/articles/42?ref=email#comments`, the partial view is `https://example.com/articles/42#comments` and the base view is `https://example.com/`.

The destination field, QR code, **Copy URL**, and **Download PNG** always use the selected view. Downloads use the generic filename `page-qr.png` to avoid exposing URL details in filenames. QR overflow never truncates a URL: copy remains available and another URL view can be selected.

## Privacy and permissions

The sole permission is `activeTab`, used to read the tab’s URL when you open the popup. There is no background worker, page injection, storage, history, analytics, or external QR service. The content security policy blocks network connections. Nothing persists between popup openings. Clipboard writes and PNG files are created only when you explicitly click those actions; these outputs remain outside the extension until you remove or replace them.

HTTP and HTTPS are supported. Browser pages, local files, other schemes, and URLs containing embedded credentials are rejected. Local addresses may require the same network and `localhost` refers to the scanning device itself. Anyone who can see a QR code can read its URL. A link may itself grant access: magic-login links, password-reset links, signed downloads, and tokens in paths, queries, or fragments can be sensitive. Partial mode preserves fragments and does not sanitize secrets. Incognito access is controlled by Chrome; if enabled, the same memory-only behavior applies.

The URL is a snapshot when the popup opens. Reopen it after navigation to refresh. Changing views resets when the popup closes.

## Development and verification

Requires Node.js 24+ and Python 3.10+ for development checks only:

```sh
npm ci --ignore-scripts
npm test
npm run check
```

Tests cover URL transformations, unsupported inputs, QR capacity, and exact decoding of rendered QR pixels with the independent jsQR decoder. Runtime code is plain HTML, CSS, and JavaScript modules. `node_modules` is not needed to load the extension.

Before release, load the extension in Chrome and check full/partial/base selection, keyboard access, clipboard and PNG output, restricted pages, local addresses, a long URL, and light/dark appearance. Scan a downloaded PNG and the popup with a physical phone; automated decoding does not establish camera performance.

See [the release checklist](docs/RELEASE.md) for reproducible packaging, vendor verification, secret scanning, browser tests and the manual camera/repository gates. Automated checks do not replace the physical phone scan or establish that a URL is safe to share. The CI workflow validates code without publishing it.

## Third-party code

`vendor/qrcode.mjs` is the unmodified ES module from **qrcode-generator 2.0.4**, by Kazuhiko Arase (MIT). Its UTF-8 byte encoder is configured in `qr.mjs`. Source: https://www.npmjs.com/package/qrcode-generator/v/2.0.4. See `vendor/LICENSE`.

`jsqr` is a pinned development-only independent decoder, distributed under Apache-2.0; it is not loaded by the extension.

The encoder is also pinned in development dependencies so dependency alerts can track it. [Vendor provenance](vendor/provenance.json) records the runtime module's version, source and checksums; `npm run verify:vendor` checks it against the lockfile and installed package. Playwright is used only by browser checks. Runtime extension files have no npm dependency installation requirement.

## Security and license

See [SECURITY.md](SECURITY.md) for supported versions and vulnerability reporting.
Page QR is MIT licensed; see [LICENSE](LICENSE). Third-party notices are retained
in `vendor/LICENSE`.
