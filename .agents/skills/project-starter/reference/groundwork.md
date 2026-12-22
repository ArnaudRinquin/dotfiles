# Groundwork checklist (serial, one agent, before any fan-out)

Order that worked on booker (24 Oct 2026, ~1 day):

1. Tooling skeleton: pnpm workspaces + `catalog:` for shared versions, Turbo, Biome, shared tsconfig package (`base.json`, `react.json`), `.node-version`, `.npmrc` `engine-strict=true`, `engines` in root package.json. Pin versions you **checked with `pnpm view <pkg> version`** — the model's memory is months old.
2. Docker Postgres + `cli db up/migrate/seed`. Migration runner before any schema.
3. Only the slice's tables + the patterns (RLS helper policy, outbox table, updated_at trigger, grants, two roles). Lanes add their own tables.
4. Domain command + integration test vs real PG (happy, constraint violation → tagged error, RLS leak blocked).
5. HTTP/GraphQL adapter with one bridge function mapping tagged errors → wire codes; print the schema to a file; client codegen.
6. Minimal UI page using the design tokens (lift them from the mockup into `packages/ui/tokens.css`).
7. Playwright: config reads `.ports`, `globalSetup` re-seeds, `webServer` starts services directly.
8. Worker (jobs + outbox relay) and the second view layer (MCP) over the same commands — proves the adapter boundary is real.
9. `conventions.md`, `CLAUDE.md`, README tour. Commit on main (authorised for groundwork only), push.
10. Advisor/second-reader pass; then harden: bound SQL params for tenant settings, prod-guards on dev shortcuts, clean process shutdown, exit codes verified.

## Gotchas met on booker

- **Effect 4.0** (Oct 2026) merged `@effect/cli`, `schema`, `sql`, `platform` into `effect` (`effect/cli`, `Schema` in root, `Context.Service<Self, Shape>()("key")`, `Layer.effect`, `Effect.callback`, `Schema.Literals`, `Schema.check(Schema.isUUID())`, `decodeUnknownEffect`); `@effect/platform-node` 4.x. Grep the installed `.d.ts` for signatures; doc examples live in the comments above each export.
- RLS is not enforced for the table owner → two roles. `SET LOCAL`/`set_config(..., true)` per transaction, values **bound** (`sql\`…${v}…\``), never interpolated.
- Exclusion constraints need `btree_gist`; Drizzle can't express them → raw SQL migration; keep the Drizzle schema in sync by hand.
- Pothos fields are nullable by default → `defaultFieldNullability: false` or every client type becomes `| null`.
- graphql-codegen `client-preset` needs `@graphql-typed-document-node/core` installed in the app and `useTypeImports: true` (types-only package; Vite can't resolve a value import).
- Planning grids: compute positions from wall-clock `getHours()*60+getMinutes()`, not from `dayStart + minutes`, or DST days shift everything.
- Playwright `reuseExistingServer` + an orphaned stale dev server = tests run against old code. `dev down` by port fixes it.
- Seeds must be idempotent across global tables (users): wipe the dev set by a marker (`@example.test` emails) and recreate.
- `pnpm install --silent` hides catalog errors; run it visibly once after editing `pnpm-workspace.yaml`.
