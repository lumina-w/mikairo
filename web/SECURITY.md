# Security policy

## Reporting a vulnerability

If you find a vulnerability in Mikairo, **do not open a public issue**.

Preferred channel: **GitHub Private Vulnerability Reporting**. In the
**Security** tab of the repository, use "Report a vulnerability". This requires
the option to be enabled in `Settings -> Code security -> Private vulnerability
reporting`.

Alternative: write to `SUPPORT_EMAIL` (`contact@luminaw.co` for now, see
`mikairo-docs/docs/VARIABLES.md`). Include a description and impact, steps to
reproduce (a proof of concept if possible) and the affected commit or version.

We acknowledge reports within a reasonable time and keep the reporter informed
until the fix lands.

## Scope of this repository

The PWA (no code yet). Areas of interest once code exists:

- Cross-site scripting or any way to run script in the app origin.
- Leakage of another user's data through IndexedDB, the service worker cache
  or an account switch on a shared device.
- CSRF bypass on writes.
- Secrets or private values in the bundle or the git history.

## Principles

- The session is an `httpOnly` cookie; the app never reads or stores a token.
- Strict Content Security Policy; no inline scripts; no third-party scripts in
  the MVP.
- Only public `VITE_*` values reach the bundle.
- Local data belongs to the signed-in user and is wiped on logout and account
  switch.

Product-wide requirements and threat model: `mikairo-docs/docs/security/`.
