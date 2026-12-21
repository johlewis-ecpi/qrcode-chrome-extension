# Security policy

## Supported versions

Security fixes target the latest release and the current `main` branch. Until
the first release, only the current source is supported.

## Reporting a vulnerability

Report vulnerabilities through GitHub's enabled private reporting channel:
https://github.com/johlewis-ecpi/qrcode-chrome-extension/security/advisories/new

Do not post exploit details, credentials, browsing URLs, screenshots containing
private data, or other sensitive information in public issues or pull requests.
If private reporting is temporarily unavailable, open an issue requesting a
private contact channel without including vulnerability details. Revoke or
rotate any exposed access links or credentials through the service that issued
them.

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
