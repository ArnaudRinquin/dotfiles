#!/usr/bin/env bash
# Spawn an Orca lane worktree with a claude agent and MAKE SURE the prompt was submitted.
#
#   spawn-lane.sh <repo-path> <lane-name> <prompt-text-or-@file> [--model <id>] [--base origin/main]
#
# Orca's `--prompt` is not reliably submitted when combined with `--setup run` (agent
# ends up idle at `❯`, Ctx 0%). This script: prechecks the branch name, creates the
# worktree, waits for the claude terminal, reads the rendered screen, sends the prompt
# if the agent is idle, and verifies it started (Ctx > 0 or spinner). Exit 0 = working.
set -euo pipefail
ORCA=${ORCA:-/Applications/Orca.app/Contents/Resources/bin/orca}

repo=${1:?repo path}; lane=${2:?lane name}; prompt=${3:?prompt text or @file}; shift 3
model=claude-opus-5-5; base=origin/main
while [ $# -gt 0 ]; do case $1 in --model) model=$2; shift 2;; --base) base=$2; shift 2;; *) echo "unknown $1" >&2; exit 2;; esac; done
[ "${prompt:0:1}" = @ ] && prompt=$(cat "${prompt:1}")
repo=$(cd "$repo" && pwd); branch="lane-$lane"

# precheck: name free (Orca silently suffixes -2)
git -C "$repo" fetch -q origin
if git -C "$repo" branch --list "$branch" | grep -q . || git -C "$repo" ls-remote --exit-code --heads origin "refs/heads/$branch" >/dev/null 2>&1; then
  echo "branch $branch already exists" >&2; exit 2
fi

echo "creating worktree lane/$lane ($model, base $base)…"
out=$($ORCA worktree create --repo "path:$repo" --name "lane/$lane" --base-branch "$base" \
  --agent claude --model "$model" --setup run --json --prompt "$prompt")
printf '%s' "$out" | python3 -c 'import sys,json; r=json.load(sys.stdin); sys.exit(0 if r.get("ok",True) else 1)' || { echo "create failed: $out" >&2; exit 1; }
# resolve the worktree by branch (create's JSON shape varies across Orca versions)
wt=$($ORCA worktree list --repo "path:$repo" --json | python3 -c '
import sys,json; r=json.load(sys.stdin)["result"]; r=r.get("worktrees",r)
print(next((w["path"] for w in r if w.get("branch")=="refs/heads/'"$branch"'"), ""))')
[ -n "$wt" ] || { echo "no worktree on branch $branch; create said: $out" >&2; exit 1; }
echo "worktree: $wt"

term() { $ORCA terminal list --worktree "path:$wt" --json 2>/dev/null | python3 -c '
import sys,json
for t in json.load(sys.stdin)["result"]["terminals"]:
  if t.get("agentIdentity")=="claude": print(t["handle"]); break'; }
screen() { $ORCA terminal read --terminal "$1" --screen 2>/dev/null; }

# wait for setup + agent terminal (setup ≈ 1 min; cap 10 min)
for _ in $(seq 1 120); do h=$(term); [ -n "$h" ] && screen "$h" | grep -q "Ctx(u)" && break; sleep 5; done
[ -n "${h:-}" ] || { echo "no claude terminal for $wt after 10 min" >&2; exit 1; }
sleep 10 # give --prompt a chance to land

# status line contains non-ASCII spaces; don't match literal spaces
started() { screen "$1" | grep -qE 'Ctx\(u\)[^0-9]*Used:[^0-9]*([1-9]|0\.[1-9])'; }
if started "$h"; then echo "agent started from --prompt"; else
  echo "agent idle; sending prompt…"
  $ORCA terminal send --terminal "$h" --enter --wait-submit 15 --json --text "$prompt" >/dev/null
  for _ in $(seq 1 12); do started "$h" && break; sleep 5; done
  started "$h" || { echo "agent still idle after send — check: $ORCA terminal read --terminal $h --screen" >&2; exit 1; }
  echo "agent started after send"
fi
grep -E '^(API|DESK|DB_NAME)' "$wt/.ports" 2>/dev/null | tr '\n' ' '; echo
echo "terminal: $h"
