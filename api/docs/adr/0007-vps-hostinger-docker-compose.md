# 0007. Deployment on a Hostinger VPS with Docker Compose

- Status: Accepted
- Date: 09-11-2026

## Contents

<!-- toc -->
- [Context](#context)
- [Decision](#decision)
- [Consequences](#consequences)
- [Alternatives considered](#alternatives-considered)
<!-- tocstop -->

## Context

Lúmina W runs its products on Hostinger VPS instances with Docker Compose, a
reverse proxy with TLS and daily PostgreSQL backups. Mikairo's MVP has modest
traffic and a single operator.

## Decision

One Docker Compose project per environment (`kairo-stg`, `kairo-prod`), both
on the same Hostinger VPS: `proxy`, `api`, `worker`, `beat`, `db`, `redis`,
plus a backup cron. Nginx as the reverse proxy, as in the other Lúmina W
products, with TLS certificates issued and renewed automatically through
ACME (Let's Encrypt).
Images built and scanned in CI, pulled by digest. Daily encrypted
`pg_dump` copied off the VPS, restore rehearsed quarterly. The landing is
static on Vercel, as the TerraCore landing is.

## Consequences

- Predictable cost, full control of data location (relevant for Law 1581),
  reuse of operational scripts and habits from the other products.
- Single point of failure: availability is best effort in the MVP; a second
  node is a later decision.
- The team owns OS patching, firewall, backups and monitoring; the deployment
  document lists each.

## Alternatives considered

- PaaS (Render, Fly.io, Railway): less operations, but more cost per
  resource, less control over data location, and a different operational
  model from the rest of the company.
- Kubernetes: unjustified complexity for one operator and one node.
- Serverless: poor fit for Celery, long-running syncs and a relational
  database with a tight connection budget.
