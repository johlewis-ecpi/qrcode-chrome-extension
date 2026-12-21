# Release and security checklist

The extension has no build step. Release tooling requires Node.js 24+, Python
3.10+, and Go (for the secret scanner). Browser checks use Playwright's pinned
Chromium, or an explicitly selected local Chrome channel.

## Reproduce the automated checks

```sh
npm ci --ignore-scripts
npm run check
npm audit --audit-level=low
npm run scan:secrets
npx --no-install playwright install chromium
npm run test:browser
```

On a machine with Chrome already installed, use
`PAGE_QR_BROWSER_CHANNEL=chrome npm run test:browser` instead of downloading
Chromium. Tests use a fresh temporary browser profile and synthetic URLs; they
do not attach to a personal browser session. The extension-debugging switch is
used only in that test profile, never by the shipped extension.

Clipboard writes are exercised in the real popup. Rejection handling is checked
with a controlled clipboard API rejection, since Chrome's extension permission
overrides do not reliably force a denial. Phone scanning and OS-level permission
behavior still require the manual checks below.

`npm run package` creates `output/page-qr-1.0.0.zip` and its `.zip.sha256`
checksum. `release-files.json` is the reviewed allowlist. File order, timestamps,
permissions and ZIP compression mode are fixed, so identical inputs produce
identical archives. `npm run verify:package` rejects added/missing entries or
bytes that differ from source. Nothing under `output/` is committed.

The GitHub security workflow has read-only repository permissions, no exposed
secrets, no automatic publication, immutable action references, and disabled
checkout credential persistence. It runs checks for pushes, pull requests,
manual invocations and a weekly schedule. Dependabot monitors npm and actions.
The Gitleaks CLI is pinned and runs without a commercial action or license key;
its first run needs network access through Go's module checksum database.
History scanning begins after the first commit; directory scanning works before
it. Rotate real leaked credentials; do not suppress them to make a check pass.

## Update the runtime QR dependency

1. Review the exact `qrcode-generator` package version and its upstream changes.
2. Install it with `npm install --save-dev --save-exact qrcode-generator@VERSION
   --ignore-scripts`. Never use a similarly named package.
3. Replace `vendor/qrcode.mjs` with the installed package's unmodified
   `dist/qrcode.mjs`. Review its code and license.
4. Update `vendor/provenance.json`: version, npm purl, archive URL and integrity
   from the lockfile, module SHA256, and vendor-license SHA256. Review any license
   change and preserve attribution.
5. Run the entire check sequence above and inspect the dependency and vendor diff.

The encoder is a pinned **development** dependency so dependency alerts and
`npm audit` inventory the code that is shipped in `vendor/`. It is not imported
from `node_modules` at runtime. `verify:vendor` binds version/registry integrity
and checks that the vendored module matches the installed package byte-for-byte.
A checksum detects changes relative to reviewed metadata; it does not establish
publisher trust or replace source review.

## Manual release gate

Do not describe a release as fully validated until these checks are recorded:

- [ ] Scan the popup with a physical phone camera for full, partial and base URLs.
- [ ] Scan a downloaded PNG; include a dense URL and both light/dark browser themes.
- [ ] Check keyboard-only use and readable status/focus at increased text scaling.
- [ ] Open the real toolbar popup in regular and incognito windows (incognito must
      be explicitly allowed by the user); confirm selection/URL state does not
      survive closing or cross windows. The automated suite also exercises the
      real extension action, not just a stubbed tab URL.
- [ ] Confirm the supported Chrome version and platform pass the browser suite.
- [ ] Verify the archive checksum and its allowlisted contents.

Camera performance cannot be established by a desktop decoder. Never record
real private URLs or access-token links in committed test fixtures/screenshots.

## Repository protections

The repository is public. GitHub secret scanning, push protection, private
vulnerability reporting, dependency vulnerability alerts and automated security
fixes are enabled. Actions permits only GitHub-owned actions pinned to immutable
commits, defaults tokens to read-only, and cannot approve pull requests. These
are repository settings verified through GitHub's API; the workflow alone does
not enable them.

- [x] Enable GitHub secret scanning and push protection.
- [x] Enable private vulnerability reporting and verify the SECURITY.md link.
- [ ] Verify the default branch requires the GitHub Actions `checks` result and
      blocks force pushes/deletions before publishing a new release.
- [ ] Keep maintainer account 2FA enabled; repository automation does not manage
      personal account authentication settings.
- [x] Inspect the staged file list and changes before the initial commit; only
      reviewed source, documentation and tooling were included.
- [ ] Complete a security review of the exact source/release archive being tagged.

No workflow commits, pushes, publishes, or changes repository visibility.
