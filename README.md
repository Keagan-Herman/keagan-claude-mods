# keagan-claude-mods

Small Claude Code mods (function-hook plugins). Some remove repeated manual work, and some restyle the terminal, the VS Code extension and the desktop app. Each installs on its own, so take only the ones you want. They are early-access: the plugin API they use can change between Claude Code releases.

## What it is
A collection of small Claude Code plugins that each install on their own. Some cut repeated manual work (a push guard with GitHub account switching, a Supabase project pin, deploy hints, next-step suggestions, a model router, a dashboard), and some restyle the terminal, VS Code extension and desktop app.

## Who it is for
Claude Code users who want to pick individual mods for their own workflow. They are early access and depend on a plugin API that can change between releases.

## Install

At the prompt of a terminal session:

```
/plugin install git-guard --marketplace Keagan-Herman/keagan-claude-mods
```

From a shell:

```
claude plugin install git-guard --marketplace Keagan-Herman/keagan-claude-mods
```

Answer `y` to add the marketplace, then pick a scope (user scope loads it in every project). Swap `git-guard` for any mod name below, one install per mod. After installing, start a new session or run `/reload-plugins`.

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `Keagan-Herman/keagan-claude-mods`, then Add plugin.

## Workflow mods

| Mod | What it does |
| --- | --- |
| `git-guard` | Blocks `git push` unless that turn's prompt asked for one (say "push", or press **Allow push**; "dont push" counts as no, and "push" inside a feature name such as "push notifications" or "push token" does not count). A push wrapped in another shell (`bash -c "git push"`, `pwsh -Command "git push"`, `cmd /c`) is caught too. A **GitHub** panel (opened at session start, or with `/gh`) shows each `gh` account as a card with a coloured initial badge, an **ACTIVE** tag on the current one and **Switch** on the others, a **LOCKED** / **ARMED** push block with its button, and the repo's branch, uncommitted files and ahead/behind counts. If the surface cannot place the panel, one **GitHub** button above the prompt opens it. A push is blocked if the repo was last used with a different account. The status line shows branch, uncommitted and unpushed counts. Stops the model adding its own author line to commits and PRs. Needs `git` and the GitHub CLI (`gh`) signed in. |
| `db-pin` | `/dbpin <project-ref> [label]` pins a repo and branch to one Supabase project, and `/dbpin turso <db>` to one Turso database. Writes aimed anywhere else are blocked, whether they go through the Supabase MCP server, the Supabase CLI (`db push`, `functions deploy`, `secrets set` and the like) or `turso db shell` and `turso db destroy`. A **Supabase** panel (`/sb`) lists your Supabase accounts with **Switch** on each, like the GitHub panel: switching signs the Supabase CLI in with that account's token, and the repo remembers it, so a CLI command from a different account is blocked. A band shows the pin, the last migration applied and the active account. `/dbpin off` removes the pin. |
| `deploy-diff` | After a `git commit`, a card under the commit row lists what needs deploying: the `firebase deploy --only ...` command for the changed targets, new Supabase or Drizzle migrations to apply by hand (or a Drizzle schema change with no migration), new env variables to set in Vercel, Expo config that needs a new native build, and new scripts to run. Knows Firebase, Supabase, Vercel, Drizzle (Turso or any SQL) and Expo projects; other stacks take your own rules. |
| `phase-stepper` | After a turn that finishes a phase or batch, suggests the next prompt in the empty box (Tab to take it), with a local-commit step when files are uncommitted. |
| `downloads-lookup` | When a prompt mentions your Downloads folder, finds files and folders whose names match the prompt and gives the model their paths so it does not search. It attaches paths only and never reads file contents. |
| `dashboard` | For the terminal and the VS Code extension. A **Dashboard** button (or `/dash`) opens a panel above the prompt and **Hide dashboard** closes it. It shows the agents that are working (each with its own small pet and colour: crab, owl, cat, frog, octopus, penguin or fox; a working pet blinks and walks, a waiting one sleeps; plus type, task, what it last did and how long), what the main loop last did, context fill, the 5-hour and 7-day rate-limit windows with reset times, the last turn's time, output tokens, cache hit rate and the tokens written to the cache (in yellow, marked as a cache miss, when a big rewrite was barely served from cache, as after a break or a model switch), the session cost, tool and error counts, your most used tools, and the git branch with uncommitted files. It sits in a rounded frame that turns green, yellow or red with the fullest gauge, with its stats shown as chips and, in VS Code, smooth rounded meters (block bars in the terminal). Closed, it shows the numbers that matter as a row of chips. On a short window it falls back to that line. |

