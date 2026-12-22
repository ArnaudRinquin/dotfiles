---
name: project-starter
description: Arnaud's recipe for starting a new code project so that many agents can work on it in parallel from day one — monorepo + project CLI (`<x> doctor/db/dev/test`), one DB + port block per git worktree, Orca worktree setup/teardown hooks, docs skeleton (CONTEXT.md, conventions, ADRs, backlog, lane briefs), golden vertical slice before any fan-out, "nothing manual twice". Use when bootstrapping a repo, adding the per-worktree dev CLI to an existing one, or preparing a codebase for /spawn lanes.
---

# Project starter

Reference implementation: `~/projects/booker` (Rebond, Oct 2026). When in doubt, open that repo and copy the shape, not the domain.

## Order of work (don't skip 3)

1. **Decide** with `/grill-me`: stack, tenancy, events, money, auth, hosting, workflow. Write each hard-to-reverse choice as `docs/adr/NNNN-slug.md` (3 sentences: context, decision, why) and the vocabulary as `CONTEXT.md` (`grill-with-docs` format).
2. **Groundwork, serial, one agent** (see `reference/groundwork.md`): monorepo, CLI, DB per worktree, schema patterns, test harness, CI gate.
3. **Golden vertical slice**: one real feature end to end (command → API → UI → e2e), tests included. It is the template every lane copies. Fan-out before it exists = N dialects.
4. **Lane briefs** in `docs/lanes/<name>.md` (scope, owned tables/modules, API/UI, tests, don'ts, done-when), then `scripts/spawn-lane.sh <repo> <lane> @prompt.txt` one worktree per lane (prompt: "read CLAUDE.md, then docs/lanes/<name>.md, deliver it, `<cli> test all` green, `gh pr create`"). The script verifies the agent actually received the prompt — Orca's `--prompt` is dropped with `--setup run`.
5. Backlog and decisions stay in `docs/` (`backlog.md`), never in a tracker, unless the project says otherwise.

## Principles to write into CLAUDE.md

- **Nothing manual twice**: any hand step (psql, curl, dev identity, grants, deploy) becomes a CLI command or a `doctor` check in the same change; docs show the command, not the steps.
- Business rules live in one package; every delivery surface (HTTP/GraphQL, MCP, CLI) is a thin adapter over the same commands.
- Lanes own tables + modules; they talk through the schema and a domain-event contract fixed during groundwork. Migrations are hand-written, timestamp-named, forward-only — never collide across worktrees, never edited once applied.
- Ports and DB name derive from the worktree; read `.ports`, never hardcode.
- Tests hit the real database (constraints, RLS); e2e starts its own servers from `.ports` and re-seeds first.
- Prod-guard every dev shortcut (`NODE_ENV !== "production"`), and name it TEMP with the lane that removes it.
- Check installed `.d.ts`/docs for anything released after the model's cutoff; don't trust memory.

## Pieces (details in `reference/`)

| Piece | File |
|---|---|
| Monorepo, CLI shape (`doctor`, `db up/migrate/seed/status/reset/psql/url`, `dev`/`dev down`/`dev status`, `test all/typecheck/unit/e2e`, `api query`, `dev-user`), exit codes, `--json` | `reference/cli.md` |
| Per-worktree env: DB name + port block hashed from the worktree, `.ports` file, Playwright reading it | `reference/worktrees.md` |
| Orca hooks: `orca.yaml`, `scripts/worktree-setup.sh`, `scripts/worktree-archive.sh`; `scripts/spawn-lane.sh` (create + verify prompt submitted) | `reference/worktrees.md` |
| Docs skeleton + lane brief template | `reference/docs.md` |
| Groundwork checklist + gotchas met on booker (Effect 4 vs 3, RLS not applied to table owner, lsof exit codes, Biome unsafe fixes, orphaned dev servers, DST in planning math) | `reference/groundwork.md` |
