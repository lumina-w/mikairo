# Owner setup checklist

Last updated: 29-12-2026

The settings that live outside the repository and that only the owner can
make, in the order they unblock each other. Each step points to the document
that holds the details; this file adds no rule of its own. Names only: no
value, hostname, address or account identifier is written here or in any
other file of the repository.

Status on 29-12-2026: steps 1, 2 and 3 are done, and both environments of step
5 are deployed; what is left of each step is in `ROADMAP.md`, "Release of the
MVP".

## Contents

<!-- toc -->
- [1. GitHub: secrets](#1-github-secrets)
- [2. GitHub: branch protection](#2-github-branch-protection)
- [3. GitHub: environments of `mikairo`](#3-github-environments-of-mikairo)
- [4. Cloudflare (`DNS_PROVIDER`)](#4-cloudflare-dns_provider)
- [5. VPS (Hostinger)](#5-vps-hostinger)
- [6. External uptime monitor](#6-external-uptime-monitor)
- [7. Open value](#7-open-value)
- [After the setup](#after-the-setup)
<!-- tocstop -->

## 1. GitHub: secrets

In `lumina-w/mikairo` (Settings, Secrets and variables, Actions) or inherited
from the organization:

| Secret or variable | Used by |
|---|---|
| `AUTOMERGE_APP_PRIVATE_KEY`, `AUTOMERGE_APP_CLIENT_ID` (variable) | `automerge-dev.yml` and `promote-dev-to-stg.yml`, which act as the `lumina-w-automerge` App |
| `GITLEAKS_LICENSE` | `ci.yml`, `gitleaks` job |

## 2. GitHub: branch protection

The settings of `dev`, `stg` and `main` (required checks per branch, the
up-to-date rule on `dev`, review count, deletion and force push, merge
methods) are defined once in `rules/flow.json` of
`lumina-w/engineering-standards` and applied by its `repo-sync` workflow. They
are not copied here: that file is the only source.

Check: a pull request into `dev` shows its required checks as "Expected" or
pending and does not merge until they are green.

## 3. GitHub: environments of `mikairo`

Create the environments `staging` and `production` (Settings, Environments)
with the secrets and variables listed in `deploy/DEPLOYMENT.md`,
"CD workflows" (`VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, `VPS_HOST`, `VPS_USER`,
`VPS_SSH_PORT`, `VPS_DEPLOY_PATH`, `VPS_DEPLOY_ENABLED`).

- Leave `VPS_DEPLOY_ENABLED` unset until step 5 is done: pushes then publish
  images and the deploy job only writes a notice.
- Required reviewers on `production` are optional; with them, every
  production deploy waits for an approval.

## 4. Cloudflare (`DNS_PROVIDER`)

Zone of `PRODUCT_DOMAIN`, with the subdomains of `/docs/VARIABLES.md`:

- `STAGING_APP_DOMAIN`: record to the VPS, proxied, with an Origin Rule that
  sends HTTP to 8080 and HTTPS to 8443; SSL/TLS Full (strict) for that
  hostname; "Always Use HTTPS" leaves `/.well-known/acme-challenge/` on HTTP
  (`vps-hostinger.md`, "Reverse proxy and TLS").
- `APP_DOMAIN`: record to the VPS, proxied (decided on 10-11-2026, the way
  the other Lúmina W products work), with the same SSL/TLS mode and ACME
  exception as staging.
- `PRODUCT_DOMAIN` and `STAGING_SITE_DOMAIN`: the records Vercel asks for
  when the landing project exists (`page/`).
- `DOCS_DOMAIN`: the record Vercel asks for when the guide site project
  exists (`docs/`, ADR 0014). Vercel builds neither
  site: `sites.yml` builds them from `main` and uploads them prebuilt, with the
  `PUBLIC_*` values of the GitHub Environment `production`.
- Email records of `PRODUCT_DOMAIN` (SPF, DKIM, DMARC) from Brevo.

## 5. VPS (Hostinger)

Follow `deploy/DEPLOYMENT.md`, "First setup of an environment",
once for `stg` and once for `prod`. On top of it:

- A deploy user, member of the `docker` group, owner of the clone, with a
  read-only deploy key for `mikairo` and `docker login ghcr.io` with a
  read-only packages token. Its private SSH key goes to `VPS_SSH_KEY` (step 3)
  and the VPS host key to `VPS_KNOWN_HOSTS`.
- Firewall (SR-23 in `/docs/security/security-requirements.md`): 80, 443 and SSH
  open; 8080 and 8443 open only to Cloudflare's published proxy ranges.
- In `deploy/.env.stg`, `PROXY_HTTP_PORT=8080` and `PROXY_HTTPS_PORT=8443`.
- `deploy/scripts/cloudflare-ips.sh <env>` before the first deploy (part of
  the first setup in `deploy/DEPLOYMENT.md`), so nginx restores the
  visitor's address from the start.
- Then set `VPS_DEPLOY_ENABLED` to `true` in each environment.

Check: `deploy/scripts/status-report.sh <env> --print` on the VPS reports OK.

## 6. External uptime monitor

A third-party account (free tier) watching `https://<APP_DOMAIN>/api/v1/health`
(`vps-hostinger.md`, "Monitoring (MVP level)").

## 7. Open value

- `VPS_REGION` in `/docs/VARIABLES.md`. Once known, it goes into that file and
  into the privacy documents (international transfers).

## After the setup

- Rehearse a restore on staging (`deploy/DEPLOYMENT.md`, "Restore")
  and record the date in the checkpoint (SR-25).
- Run the manual release checks on staging (`ROADMAP.md`, "Acceptance").
