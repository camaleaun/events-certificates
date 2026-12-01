# 63. One View menu: language, Dark mode and Preview

Status: accepted (2026-11-28)

## Context
The header had two icon buttons (Preview in a new tab, Dark mode) and the Colors panel had a second Dark toggle. The texts by language had no place since their sidebar panel left. The post editor has one **View** menu (WP 7.0, `editor-preview-dropdown`) for what you look at, with Preview in a new tab last.

## Decision
- **One View button**, made as the post editor's (`DropdownMenu`, `MenuGroup`, `MenuItemsChoice`; the rule between groups is the groups'). Its icon is a **globe** (`@wordpress/icons`) when there is more than one language, the View icon when not; its accessible name is always "View".
- **Menu groups, only those that exist** (`src/editor/view-menu.ts`): screens (Desktop/Tablet/Mobile and orientation, behind `EVCERT_DEVELOPMENT_SCREEN_VIEWS`, first, as in the post editor), **Language**, **Dark mode**, **Preview in new tab** (disabled while the editor loads or a preview is opening).
- **Dark mode** is offered only when Settings says "Light and dark" (`dark_enabled()`), and only here: the toggle left the Colors panel.
- **Only a Preview left** (one language, no Dark): no menu, the plain external-link icon button that opens the preview directly, disabled until the preview is ready (`WHEN_ONLY_PREVIEW`; `'hide'` hides it, `'menu'` shows the one-item menu).
- Each language has a line under it: "Switch to this language" (the site's: "Switch to site language"); Dark mode has "Switch to dark colors" ("…light colors" when it is on).
- **Languages** are `Verify\locales()`: the site's language (`siteLocale`, the default) and the ones added in Settings (installed; English can be added too). With none added there is only the site's language, so no Language group and the View icon; removing the added ones goes back to it (before 2026-11-29 "none added" meant every installed language and `en_US` was always there).
- **Editing in a language** (`editedLanguagePatch`): the site language is the text itself (`runs`; a leftover variant of it, from the old panel, is folded on the first edit); another language is `variants[locale]`, which goes when the words are blank or the default's. A text with no default words takes what is typed as its default. Layout, font and colors are shared. The language is editor state (not saved, not in the undo history): it opens at the site language, and changing it first ends the editing in progress.
- The canvas shows `runsIn(el, language)`, dates in that language; **Preview** opens in it (`locale` of `/evcert/v1/preview`, `evcert_lang`).

## Consequences
A translation equal to the default cannot be kept apart from it (it follows the default); a text cannot be blank in one language only. Sample values (the role, the name) stay in the admin's language. The print page and the Quick generator already read `variants[determine_locale()]`.

Note (0.71): the command palette (⌘K) lists the actions of the editor (40 and more: add an element, align, order, export, the view and the languages) and, on the plugin's screens outside the editor, where to go, a new template, the Settings tabs and the search of the templates. Every action of a screen has its command or says why it has none: docs/parity.json (ADR 0064).
