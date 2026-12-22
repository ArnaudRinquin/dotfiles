#!/bin/sh
# Prints the feature-demo project for the current repo, from its git remote (worktree folders are named by task,
# so the folder name says nothing). Each projects/<name>.md declares `remote: <regex>` in its frontmatter.
# A repo with no remote yet matches on its main checkout's path instead (`path: <regex>` in the frontmatter).
# Exit 1 with the remote when no project matches: there is no default kit yet.
dir="$(cd "$(dirname "$0")/.." && pwd)"
remote="$(git remote get-url origin 2>/dev/null)"
if [ -z "$remote" ]; then
  top="$(git rev-parse --path-format=absolute --git-common-dir 2>/dev/null | sed 's#/\.git$##')"
  [ -n "$top" ] || { echo "not a git repo" >&2; exit 1; }
  for f in "$dir"/projects/*.md; do
    re="$(sed -n 's/^path: *//p' "$f" 2>/dev/null | head -1)"
    [ -n "$re" ] && echo "$top" | grep -Eq "$re" && { basename "$f" .md; exit 0; }
  done
  echo "no git remote here, and no feature-demo project declares a path: matching $top" >&2
  exit 1
fi
for f in "$dir"/projects/*.md; do
  re="$(sed -n 's/^remote: *//p' "$f" 2>/dev/null | head -1)"
  [ -n "$re" ] && echo "$remote" | grep -Eq "$re" && { basename "$f" .md; exit 0; }
done
echo "no feature-demo project matches $remote (known: $(ls "$dir"/projects 2>/dev/null | sed 's/\.md$//' | tr '\n' ' '))" >&2
exit 1
