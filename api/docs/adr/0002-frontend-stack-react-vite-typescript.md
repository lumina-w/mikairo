# 0002. Frontend stack: React, Vite, TypeScript, Tailwind, Recharts, react-i18next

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

The client is an installable PWA that must work offline on phones and
desktops, render charts, and ship in two languages. The organization already
builds a React + Vite + TypeScript + Tailwind SPA, so patterns and tooling are
known.

## Decision

React with Vite and TypeScript (strict), pnpm as the package manager (as in
the Lúmina W Astro repos), Tailwind for styling,
vite-plugin-pwa (Workbox) for the service worker and manifest, Recharts for
bars, donut and line charts, a custom SVG component for the GitHub-style
heatmap, react-i18next for translations.

## Consequences

- Fast builds, typed code, a large ecosystem and shared conventions with the
  other Lúmina W frontend.
- vite-plugin-pwa generates a correct precache and manifest without
  hand-written service worker code; a custom `push` handler is only needed in
  Phase 2.
- Recharts is declarative and SVG-based, good enough for the dashboard's
  volume; the heatmap is simple enough to own.
- No server-side rendering: the app is behind a login, so SEO is irrelevant
  and the shell loads from cache.

## Alternatives considered

- Next.js or Remix: SSR adds a Node server the product does not need.
- Svelte or Vue: smaller bundles, but no shared experience in the team.
- A native app (React Native, Flutter): doubles the surface and removes the
  "install from the browser" distribution the product relies on.
