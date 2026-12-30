# Security policy

## Contents

<!-- toc -->
- [Reporting a vulnerability](#reporting-a-vulnerability)
- [Scope of this repository](#scope-of-this-repository)
- [Principles](#principles)
<!-- tocstop -->

## Reporting a vulnerability

If you find a vulnerability in Mikairo, **do not open a public issue**.

Preferred channel: **GitHub Private Vulnerability Reporting**. In the
**Security** tab of the repository, use "Report a vulnerability". This requires
the option to be enabled in `Settings -> Code security -> Private vulnerability
reporting`.

Alternative: write to `SUPPORT_EMAIL` (`contact@luminaw.co` for now, see
`api/docs/VARIABLES.md`). Include a description and impact, steps to
reproduce (a proof of concept if possible) and the affected commit or version.

We acknowledge reports within a reasonable time and keep the reporter informed
until the fix lands.

## Scope of this repository

The Django REST API and the Celery workers. Areas of interest:

- Authentication, sessions, CSRF and account recovery.
- Per-user data isolation (any way to read or change another user's data).
- The offline sync endpoints (`/api/v1/sync/`).
- Google OAuth flows and the storage of calendar tokens.
- Export and account deletion.
- The internal Lúmina OS APIs (`/internal/*`).
- Secrets or real configuration values committed by mistake.

## Principles

Backend rules: [`api/docs/security.md`](api/docs/security.md). Product-wide
requirements and threat model: `api/docs/security/`.
