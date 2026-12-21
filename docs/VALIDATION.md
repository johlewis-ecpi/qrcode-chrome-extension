# Validation record

Date: 2026-12-21. Current uncommitted version: 1.0.0.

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

## External state and remaining gates

- GitHub dependency vulnerability alerts and automated security fixes enabled.
- Secret scanning/push protection rejected by GitHub for the private repository;
  private vulnerability reporting returned unavailable. Enable and verify these
  after public visibility/plan support is available. CI Gitleaks is an additional
  control, not a claim that GitHub push protection is active.
- CI source has read-only permissions and pinned actions. Hosted CI cannot run
  until source is committed/pushed; no such action was taken during this work.
- A physical phone scan, increased text scaling, and OS-level clipboard denial
  remain manual release checks. See `RELEASE.md`.
- No commits, staging, pushes, releases, or repository visibility changes were
  performed. A clean source scan does not waive the manual/service release gates.
