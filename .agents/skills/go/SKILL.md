---
name: go
description: End-to-end feature execution, from request to clean PR, with Arnaud's gates on the plan and the result. Use when the user says "/go <description>", or wants a feature or fix taken from request to PR. Also reached by /slack-ta and /spawn.
category: automation
---

# /go

**Goal:** the user's problem is solved in the running product, and a PR proves it. You choose the route: how to investigate, what to delegate, in which order to build and test.

## Input

- `/go <description>`; no argument means the user's previous request.
- In an Orca terminal, title the tab after the task (20 characters at most): `"${ORCA_CLI_COMMAND:-orca}" terminal rename --terminal "$ORCA_TERMINAL_HANDLE" --title "golden evals"`.

## Arnaud's gates

These are his decisions, so only his answer closes them. How to reach him depends on how you were started:

- **In his terminal:** ask here.
- **As an Orca worker** (the usual case; your prompt names a coordinator): nobody sees this chat. Send each gate with the `orca orchestration ask` command from your prompt, and wait for Arnaud's answer. The coordinator's own opinion doesn't close a gate. Put everything he needs in the message, because he can't scroll up.
- **Unattended** (`/slack-ta`, or he said to decide alone): make the gate decisions yourself and list them in the final report. Never auto-merge in this mode.

1. **Open questions.** Settle what the code can answer yourself. Ask him the rest (UX, data model, compatibility, scope), each with your recommendation.
2. **Plan approval**, before the first edit.
3. **Trying it himself**, before the PR opens. Tell him where it runs and give him 3 to 5 scenarios, ranked by what your own checks could not reach: data the seed lacks, real-user scale, mutations no test covers, anything visual. Each one says what to do and what counts as a failure.

## The plan he approves

He reads it cold, often hours after asking for it. Open with a recap in plain words, without file paths or internal names:

- **Problem:** what he asked for, then what the teacher saw.
- **Goal:** what "fixed" looks like, in one sentence.
- **Found:** what you confirmed and what you refuted, with evidence. State the original hypothesis before refuting it.

Then:

- **Acceptance criteria:** 3 to 7, each observable from outside the code, with how it will be checked. Include at least one that should fail or be refused.
- **Approach**, the main alternative you rejected, and what is out of scope.
- **Risk** (LOW, MEDIUM or HIGH, as `/get-to-clean-pr` defines them) and whether it may auto-merge.
- **Budget**, if this needs more than the default below.

Save the approved plan and criteria to a file outside the repository, and reread it after a context compaction.

If you learn something that changes the criteria, the scope or the risk, come back to him. Any other change of approach is yours to make.

## Done means

- Every acceptance criterion has evidence from the running product: command and output, response body, or screenshot. "Looks good" is not evidence.
- A bug fix has a test that fails without it. New behaviour is tested, and user flows have e2e coverage.
- Changed screens were seen at 375, 768 and 1440 px, with empty, long and error content.
- A fresh agent tried to prove the criteria are not met, and no Critical or Important finding is left open. Give it the recap, the criteria, the diff and access to the running product, but not your reasoning. It must use the product, not only read the code. Use the repository's review skills for the stacks touched.
- The diff holds nothing outside the plan. Other findings are listed, not fixed.

## Budget

- Choose what to delegate: independent parts, long investigations, unbiased checks. 3 sub-agents is a normal ceiling.
- You may build and throw away up to 2 alternative approaches. Say what each one taught you.
- Two rounds of review and fixes. After that, bring him what is left with your recommendation.

## Finish

Run `/get-to-clean-pr` with the approved plan. It reuses the review above and does not repeat it. For a visible UI change, capture the "before" screens before your first edit (`/pr-screenshots` says where).
