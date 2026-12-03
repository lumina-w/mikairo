# Kairo UI

Kairo's product Design System package: `@lumina-w/kairo-ui`.

This repository is initialized from the Lúmina W React Design System standard. Its package structure, build tooling, Storybook, accessibility tooling and release configuration are prepared. Component definitions and implementations are intentionally pending product-owner decisions.

## Current scope

- Component inventory and specifications: pending product-owner definition.
- Product design tokens: carried over from the current Kairo design handoff and subject to the product owner's review.
- Components: none implemented yet.
- Publication: disabled while the package is private and incomplete.

Before adding components, define their names, responsibilities, variants, states, accessibility behavior and public props with the product owner. Use the current product design documentation in `mikairo-docs/docs/design/docs/components.md` and its decision records as source material, then record the approved component scope here.

## Development

Requires Node 24 LTS and `pnpm@11.10.0`.

```sh
pnpm install --frozen-lockfile
pnpm run format:check
pnpm run lint
pnpm run typecheck
pnpm run build
pnpm run build-storybook
```

Unit and accessibility checks will be enabled with the approved component specifications and their tests and stories. The library is configured to emit tree-shakeable ESM modules, TypeScript declarations, CSS tokens (`./tokens.css`), Tailwind v4 theme variables (`./theme.css`) and precompiled styles (`./styles.css`). React and React DOM remain peer dependencies. The package stays private until a release is explicitly enabled.

## Engineering standards

- Work on a scoped branch from `main` and open a pull request to `main`.
- Use Conventional Commits with a required scope, a lowercase subject and no trailing period.
- CI checks formatting, lint, types, library build, Storybook build and the package tarball.
- Shared workflows check commit messages, pull request titles, secrets and high severity dependency vulnerabilities.
- Unit, SSR and accessibility gates are pending the product owner's component specifications. Releases and package publication remain disabled.

## References

- Corporate standard: [React Design System Standard](https://github.com/lumina-w/engineering-standards/blob/main/docs/engineering-standard/react-design-system-standard.md)
- Product design handoff: [`mikairo-docs/docs/design/`](https://github.com/lumina-w/mikairo-docs/tree/main/docs/design)
