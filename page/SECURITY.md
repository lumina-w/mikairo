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

A static landing on Vercel with one Vercel Function for the waitlist (no code
yet). Areas of interest once it exists:

- Script injection, open redirects or a CSP weakness.
- The waitlist function: injection, enumeration of registered emails, spam,
  bypass of the honeypot or the consent requirement.
- Secrets or private values in the bundle or the git history.
- Third-party scripts loaded without the consent the privacy policy requires.

## Principles

- Static output; the only server code is the waitlist function, which stores
  name, email and consent (no IP) with a server-only key.
- Only `PUBLIC_*` variables reach the client; `.env` is never committed.
- Security headers and a strict CSP in `vercel.json`.
- Secret scanning and dependency audits in CI once code exists.

Product-wide requirements: `mikairo-docs/docs/security/`.
