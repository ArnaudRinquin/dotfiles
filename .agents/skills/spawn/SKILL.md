---
name: spawn
description: Start a parallel Orca worktree for a new task while the current session keeps running. Turns a description into a branch slug and a worktree whose agent starts on `/go <description>`. Use when the user says "/spawn <description>", "/spawn this" (something discussed earlier in the conversation), "spawn one for X", or spots a side-task to work on in parallel. `/wtc` is an alias.
---

# /spawn

**Goal:** a new Orca worktree, nested under the current one, whose agent has actually started on `/go <description>`. The current session keeps running.

`/spawn` alone means `/spawn this`: take the task from the preceding conversation. Invoking the skill is the go-ahead, so don't confirm. Ask only when the task is unclear or the branch already exists.

## Steps

1. **Description.** The new agent knows nothing of this conversation, so the description must stand on its own: symptom, where it was seen, what is wanted. If the user's wording already does, use it as is.
2. **Branch slug.** Lowercase, hyphens, alphanumerics only, about 40 characters: "fix the broken modal" → `fix-the-broken-modal`.
3. **Collision check.** On an existing branch Orca doesn't fail, it silently creates `<branch>-2`. Check local and remote first; if either matches, stop and ask: open the existing worktree, or pick another name.

   ```sh
   git -C ~/projects/teetsh/monorepo branch --list '<branch>'
   git -C ~/projects/teetsh/monorepo ls-remote --heads origin '<branch>'
   ```

4. **Create.** `ORCA` is `/Applications/Orca.app/Contents/Resources/bin/orca` (the `/usr/local/bin/orca` symlink may fail to resolve Orca.app).

   ```sh
   git -C ~/projects/teetsh/monorepo fetch --quiet origin main
   ORCA worktree create --repo path:$HOME/projects/teetsh/monorepo --name '<branch>' \
     --parent-worktree path:"$(git rev-parse --show-toplevel)" --base-branch origin/main \
     --agent claude --prompt '/go <description>' --setup run --json
   ```

   In single quotes, write an apostrophe in the description as `'\''`.

5. **Make sure the prompt arrived** (next section).
6. **Report** the branch, the worktree path and the agent terminal handle.

## Undelivered prompt

Read `.ok`, `.result.worktree.path`, `.result.launch.outcome.handle` (the agent terminal) and `.result.launch.prompt.outcome` from the JSON.

Orca can drop `--prompt` (`"not-delivered"`), notably when the agent waits for setup: it then starts on an empty input. In that case, poll `ORCA terminal read --terminal <handle> --json` until the tail shows the `❯` input line (`terminal wait --for tui-idle` is unreliable), then send it:

```sh
ORCA terminal send --terminal <handle> --text '/go <description>' --enter --wait-submit 15 --json
```

It worked when `.result.send.prompt.stages` contains `turn_started`. Never report the spawn as done before that.

## Facts about Orca

- **Stale main:** the local `main` silently starts worktrees N commits behind, hence the fetch and `--base-branch origin/main`.
- **Parent:** `--parent-worktree` nests the new worktree under this one; never pass `--no-parent`. If the current checkout isn't managed by Orca (the main checkout, a `.claude/worktrees/` one), drop the flag and let Orca infer the parent.
- **Setup:** `--setup run` runs the repository's Orca setup. Whether the agent waits for it is `setupAgentStartupPolicy` in the new worktree's own `orca.yaml`. With `wait-for-setup`, a failed setup means the agent never starts ("Setup failed; skipping agent startup"): check the setup pane.
- **Branch prefix:** Orca adds the git username unless Settings → branch prefix is `None`. Check that the created branch is exactly `<branch>`.
- **Background:** without `--activate` the worktree stays in the background; the user switches to it.
- **Agent arguments** come from Orca's Settings → Agents; there are none per spawn.
- Orca must be running. If the create fails because it isn't, run `ORCA open --json` and retry once.
