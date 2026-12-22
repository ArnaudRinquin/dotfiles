# One environment per git worktree

Goal: N agents in N worktrees never share a DB or a port, and need zero manual setup.

## Derivation (`packages/cli/src/env.ts` in booker)

```ts
root  = git rev-parse --show-toplevel
name  = "main" if root is the main checkout (git-common-dir == .git) else basename(root) slugified
db    = `<proj>_<name>`                         // booker_main, booker_lane_payments
base  = name == "main" ? 4000 : 4100 + (sha1(name) % 80) * 10
ports = { api: base, desk: base+1, player: base+2, mcp: base+3 }
```
Written to `<root>/.ports` (gitignored):
```
API_PORT=4760
DESK_PORT=4761
PLAYER_PORT=4762
MCP_PORT=4763
DB_NAME=booker_lane_payments
DATABASE_URL=postgres://app_login:…@localhost:5440/booker_lane_payments
```
Everything reads `.ports`: `dev` passes them as env to services, Playwright's config parses it for `baseURL` + `webServer`, vite gets `--port` + `VITE_API_PORT`, tests use `<db>_test_<name>` on the same server. One shared Postgres container (`docker compose`, host port 5440) holds all the DBs; `db migrate` creates the worktree's on first run.

`BO_ENV_NAME` env var overrides the derived name (CI, ad-hoc).

## Orca hooks (repo root)

`orca.yaml`
```yaml
scripts:
  setup: ./scripts/worktree-setup.sh
  archive: ./scripts/worktree-archive.sh
setupAgentStartupPolicy: wait-for-setup      # agent starts only after setup exits 0
defaultTabs:
  - { title: dev, command: pnpm bo dev }
```
`scripts/worktree-setup.sh` (idempotent, ~1 min): `cd $ORCA_WORKTREE_PATH` (fallback `git rev-parse --show-toplevel`), `fnm use --install-if-missing`, assert Node ≥ 24, `pnpm install --frozen-lockfile --prefer-offline`, `bo db up`, `bo db migrate`, `bo db seed`, `bo doctor`.
`scripts/worktree-archive.sh`: `bo dev down`, `bo db reset --yes` (both `|| true`).

## Spawning lanes outside the Teetsh monorepo

The `/spawn` skill hardcodes the Teetsh repo. For another repo use the skill's script, one call per lane (run them in parallel, in background):
```sh
~/.claude/skills/project-starter/scripts/spawn-lane.sh <repo> <lane> @prompt.txt [--model claude-opus-5-5] [--base origin/main]
```
It prechecks the branch name (Orca silently suffixes `-2`), runs `orca worktree create --name lane/<lane> --agent claude --setup run --prompt …` (branch `lane-<lane>`, worktree `~/orca/workspaces/<repo>/lane-<lane>`), nests it under the caller's Orca worktree when there is one (Orca infers the parent; never `--no-parent`), waits for the claude terminal, and **verifies the prompt was submitted**: Orca's `--prompt` is not reliably delivered with `--setup run` (seen twice on booker: every agent idle at `❯`, `Ctx 0.0%`). If idle it `terminal send`s the prompt and re-checks; exit 0 only when the agent's context is > 0 %. Prints ports/DB and the terminal handle.

Manual equivalents: `orca terminal read --terminal <h> --screen` (the `terminal list` preview is stale for TUIs; only `--screen` is truthful), `orca terminal send --terminal <h> --enter --wait-submit 15 --text "…"`.

Tear down a merged lane with `orca worktree rm --worktree path:<dir> --run-hooks --json` — **without `--run-hooks` the archive script does not run**, leaving its databases and servers behind (seen on booker: 8 DBs to drop by hand). Then delete the local branch.

Talk to a lane's agent with `orca terminal send --terminal <handle> --enter --wait-submit 10 --text "…"` (handle from `orca terminal list --worktree path:<dir> --json`, the row with `agentIdentity: claude`). A send fails with `agent_prompt_blocked` while the agent is mid-turn; retry later with the given `--retry-request` id.

## Gotchas

- Vite dev caches resolved deps per worktree (`node_modules/.vite`); after adding a dep to a running app, restart it.
- `*.localhost` resolves in Chrome without /etc/hosts; use `<tenant>.localhost:<port>` for host-based tenancy and `allowedHosts: [".localhost"]` in Vite.
- Postgres RLS does not apply to the table owner: migrate as owner, run the app as a separate login role that is a member of the policy role; the setup must create that login role + grant.
