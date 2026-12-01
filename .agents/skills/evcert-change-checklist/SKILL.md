---
name: evcert-change-checklist
description: Use for ANY change to Events Certificates (UI, editor, abilities, REST, templates, strings). The surfaces a change must reach, the checks, how to commit, push and mirror. Read before finishing a change.
---

# Events Certificates: what a change must reach

A change in one place is rarely finished. Before saying "done", walk this list and say which items do not apply.

## 1. The surfaces (the same thing, four ways in)
- **Interface** (screens, editor). 
- **Abilities API / REST / MCP** (`includes/abilities*.php`): everything a person can do an agent can do. A new or changed UI action needs the ability, or a `note` in the manifest saying why not. Registered abilities are read by agents: keep input schemas, descriptions and output rows in step with the UI (`template_row()`, `*_schema()`).
- **Command palette** (`src/editor/commands.ts`, `src/admin-commands/`, `includes/admin-commands.php`).
- **Parity manifest** `docs/parity.json` (action → ability → command). Edit it, run `node bin/parity.mjs` (writes `site/src/content/docs/reference/parity.md`); `tests/php/ParityTest.php` and `tests/js/parity.test.mjs` fail when a surface is missing.
- **Docs and site**: `site/src/content/docs/**` (`reference/abilities.md`, `guides/for-agents.md`, template downloads), `readme.txt` changelog, ADRs in `docs/decisions/` (a new decision = a new ADR; an old claim that is now false = fix it).
- **Screenshots / downloads**: a screen that changed needs its screenshot retaken before a release (`site/src/data/screenshots.ts`); a changed Export of a template needs `bin/gallery.php` + `node site/scripts/templates.mjs --check` (diff 0.00%, code identical).
- **Strings**: regenerate the `.pot` (`bin/make-pot.sh`; `composer check` fails when it is stale). Translations may be kept and worked on separately (locally, or in a translation repository): when new or changed msgids appear, update every `<locale>` translation (a locale in `en_US` format) with `msgmerge --no-fuzzy-matching`, translate the empty ones (multi-line msgids need a matcher that reads the continuation lines), and compile (`msgfmt`, then the runtime files WordPress reads: PHP and JSON translation files). Follow each locale's community glossary. Never leave a locale half-updated without saying so.

## 1b. The drawing library (camaleaun/draw) and the Draw plugin
- A change to the file format or the geometry goes in `camaleaun/draw` (TS and PHP twins, tests in both, a tag) and the plugin takes it with `composer update camaleaun/draw` and the third-party refresh (`bin/deps.php`).
- The Draw plugin (`plugins/draw` of that repository) stays installed and active on the local development site, so both packages are seen working: `bin/install-local.sh <plugins folder> "<wp command>"` then `node bin/smoke-local.mjs <site url>` in the draw repository (the editor registers the blocks and writes the file's names; the PHP package draws them). Run it after every draw change. It is not in the WordPress.org directory.

## 2. How to work
- Tests first (PHP in `tests/php`, JS in `tests/js`); watch them fail for the right reason.
- Checks: `composer check` (phpcs, phpstan, check-pot, PHPUnit) **and** `npx tsc --noEmit -p .` **and** `npm run test:js` (composer check does not run the JS tests). Read the real exit code, not the tail of the output.
- No JSON of a design anywhere: a design is block markup (HTML comments). 0.71 is the first version: **no backward compatibility, no migrations**.
- What concerns drawing (markup, units, geometry) goes in `camaleaun/draw` (TS and PHP twins); the certificate's business rules stay here.
- Never edit the owner's own templates; try things on a scratch template and delete it. A script that changes the dev database (a drag, a rename) must put it back.
- **The editor in a browser, by script** (after a change to the editor's screens or controls): deploy the build to the demo site (`bin/demo/deploy.sh ~/Studio/evcert-demo-standalone`) by hand in the browser (the by-hand script is a work in progress, kept outside the repo).
- Browser checks: drive a real browser against a local site (e.g. `playwright-core` with the installed Chrome), logging in as an administrator.

## 3. Commit and publish
- Commit messages: plain. Unrelated working-tree files stay out (`.wordpress-org/blueprints/*`, `site/package.json`, `site/scripts/blueprints.mjs`, `bin/demo/seed.php`).
- `git push origin trunk`, then mirror to the private `history` remote: a worktree of `history/trunk`, `git format-patch` from the origin commit whose subject is EXACTLY history's last subject (match the whole subject: a later revert repeats it inside its own), `git am`, verify `git diff origin/trunk HEAD` is empty, push, remove the worktree.
- The site is published only by dispatching `site.yml` with the full sha, when the owner says so.
