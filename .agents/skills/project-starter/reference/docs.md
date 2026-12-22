# Docs skeleton

```
CLAUDE.md               1 screen: what, read-first order, commands, rules (nothing manual twice, where rules live, migrations, money, language, workflow)
CONTEXT.md              ubiquitous language: Term — one-sentence definition — Avoid: aliases; relationships; example dialogue; flagged ambiguities (grill-with-docs format)
README.md               run it + a 10-minute tour made only of CLI commands
docs/adr/NNNN-slug.md   status, 1–3 sentences (context, decision, why), optional consequences
docs/conventions.md     layout, golden slice walk-through, allowed library constructs (Effect do/don't), tenancy, migrations, events, money, frontend, dev identity (TEMP), worktrees & ports, tests, language
docs/roadmap.md         decisions table (grilled), waves, lanes table (owns / blind-start?), unresolved
docs/backlog.md         decisions pending · lanes · follow-ups · done (with commit hashes) — no tracker
docs/lanes/<name>.md    one brief per parallel worktree (template below)
docs/<topic>.md         research delegated to subagents (hosting-options, naming, cdc-review)
```

## Lane brief template

```
# Lane X — <name>
Full-stack, own worktree, PR to main. Read first: CLAUDE.md, CONTEXT.md, conventions, ADRs <list>, then the golden slice. Copy its shape.

## Scope        numbered, concrete; name tables, commands, events, pages
## API / MCP / UI
## Tests        domain happy + rule + RLS; one e2e
## Don'ts       other lanes' tables and code; shared files to leave alone; migration rules
## Done when    `<cli> test all` green, `gh pr create` "<title>", backlog + CONTEXT updated
```

Lanes own disjoint tables/modules and communicate only through the schema and domain events fixed in groundwork; cross-lane needs become events + a TODO naming the event, never a write into the other lane's tables.
