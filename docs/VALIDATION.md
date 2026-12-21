# Validation record

Date: 2026-12-21. Initial pre-commit validation of version 1.0.0.

## Completed locally

- Seven Node tests: exact URL transformations, rejected input, local-address
  notice coverage, independent QR pixel decoding, byte capacity and permissions.
- Five packaging boundary tests: deterministic output, exclusion of an unrelated
  private file, rejection of extra archive members/source drift, and rejection
  of path traversal/symlinked release inputs and covert archive metadata/trailers.
- Vendor verification: version, npm archive integrity, module/notice checksums,
  and exact comparison against the installed integrity-locked package.
- Gitleaks 8.30.1 directory scan: no leaks found. No Git history exists yet.
- `npm audit --audit-level=low`: zero known vulnerabilities in the locked tree.
- Real action-popup suite on Chrome 159 in a temporary profile: native `activeTab`
  grant and URL read, full/partial/base QR decode, keyboard arrows, successful
  clipboard write, PNG equality, resetting selection, unsupported pages,
  missing/empty query, local notice, overflow recovery, offline generation,
  and incognito/regular URL and selection isolation. Clipboard rejection and
  missing/rejected tab queries are controlled API fault-injection cases.
- Light/dark screenshots inspected; captures stay under ignored `output/`.

The scan reviews source and reachable security controls; it is not exhaustive
verification of browser internals or every third-party algorithm.

## Publication state and remaining gates

- GitHub dependency vulnerability alerts and automated security fixes enabled.
- After the reviewed source was committed and pushed with user authorization,
  the repository was made public. Secret scanning, push protection and private
  vulnerability reporting are now enabled and API-verified, alongside dependency
  alerts and automatic security fixes.
- Repository Actions settings enforce immutable GitHub-owned actions, read-only
  default tokens, and no pull-request approvals by Actions. The hosted security
  workflow runs on pushes; its current result is visible in GitHub Actions.
- A physical phone scan, increased text scaling, and OS-level clipboard denial
  remain manual release checks. See `RELEASE.md`.
- No extension release or store publication was performed. A clean source scan
  does not waive the manual release gates. The initial scan and local checks
  preceded the authorized Git publication.