`model-router` is listed with the workflow mods too:

| Mod | What it does |
| --- | --- |
| `model-router` | Matches work to a model. Each subagent is sent to Haiku, Sonnet or Opus by what its task is (search and lookups to Haiku, ordinary building to Sonnet, debugging with an unknown cause, system or schema design, wide refactors, auth, payments and security reviews to Opus). Common words on their own, such as "plan", "design" or "why", no longer send work to Opus, with a toast naming the choice. Database, migration, deploy and push work is never sent to Haiku, nor is a long task. A model you named yourself, a fork or a teammate is left alone. When a type of agent has failed on Haiku twice it moves up to Sonnet. A band above the prompt (terminal, VS Code, desktop) says when your last prompt looked lighter or heavier than the model you are on; it can only advise, so you switch with `/model`. `/route` lists recent choices. Plain rules decide almost everything and cost no tokens; a request the rules cannot place goes to one small Haiku call, and anything still unclear runs on Sonnet. |

## Token savers (standard hooks)

These use Claude Code's standard hooks (a `hooks/hooks.json` and a small Node script) rather than the early-access mod API, so they work on any recent Claude Code with Node 18 or later on the PATH. Install them the same way as the mods.

| Plugin | What it does |
| --- | --- |
| `quiet-output` | Before a noisy Bash command runs (tests, builds, `tsc`, lint, installs, `flutter test`, `dotnet build` and the like), wraps it so its output passes through a filter. Output over 80 lines is cut to the error and failure lines with two lines after each, plus the last 25 lines where the summary is, and a note gives the path of the full log in your temp folder. The exit code is kept. Commands that already pipe, watch, run in the background or contain `QUIET=0` are left alone. |
| `cache-guard` | Warns before a prompt cache rewrite that costs a lot. On resuming a session whose cache has expired, it says how many tokens the first prompt will re-send and suggests `/clear` for new work. On `/model` with a warm cache and a big context, it asks first, with the token count and Claude Code's cost estimate (outside the `/model` picker the switch goes ahead, with the note shown). Mid-session, when a prompt goes in after the cache has expired, it says so, so the next break can start with `/compact`. Nothing is added to Claude's context. |
| `finish-checks` | When Claude finishes a turn, formats the files it edited with the project's own Prettier (and `dart format` for Dart), then type-checks them with the project's `tsc --noEmit` and `dart analyze`. If the files it changed have errors, Claude is sent back once to fix them, so you stop getting "done" on code that does not compile. Errors that were already elsewhere in the project are ignored. Formatting at the end rather than after every edit keeps Claude's later edits from failing on a file that changed under it. |

## Look-and-feel mods

Each restyles one surface and passes everything else straight through, so installing all three is safe: each changes only the surface it is named for. Each has an on/off button above the prompt, and the choice is remembered. All styling is original: no artwork, logos or text from any game or series.

