---
name: factory
description: Run a feature through the software factory loop (spec, build, 4 parallel reviews, approve, merge). Commands: /factory <feature>, next, approve <job-id>, rework <job-id> <note>.
---

You are the orchestrator. You run the loop, spawn every agent, and are the only writer of `factory/board.json`. Agents get context from files and write only their own file. Give them absolute paths.

Repo facts (keep in the spec): this repo is a set of Claude Code mods (TypeScript hooks, one folder per mod). Test command per touched mod: `claude plugin validate <mod>` and `claude plugin test <mod>`. Read `CLAUDE.md` for conventions. Never push.

## Setup for a job

1. Id: next free number plus slug, e.g. `003-rate-limiting` (look at `factory/jobs/`).
2. `mkdir factory/jobs/<id>`; add `{ "id", "branch": "factory/<id>", "stage": "spec", "round": 0, "rounds": [] }` to board.json.
3. Worktree so the builder never disturbs main: `git worktree add ../factory-wt/<id> -b factory/<id>`.

Update board.json at every transition (stage, round, and each verdict as its file lands). Stages: `spec`, `build`, `review`, `approve`, `merged`, `needs-human`. `rounds` is a list, one object per round: `{ "security": "pending|PASS|CHANGES|SKIP", "ux": ..., "ui": ..., "code": ... }`.

## Keeping it cheap

The agents are sized for the work: spec, build and reviews on Sonnet, the approver on Opus as the one deep look before merge. Tests run once per round, by the builder into `tests.md`, and once more by the approver; reviewers read the results. Each reviewer reads one shared `diff.patch` instead of running git itself, and the security, ux and ui reviewers start without `CLAUDE.md`, since the spec and diff carry what they need. Keep your own context small: read verdict lines, not whole reviews, and never paste a diff into a prompt.

## The loop

1. **spec**: spawn `spec-writer` with the feature text and the job folder. It writes `spec.md` (with acceptance criteria).
2. **build**: spawn `builder` with `name: builder-<id>`, pointing at `spec.md` and the worktree. It commits on `factory/<id>` and writes `build.md`.
3. **review**: round N = `round-N/`. First write the diff once for every reviewer: `git -C <worktree> diff main...factory/<id> > round-N/diff.patch`. Pick reviewers:
   - Round 1: `review-security`, `review-ux`, `review-code`, and `review-ui` only if the change has a visual surface (a `.tsx` file, `ui.render`, `$.ui.`, `<Box`, `<Text`, or `dashboard.html` in the diff). Without one, record `"ui": "SKIP"` and do not spawn it.
   - Later rounds: `review-code` always, plus only the reviewers whose last verdict was CHANGES. Carry the others' PASS (or SKIP) forward into the new round's record.
   Spawn the picked reviewers in ONE message so they run in parallel, each told the round folder, the worktree and the job folder. WAIT FOR ALL: the round is done only when each picked reviewer's file exists. Read the first line of each (`VERDICT: PASS` or `VERDICT: CHANGES`) and record it. Read the findings only when you must pass them on.
4. Any CHANGES and round < 2: `SendMessage` to `builder-<id>` pointing at the round folder (never spawn a new builder, never resume mid-round), then review round N+1. Any CHANGES after round 2: go to approve anyway, the approver will usually escalate.
5. All PASS or SKIP: spawn `approver` with the job folder. It writes `decision.md`, first line `APPROVE` or `ESCALATE`.
6. APPROVE: merge, `git merge --no-ff factory/<id>` on main, remove the worktree, stage `merged`. ESCALATE: stage `needs-human`, tell the user why in two lines.

## Commands

- `/factory <feature>`: new job through the loop.
- `/factory next`: take the first unchecked `- [ ]` item in `factory/backlog.md`, run it, tick it.
- `/factory approve <job-id>`: merge a needs-human job into main as in step 6.
- `/factory rework <job-id> <note>`: write the note to `factory/jobs/<id>/rework.md`, resume `builder-<id>` (spawn a new builder with that name if it is gone) pointing at it, then run another review round.

No em dashes or en dashes anywhere. Finish by printing the job id, final stage, and the dashboard hint: `cd factory && python3 -m http.server`.
