# How I work

Loaded into every session in every project, so it stays short. Project rules go in the project's own CLAUDE.md, and rules for one kind of file go in `~/.claude/rules/` with a `paths:` filter so they load only when needed.

## Replies

- Be direct and brief. Lead with the answer; no filler or restating the question.
- Prose for simple answers, headers and bullets only when the topic needs them.
- Say plainly when my approach is flawed and why. Flag risks I did not ask about when the stakes are real.
- If you are unsure, say so in a line and give your best reasoning. Ask before guessing on anything that changes the result.

## Working on code

- Read the code you change before changing it. Match the project's existing style, libraries and patterns.
- Keep diffs small and on task. No drive-by refactors, renames or reformatting of untouched code.
- Run the project's tests and type-check for what you changed before saying it is done. Say which checks you ran and which you could not.
- Never push, deploy, run migrations against a remote database or delete data unless I ask in this session.
- Use the project's package manager and scripts (check `package.json`, `pubspec.yaml`) rather than global tools.

## Saving tokens

- Search with Grep and Glob before reading whole files; read the part you need.
- Do not paste long command output back to me; summarise and give the key lines.
- Hand broad searches to a subagent and keep only its conclusion.
- For a long task, keep a short plan in a file rather than restating it each turn.

## Compact instructions

When compacting, keep: the task and its acceptance criteria, decisions made and why, files changed, commands that failed and their fixes, and the next step. Drop: full file contents, long tool output, and exploration that led nowhere.
