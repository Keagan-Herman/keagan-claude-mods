# dotclaude: my Claude Code setup

Versioned copies of the files that shape every session, so a new machine gets the same setup in one step and changes can be reviewed like code.

| File | Goes to | What it does |
| --- | --- | --- |
| `CLAUDE.md` | `~/.claude/CLAUDE.md` | Short global instructions, loaded into every session, with compact instructions so `/compact` keeps what matters. Kept well under the 200-line guideline because every line costs tokens in every session. |
| `rules/flutter.md`, `rules/typescript.md` | `~/.claude/rules/` | Language rules with a `paths:` filter: they load only when Claude reads or edits a matching file, not in every session. |
| `agents/quick-lookup.md` | `~/.claude/agents/` | A Haiku subagent for cheap lookups (where is X defined, what uses Y). It starts without CLAUDE.md and stops after 8 turns. |
| `settings.example.json` | merge into `~/.claude/settings.json` by hand | Subagents default to Sonnet, Bash and MCP output is capped lower, and common read-only and test commands are pre-allowed so they stop asking. |

## Install

In PowerShell, from this folder:

```powershell
.\sync.ps1 install
```

Existing files are kept as `.bak`. Then open `~/.claude/settings.json` and add the keys you want from `settings.example.json`. To save changes you made on this machine back into the repo, run `.\sync.ps1 save` and read the diff before committing: this repository is public.

## Plugins worth adding

Run these in Claude Code. Each one is optional; nothing here installs them for you.

```text
/plugin install typescript-lsp@claude-plugins-official
/plugin install dart-and-flutter@anthropic-plugin-directory
/plugin install supabase@claude-plugins-official
```

- `typescript-lsp` gives Claude go-to-definition and type errors without reading whole files. It needs the language server on your PATH: `npm install -g typescript-language-server typescript`.
- `dart-and-flutter` does the same for Dart and adds Flutter guidance. It needs the Flutter SDK on your PATH.
- `supabase` adds the Supabase MCP tools and skills. It signs in on its own, separate from the CLI that `db-pin` switches.
- Vercel's plugin installs with `npx plugins add vercel/vercel-plugin` and needs Bun.

Check the exact names in `/plugin` first: marketplaces rename plugins from time to time.
