# Security policy

## Reporting a vulnerability

If you find a vulnerability in Mikairo or in this documentation, **do not open a
public issue**.

Preferred channel: **GitHub Private Vulnerability Reporting**. In the
**Security** tab of the repository, use "Report a vulnerability". This requires
the option to be enabled in `Settings -> Code security -> Private vulnerability
reporting`.

Alternative: write to `SUPPORT_EMAIL` (`contact@luminaw.co` for now, see
`docs/VARIABLES.md`). Include:

- A description of the issue and its impact.
- Steps to reproduce (a proof of concept if possible).
- The affected document, commit or, later, version.

We acknowledge reports within a reasonable time and keep the reporter informed
until the fix lands.

## Scope of this repository

This repository holds documentation only. Relevant findings are:

- A documented design that would be insecure if built as written (for example
  a missing authorization rule, an unsafe default, a token stored in clear).
- Secrets or real configuration values committed by mistake.
- Personal data of real people committed by mistake.

## Security principles of the product

The full requirements are in `docs/security/security-requirements.md` and the
threat model in `docs/security/threat-model.md`. In short:

- Total data isolation per user: every query is scoped to the authenticated
  user; no object is reachable by identifier alone.
- Session authentication with `httpOnly`, `Secure`, `SameSite` cookies and CSRF
  protection; no tokens in `localStorage`.
- OAuth tokens (Google) encrypted at rest; minimal scopes; read-only calendar
  access.
- Habit and health-adjacent data treated as sensitive personal data.
- Secrets only in the environment, never in code or documentation.
- OWASP ASVS level 2 as the reference checklist; secret scanning and dependency
  audits in CI from the first commit of application code.
