# Project CLI

One CLI, zero-build TypeScript (`node packages/cli/src/main.ts`, Node ≥ 24 type stripping), exposed as `pnpm <x>` at the root (`"bo": "node packages/cli/src/main.ts"` in booker). Same contract as Teetsh's `tdev`:

- every command has `--help` and `--json`;
- failures print `{"error":{"code","message","hint"}}` with `--json`, else `error [code]: message / hint: …`;
- exit codes: 0 ok · 1 failed · 2 usage · 3 guard refused (`db reset` without `--yes`) · 4 not ready (api down → "hint: bo dev --only api");
- long error text truncated to ~400 chars for humans.

Built with `effect/cli` (Effect 4: `import { Command, Flag } from "effect/cli"`; `Flag.Boolean("json").pipe(Flag.withDefault(false))`; `Command.make(name, flags, handler)`, `Command.withSubcommands`, `Command.run(cmd, { version })`, `NodeRuntime.runMain` + `NodeServices.layer` from `@effect/platform-node`). Any CLI lib works; keep the contract.

## Command set that paid for itself on day one

```
doctor                 node/pnpm/docker versions, PG container health, worktree name, db, ports → writes .ports
db up                  docker compose up -d --wait pg
db migrate             create the worktree DB if missing, create app login role, apply pending SQL files, grant
db seed                idempotent dataset (wipes + recreates the dev entities)
db status [--json]     exists? pending migrations
db reset --yes         drop the worktree DB (guard → exit 3)
db psql [--app]        docker exec psql, owner or RLS-subject role
db url [--app]         print the connection string
dev [--only a,b]       spawn services with this worktree's ports/env; pidfile; refuses a second supervisor
dev status             lsof on our ports → up/down + pid
dev down               SIGTERM supervisor, then anything on our ports, SIGKILL after 500 ms
test all               typecheck → unit (Vitest vs real PG) → e2e (Playwright), stop at first failure = CI gate
test typecheck|unit|e2e [--headed]
api query -q '<gql>' [--as owner|none|<id>]   curl-free API calls with the dev identity
dev-user               seeded identities + paste-ready URLs (TEMP until auth)
```

## Source layout (booker)

```
packages/cli/src/main.ts            command tree + error → exit code mapping
packages/cli/src/env.ts             loadEnv(): worktree name, db name, port block, writes .ports, loads .env
packages/cli/src/output.ts          CliError (Data.TaggedError), jsonOut, exitCode
packages/cli/src/commands/{db,dev,doctor,test,dev-tools}.ts
packages/cli/src/seed.ts            dataset
packages/db/src/migrate.ts          forward-only runner: schema_migrations table, advisory lock, one txn per file
```

## Gotchas

- `lsof` exits 1 when any `-i` has no match but still prints the rest: read `e.stdout` in the catch.
- Spawned `pnpm --filter x dev` children survive a killed parent terminal: keep a pidfile, kill by port as fallback, and let Playwright start servers directly (`node apps/api/src/main.ts`), not through the supervisor, so its process-group kill reaches them.
- `pnpm -r exec tsc` fails on packages without a tsconfig (the shared tsconfig package): use `pnpm -r run typecheck`; `vitest run --passWithNoTests` for packages with no tests yet.
- Biome `--unsafe` turns deliberate `!` into `?.` and breaks types/behaviour: run safe fixes only, or turn `noNonNullAssertion` off when `noUncheckedIndexedAccess` is on.