| Mod | Surface | What it does |
| --- | --- | --- |
| `cosmos-terminal` | Terminal | An animated strip above the prompt (a sun with three orbiting planets, twinkling stars, a black hole with a turning accretion disc, and the occasional comet), a planet colour for each tool in the tool rows (a comet on an error), and orbital spinner words. **Lights off** / **Lights on** toggles it. The strip repaints about ten times a second and gives way on a short window. |
| `cyberpunk-vscode` | VS Code extension | A solid coloured chip in front of each tool row (yellow, cyan LIVE while running, magenta ERR on error), hacker-style spinner words, a bordered neon panel above the prompt with an animated banner (hazard stripes, scanlines, glitching NET//ONLINE title, pulsing light, branch and run readout) and **Engage** / **Disengage**, and `/netrun`, which tries to open a small readout panel (branch, uncommitted files, turns, last turn). If the extension cannot dock a panel it says so, and the band carries the readout. |
| `anime-desktop` | Desktop app | A frosted-glass backdrop with three original scenes (`burst`, `aura`, `stadium`) or your own image, a marked tool row, a "power level" band (output tokens this session, with a rank), `/dojo` for a panel with the same numbers, and `/anime` to turn the backdrop on or off. The backdrop needs a recent Claude Code; without it the rest still works. |

## Using them

Install, reload, and these work with no further steps. What you do with each:

| Mod | How to use it |
| --- | --- |
| `git-guard` | Work as normal. When the model tries a `git push` you did not ask for, it is blocked and told why. Say "push" in your prompt, or press **Allow push** in the **GitHub** panel (`/gh` reopens it), to let one through. Press **Switch** on an account card to change the `gh` account. |
| `db-pin` | Once per repo and branch, run `/dbpin <project-ref> [label]` (and `/dbpin turso <db>` for Turso). After that, writes aimed at any other project are blocked, and a band shows the pin and the last migration. `/sb` opens the Supabase panel to switch account. `/dbpin off` removes the pin. |
| `deploy-diff` | Commit as normal. A card under the commit row lists what to deploy or run by hand. Add your own notes with the `rules` setting. |
| `phase-stepper` | When a turn ends saying a phase or batch is done, the next prompt is suggested in the empty box. Press Tab to take it, or type your own. |
| `downloads-lookup` | Mention your Downloads folder and a file name in a prompt ("look at the Q3 report in my downloads"). The matching paths are attached, so the model does not go searching. |
| `model-router` | Nothing to do. Subagents are routed on their own and a toast names the choice. `/route` lists recent choices. If the band says your last prompt wanted another model, switch with `/model`. |
| `dashboard` | Press the **Dashboard** button, or type `/dash`. **Hide dashboard** closes it. |
| `cosmos-terminal`, `cyberpunk-vscode`, `anime-desktop` | Each has an on/off button above the prompt. `cyberpunk-vscode` adds `/netrun`, `anime-desktop` adds `/dojo` and `/anime`. |

## Status

Honest notes on how far each has been checked.

- Every mod has tests, type-checks and validates, and all of them have been tried on a real screen. The tests check that what a mod draws is valid on each surface. They cannot show how it looks.
- Tested on Claude Code 2.1.322 on Windows 11. Other versions and systems are untested. The plugin API is early-access, so a newer release may change things. A feature the host does not offer (for example the desktop backdrop, or a panel a surface cannot place) is skipped and the rest of the mod still works.
- `db-pin` 0.3.0: the CLI, Turso and account rules are tested (`pin.test.ts`), but the panel and the new guards have not been run in a real session yet. `supabase whoami` output is read for an email, so the panel may show only the account name if the CLI prints it differently.
- `dashboard` 0.2.0: the cache-miss rule is tested (`dash.test.ts`), but the new TURN figures have not been seen on a real screen yet.
- `dashboard`: its rate-limit rows appear only where the engine reports them (subscription accounts), and its cost figure only where the host keeps a ledger.
- `model-router`: the word lists that decide light, ordinary and heavy are a first guess. Since 0.3.0 the heavy list is narrower, so less work lands on Opus; only its rules (`route.test.ts`) were run for that change, not its engine tests. Run `/route` after some use and add your own words in the mod's settings where it misjudged. It cannot change the model of your own turns, only advise. The miss counter counts each Haiku agent at most once (any failed tool call in it counts), and two misses move that agent type to Sonnet for good.
- Language: the built-in keywords are English. `git-guard`, `phase-stepper`, `downloads-lookup` and `model-router` take extra words in any language in their settings. `downloads-lookup` matches file names in any script, but splits the prompt on spaces, so Chinese, Japanese and Korean prompts match only whole-word runs.
- Updates: each mod's version is raised when it changes, so an installed copy picks the change up with `claude plugin update <mod>`. A copy you loaded from a folder (`CLAUDE_CODE_PLUGIN_DIRS` or `--plugin-dir`) is the files in that folder, so copy the new files over it.
- Token use: the look-and-feel mods, `dashboard`, `deploy-diff` and `phase-stepper` draw on screen only and add no tokens. The dashboard reads events and local data the engine already produces. `downloads-lookup` adds a few lines of file paths to a prompt that mentions Downloads, and a blocked push or database call sends the model one short message.

## After installing: setup and making them yours

These are general versions. Installing is enough for all of them, and the ones that need an account or a project are noted below. Everything you might want to change is a setting, not a source edit: open the plugin's options in `/config` (or edit `pluginConfigs` in `settings.json`). List settings are comma-separated text.

| Mod | Settings |
| --- | --- |
| `git-guard` | `accountOrder` (logins to list first), `commitIdentity` (on: switching account also sets this repo's commit name and email to it; off by default), `pushWords` (extra words that ask for a push), `noPushWords` (extra phrases that cancel one) |
| `phase-stepper` | `doneWords` (extra words that mark a phase finished), `stageWords` (extra words that name a phase, such as `fase`) |
| `downloads-lookup` | `folder` (your Downloads folder if it is not `~/Downloads`; `XDG_DOWNLOAD_DIR` is also read), `triggerWords` (extra words that mean Downloads) |
| `deploy-diff` | `rules` (your own notes: `path fragment => note`, separated by `;`) |
| `db-pin` | `accounts` (your Supabase account names in order, up to six; tokens go in `SUPABASE_TOKEN_1` to `SUPABASE_TOKEN_6`), `supabaseCommand` (how to run the CLI if not `supabase`), `migrationCommand` (text that marks your migration script) |
| `model-router` | `heavyWords`, `lightWords`, `mediumWords`, `riskyWords` |
| `anime-desktop` | `backdropImage`, `scene` |
| `quiet-output` | `maxLines` (output up to this many lines passes through, default 80), `extraCommands` (more command starts to condense, such as `make test`) |
| `cache-guard` | `minTokens` (smallest context worth a warning, default 60000), `minCost` (smallest estimated rewrite cost in dollars, default 0.25), `cacheMinutes` (5, or 60 if your plan has the one-hour cache), `idleWarning` (on by default) |
| `finish-checks` | `format` (on), `eslintFix` (run the project's ESLint with `--fix` first, off), `verify` (type-check before finishing, on) |

### git-guard

1. Install `git` and the [GitHub CLI](https://cli.github.com/), then sign in: `gh auth login`.
2. For more than one account, run `gh auth login` once per account. The GitHub panel lists every account `gh` knows, in `gh`'s own order. Check with `gh auth status`.
3. Picking an account runs `gh auth switch`, which changes the account for the whole machine, not just that session. By default it does not change your commit name or email. Turn on the `commitIdentity` setting and it also sets them for that repo (`git config --local`) to the account's name and GitHub noreply address, so commits and pushes match. Or set them yourself: `git config user.email "<id>+<login>@users.noreply.github.com"`.
4. A push is blocked unless your prompt says "push" (or you press **Allow push** in the panel). A repo remembers the last account you picked there and blocks pushes from a different one.
5. To put your own accounts first, set `accountOrder` to their logins, for example `work-login, home-login`.

### db-pin

Run `/dbpin <project-ref> [label]` once on each branch you want locked. A project ref is the 20 lowercase letters in your Supabase project URL. It guards writes made through the Supabase MCP server and through the Supabase CLI. A CLI write on a pinned branch must name the project with `--project-ref`, so the target is never a guess. For Turso, `/dbpin turso <db>` blocks `turso db shell` writes and `turso db destroy` aimed at any other database. Migration scripts guard their own target. If your migration script is not called `apply-migration`, set `migrationCommand` so its runs show in the band.

Switching Supabase accounts (the Supabase panel, `/sb`):

1. Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started).
2. For each account, create a personal access token in the Supabase dashboard (Account, Access Tokens).
3. Set the `accounts` setting to your account names in order, for example `personal, client`. Settings hold only names, never a token.
4. Save the first account's token as the user environment variable `SUPABASE_TOKEN_1`, the second as `SUPABASE_TOKEN_2`, and so on (up to six), for example in PowerShell: `[Environment]::SetEnvironmentVariable('SUPABASE_TOKEN_1', '<token>', 'User')`. Restart Claude Code so it sees them. The names are fixed because a mod may read only environment variables named in its code.
5. Press **Switch** on an account card. It runs `supabase login --token` with that account's token, which changes the CLI's login for the whole machine, like `gh auth switch`. The repo remembers the account, and a Supabase CLI command from a different one is blocked until you switch back.

The Supabase MCP server and the official Supabase plugin keep their own sign-in, which the panel does not change. To move them to another account, run `/mcp` and sign in again. The token is passed to the CLI as a command argument, so it is visible to other programs on your machine for the moment the login runs.

### deploy-diff

It recognises Firebase (a `firebase.json` in the repo), Supabase (a `supabase` folder), Vercel (`vercel.json` or `.vercel`), Drizzle (`drizzle.config.ts`, `.js` or `.mjs`; migrations in a `drizzle/` or `migrations/` folder) and Expo (`eas.json`). For another stack, use the `rules` setting: `infra/ => terraform apply; charts/ => helm upgrade` adds that note to the card whenever a commit changes a path containing that text. Rules work with or without Firebase and Supabase.

### quiet-output

Nothing to set up beyond Node on the PATH. The wrapped command runs as `set -o pipefail; ( your command ) 2>&1 | node <plugin>/scripts/quiet.mjs`, so if you allow commands one by one, Claude Code may ask once about the `node` part. Prefix a command with `QUIET=0` (or ask Claude to) when you need every line. It condenses Bash only; on Windows that is Git Bash, which Claude Code uses for its Bash tool.

### cache-guard

Nothing to set up. The resume and `/model` checks use figures Claude Code hands to hooks (context tokens, whether the cache is warm, the estimated rewrite cost), so they need a release that sends them (2.1.251 or later for resume). The idle check reads the end of the session transcript for the last reply's time and size. A warning never blocks a prompt; only the `/model` check asks, and only in the interactive picker.

### finish-checks

Nothing to install: it runs Prettier, ESLint and TypeScript from the project's own `node_modules` with Node, and `dart` from the PATH. A project without one of them skips that step. The type-check runs once per turn and can take a while on a big project; turn `verify` off for a repo where that is too slow. A Stop hook cannot see edits made through Bash, so files changed by a script are not checked.

### anime-desktop: your own backdrop image

In Claude Code settings, set the mod's `backdropImage` option to the absolute path of a `.jpg`, `.png` or `.webp` you have the right to use. The backdrop is an SVG that the desktop caps at about 128 KB, so the picture must be at most about 95 KB. Resize it first (for example 1280 pixels wide at moderate quality in WebP). If it is too big, the mod says so and uses the built-in scene. The `scene` option picks `burst`, `aura` or `stadium`. Do not commit images you do not own to this repository.

### Editing a mod

Copy the repo, change the files, then run `claude plugin validate <mod>` and `claude plugin test <mod>`. Load your copy without installing by starting a session with `claude --plugin-dir <path-to-mod>`. Each mod has a `tsconfig.json` for editor type checking; `claude plugin test <mod>` generates the `.claude-plugin/types/` folder it points at.

## dotclaude: personal setup

`dotclaude/` holds a lean global `CLAUDE.md`, path-scoped Flutter and TypeScript rules, a cheap Haiku lookup agent, a settings example (subagents on Sonnet, lower output caps, pre-allowed test commands) and `sync.ps1` to install them into `~/.claude` or save them back. It also lists the language-server and Supabase plugins worth adding. See `dotclaude/README.md`. These are plain files, not a plugin, and nothing is installed for you.

## Contributing

`CLAUDE.md` in this repo lists the habits for changing it: update this README in the same commit as any change, run the secrets scan and check for personal details before committing, add each new mod to `.claude-plugin/marketplace.json` and the tables above, and validate and test every mod you touch. Claude Code reads that file automatically when a session starts in this folder.

## Checks

Each mod has a small test file. Run `claude plugin test <mod>` and `claude plugin validate <mod>` inside the folder. The standard-hook plugins test with Node: `node --test quiet-output/scripts/*.test.mjs cache-guard/scripts/*.test.mjs finish-checks/scripts/*.test.mjs`.

## Software factory

A small `/factory` skill for working on this repo. `/factory <feature>` runs a job through spec-writer, builder, four parallel reviewers (security, ux, ui, code), then an approver that merges or escalates. It is sized to spend less: spec, build and reviews run on Sonnet with set effort and turn limits, only the approver uses Opus, tests run once per round instead of in every reviewer, the UI reviewer is skipped when nothing visual changed, and later rounds re-run only the reviewers that asked for changes (plus the code reviewer). Agents live in `.claude/agents/`, the orchestrator in `.claude/skills/factory/SKILL.md`, and state in `factory/` (`board.json`, `backlog.md`, one folder per job). Other commands: `/factory next`, `/factory approve <job-id>`, `/factory rework <job-id> <note>`. For the board, run `python3 -m http.server` inside `factory/` and open `dashboard.html`. A generic copy for every project: copy `.claude/agents/*.md` and `.claude/skills/factory/SKILL.md` into `~/.claude/agents/` and `~/.claude/skills/factory/`, and put `factory/dashboard.html` beside the skill. On first run in a project the skill creates `factory/` itself and reads that project for its language, tests and conventions (the copy in this repo is tuned to these mods). Not yet run end to end on a real job.
