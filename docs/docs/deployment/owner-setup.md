# Owner setup checklist

Last updated: 10-11-2026

The settings that live outside the repositories and that only the owner can
make, in the order they unblock each other. Each step points to the document
that holds the details; this file adds no rule of its own. Names only: no
value, hostname, address or account identifier is written here or in any
other file of the repositories.

Status on 10-11-2026: step 2 is done (`dev` only, see there); every other
step is pending, and the decisions they needed are taken.

## 1. GitHub: secrets of the four repositories

In `mikairo-docs`, `mikairo-back`, `mikairo-front` and `mikairo-page`
(Settings, Secrets and variables, Actions):

| Secret | Used by |
|---|---|
| `PROMOTE_TOKEN` | `automerge-dev.yml` and `promote-dev-to-stg.yml` (shared git flow) |
| `GITLEAKS_LICENSE` | `ci.yml`, `gitleaks` job. Also in the Dependabot secret store, or Dependabot PRs fail the scan |
| `DEV_STANDARDS_DEPLOY_KEY` | `commit-lint.yml` and `pr-title.yml` (reads `@lumina-w/dev-standards`) |

The default branch of each repository is `dev`: set by `repo-sync.yml`
(step 2) on 10-11-2026, since the four repositories had `main`.

## 2. GitHub: branch protection

The settings of `dev`, `stg` and `main` (required checks per branch, the
up-to-date rule on `dev`, review count, deletion and force push, merge
methods) are defined once in `rules/flow.json` of `@lumina-w/dev-standards`.
They are not copied here: that file is the only source.

Done on 10-11-2026 for `dev`, through the manual `repo-sync.yml` workflow of
`lumina-w/agents`, which applies that file to the repositories of its
`.github/repo-sync.config.yml` (the four Mikairo repositories since agents
PR 36; `BRANCH_PROTECTION_TOKEN` covers them):

- Default branch `dev`, squash and merge commits allowed, no rebase, head
  branches deleted on merge (agents PR 37 added the default branch).
- `dev` of `mikairo-back`: the checks of `flow.json` that its workflows produce,
  plus its two own jobs, `Types, Redis tests and coverage` and `Deploy scripts
  (shellcheck, compose config, backup and restore tests)`, listed in
  `extra_required_checks` of that config file (owner decision).
- `dev` of `mikairo-docs`, `mikairo-front` and `mikairo-page`: the checks their
  workflows produce today (pull request title, base, commit format, secret
  scan); the stack CI and audit checks join with their first application
  code, on the next run of `repo-sync.yml`.
- `stg` and `main` are still unprotected: they hold only the initial commit,
  with no workflow, and `repo-sync.yml` skips a branch with none. Run it again
  once the first `dev -> stg` promotion is merged (for `stg`) and once the
  first `stg -> main` is merged (for `main`).

Why it matters: until the checks are required, `automerge-dev.yml` merges a
pull request into `dev` before its checks finish (it happened on 10-11-2026).

Check: a pull request into `dev` shows its required checks as "Expected" or
pending and does not merge until they are green.

## 3. GitHub: environments of `mikairo-back`

Create the environments `staging` and `production` (Settings, Environments)
with the secrets and variables listed in `mikairo-back/docs/deployment.md`,
"CD workflows" (`VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, `VPS_HOST`, `VPS_USER`,
`VPS_SSH_PORT`, `VPS_DEPLOY_PATH`, `VPS_DEPLOY_ENABLED`).

- Leave `VPS_DEPLOY_ENABLED` unset until step 5 is done: pushes then publish
  images and the deploy job only writes a notice.
- Required reviewers on `production` are optional; with them, every
  production deploy waits for an approval.

## 4. Cloudflare (`DNS_PROVIDER`)

Zone of `PRODUCT_DOMAIN`, with the subdomains of `../VARIABLES.md`:

- `STAGING_APP_DOMAIN`: record to the VPS, proxied, with an Origin Rule that
  sends HTTP to 8080 and HTTPS to 8443; SSL/TLS Full (strict) for that
  hostname; "Always Use HTTPS" leaves `/.well-known/acme-challenge/` on HTTP
  (`vps-hostinger.md`, "Reverse proxy and TLS").
- `APP_DOMAIN`: record to the VPS, proxied (decided on 10-11-2026, the way
  the other Lúmina W products work), with the same SSL/TLS mode and ACME
  exception as staging.
- `PRODUCT_DOMAIN` and `STAGING_SITE_DOMAIN`: the records Vercel asks for
  when the landing project exists (`mikairo-page`).
- `DOCS_DOMAIN`: the record Vercel asks for when the guide site project
  exists (the root of `mikairo-docs`, ADR 0014). The Vercel project builds with
  the Astro preset (`pnpm run build`, output `dist`) from `main`, with
  `PUBLIC_*` values only where they differ from the defaults of `.env.example`.
- Email records of `PRODUCT_DOMAIN` (SPF, DKIM, DMARC) from Brevo.

## 5. VPS (Hostinger)

Follow `mikairo-back/docs/deployment.md`, "First setup of an environment",
once for `stg` and once for `prod`. On top of it:

- A deploy user, member of the `docker` group, owner of the clone, with a
  read-only deploy key for `mikairo-back` and `docker login ghcr.io` with a
  read-only packages token. Its private SSH key goes to `VPS_SSH_KEY` (step 3)
  and the VPS host key to `VPS_KNOWN_HOSTS`.
- Firewall (SR-23 in `../security/security-requirements.md`): 80, 443 and SSH
  open; 8080 and 8443 open only to Cloudflare's published proxy ranges.
- In `deploy/.env.stg`, `PROXY_HTTP_PORT=8080` and `PROXY_HTTPS_PORT=8443`.
- `deploy/scripts/cloudflare-ips.sh <env>` before the first deploy (part of
  the first setup in `mikairo-back/docs/deployment.md`), so nginx restores the
  visitor's address from the start.
- Then set `VPS_DEPLOY_ENABLED` to `true` in each environment.

Check: `deploy/scripts/status-report.sh <env> --print` on the VPS reports OK.

## 6. External uptime monitor

A third-party account (free tier) watching `https://<APP_DOMAIN>/api/v1/health`
(`vps-hostinger.md`, "Monitoring (MVP level)").

## 7. Open value

- `VPS_REGION` in `../VARIABLES.md`. Once known, it goes into that file and
  into the privacy documents (international transfers).

## After the setup

- Rehearse a restore on staging (`mikairo-back/docs/deployment.md`, "Restore")
  and record the date in the checkpoint (SR-25).
- Run the manual release checks on staging (`../ROADMAP.md`, "Quality and
  release").
