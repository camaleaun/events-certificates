# 64. Agents and the command palette do what the screens do

Status: accepted (2026-11-29)

## Context
An audit of 2026-11-29 found that the 16 abilities cover about 30% of what a person does: the flow events → participants → certificates, but nothing of the templates (the design work), 10 of 17 settings, and no way for an agent to see the result of a design. The command palette has 22 commands in the editor and a few in the generators; the other screens have none, and some labels went stale (Layers, Preview in dark mode, no language commands). The REST API could trash the default template, which the Templates screen refuses.

## Decision
- **What a screen refuses, the API refuses too** (the default template stays). Guards are in the model functions or a REST pre-dispatch filter, never only in the screen.
- **Abilities are thin adapters** over the same functions the screens call (`Designs\*`, `Settings\*`, `Render\*`), in the `events-certificates/` namespace, exposed to MCP through the official WordPress MCP Adapter (`meta.mcp.public`). Each has a description that names the next ability to call, an output schema, the three annotations, `can_manage()`, and `evcert_missing_*` / `evcert_invalid_*` errors. A destructive one asks for `confirm` and never touches the default template.
- **A design is read and written whole as block markup** (the form it is kept in and Export writes), always through `Design_Clean\clean()` (draw's `Clean`), the cleaner of the editor; the notes of what it removed are returned, never dropped. No other form exists in the abilities: there is no JSON of a design. `get-design-schema` says how the markup is written; `validate-design` and `dry_run` say what a write would do; `render-template` shows the result (HTML, PDF, PNG when the host can). Element operations (`patch-template`) are by id, all-or-nothing, and share fixtures with the editor's TypeScript so both stay equal.
- **The palette follows the screens**: names `evcert/<screen>-<action>`, labels equal to the UI's (the View menu's, the List, the Block tab), lists with `useCommands` (never `useCommand` in a loop), searches with `useCommandLoader`; every screen of ours has its own, and a global script gives the ones that work from any admin page.
- **A manifest keeps the matrix honest** (`docs/parity.json`): each user-visible action says its ability and its command, or why it has none; a PHP test checks the abilities exist, a JS test the commands, and a generated page of the site (`reference/parity.md`) is checked like the screenshots.

## Done
The manifest is `docs/parity.json` (95 actions). `tests/php/ParityTest.php` checks that the abilities it names exist and that every ability is in it; `tests/js/parity.test.mjs` checks the palette commands both ways (a command not in the manifest fails), that every element of the inserter has its Add, and that the page `reference/parity.md` is what `node bin/parity.mjs` writes from it.

## Consequences
New features arrive with their ability and their command, or with the reason they have none. The first steps are the guard of the default template and the docs; the big ones are reading, validating, writing and seeing a design through abilities.

## Open questions, with the answer taken
- The design schema as an MCP resource: **no** (`get-design-schema` is an ability).
- The operations of `patch-template` live in `camaleaun/draw`: **yes** (done, draw 0.32).
- Copy, Cut and Paste in the palette: **yes** (the editor's own).
- Global commands (Go to…): **only on this plugin's screens**.
- Delete and Trash: **keep both**; deleting asks for `confirm`.
- The palette's labels follow the post editor's (Open List View, Show or hide the Settings panel, Preview in a new tab, Duplicate, Delete) where the post editor has the command.
