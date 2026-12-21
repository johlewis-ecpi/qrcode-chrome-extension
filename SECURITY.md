# Security policy

## Supported versions

Security fixes target the latest release and the current `main` branch. Until
the first release, only the current source is supported.

## Reporting a vulnerability

Use GitHub's private reporting channel when available:
https://github.com/johlewis-ecpi/qrcode-chrome-extension/security/advisories/new

Private reporting is not available while the current private repository's
GitHub plan does not support it. Until the maintainer enables it, open a public
issue containing only a request for a private contact channel, with no exploit
details, credentials, browsing URLs, screenshots, or other sensitive data.
Wait for a private channel before sending the report. Do not post secrets in
public issues or pull requests. Revoke or rotate any exposed access links or
credentials through the service that issued them.

Include the affected extension version, Chrome version, a minimal reproduction
using synthetic URLs, expected versus actual behavior, and the likely impact.
No response-time guarantee is currently offered.

## Security boundaries

- The extension reads a tab URL only after its toolbar action is invoked and
  requests only `activeTab`. It does not inspect page content or cookies.
- QR generation is local. There is no history, telemetry, URL storage, backend,
  remote code, or runtime network connection.
- Clipboard writes and PNG downloads are explicit user actions. Their outputs
  persist outside the extension and can be read or shared by other software.
- Full URL mode intentionally preserves query strings and fragments. Partial
  mode removes the query string but preserves fragments. Neither is a secret
  sanitizer: a URL can itself convey account access or private information.
- Unsupported schemes and URLs with embedded username/password are rejected.
- Malicious URL execution, unintended external transmission, incorrect QR
  destinations, unexpected privilege access, and release tampering are in scope.
  Intentional sharing of the displayed URL is expected behavior.

See `docs/RELEASE.md` for automated checks and the remaining manual release gate.
