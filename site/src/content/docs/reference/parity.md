---
title: "What an agent and the palette can do"
description: "Every action of the interface, with the ability and the command palette entry that do it."
---

This table is made from `docs/parity.json` in the plugin: each thing a person does on a screen, the **ability** an AI agent uses for it (see [Abilities](../abilities/)) and the **command** of the palette (Cmd/Ctrl + K) that goes to it. An action with no ability says why.

## Templates

| Action | Ability | Palette | Note |
|---|---|---|---|
| See the list of templates | `events-certificates/get-templates` | `evcert/admin-go-templates` |  |
| Make a new template (Basic, blank or a copy) | `events-certificates/create-template` | `evcert/admin-new-template` |  |
| Duplicate a template | `events-certificates/create-template` |  | start: copy, copy_of: the ID |
| Rename a template | `events-certificates/update-template` |  |  |
| Say which roles a template applies to | `events-certificates/update-template` |  |  |
| Make a template the default one | `events-certificates/set-template-use` |  | use: everyone |
| Make a template the Quick generator's | `events-certificates/set-template-use` |  | use: quick-generator |
| Move a template in the list (drag, or up/down) | `events-certificates/move-template` |  | after: the template it goes after (what a drag says) |
| Move a template to the Trash | `events-certificates/trash-template` |  | The default one stays |
| Restore a template from the Trash | `events-certificates/restore-template` |  |  |
| Delete a template for good | `events-certificates/delete-template` |  | Asks for confirm |
| Empty the Trash of templates |  |  | Delete each one with delete-template |
| Restore the starter templates | `events-certificates/restore-starter-templates` |  |  |
| Open a template by its name | `events-certificates/get-template` |  | Palette: Open template: <name> (a search, not a fixed command) |
| Quick Edit a template (name, slug, roles) | `events-certificates/update-template` |  | title, slug, roles |

## Editor

| Action | Ability | Palette | Note |
|---|---|---|---|
| Save the template | `events-certificates/update-template` | `evcert/editor-save` |  |
| Change one element of a template (a part, by its id) | `events-certificates/patch-template` |  | An agent's way to change a part without sending the design whole; a person edits the element in the editor |
| Undo and redo |  | `evcert/editor-undo` | The editing session's history: an agent writes the whole design |
| Redo |  | `evcert/editor-redo` | The editing session's history |
| Add a block | `events-certificates/update-template` | `evcert/editor-add` | The elements of a design are written whole; see get-design-schema |
| Add: Text | `events-certificates/update-template` | `evcert/editor-add-text` |  |
| Add: Line | `events-certificates/update-template` | `evcert/editor-add-line` |  |
| Add: Rectangle | `events-certificates/update-template` | `evcert/editor-add-rect` |  |
| Add: Ellipse | `events-certificates/update-template` | `evcert/editor-add-ellipse` |  |
| Add: Group | `events-certificates/update-template` | `evcert/editor-add-group` |  |
| Add: Image | `events-certificates/update-template` | `evcert/editor-add-image` |  |
| Add: SVG | `events-certificates/update-template` | `evcert/editor-add-svg` |  |
| Add: Logo | `events-certificates/update-template` | `evcert/editor-add-logo` |  |
| Add: Date of emission | `events-certificates/update-template` | `evcert/editor-add-date-of-emission` |  |
| Add: Signature | `events-certificates/update-template` | `evcert/editor-add-signature` |  |
| Add: Verification | `events-certificates/update-template` | `evcert/editor-add-verification` |  |
| Write or change a text, its fields and its marks | `events-certificates/update-template` |  | runs and fields in the design |
| Write a text in another language | `events-certificates/update-template` | `evcert/editor-language-*` | variants[locale]; one palette command per language |
| Group and ungroup elements | `events-certificates/update-template` | `evcert/editor-group` | group, row, stack or grid (arrange) |
| Ungroup | `events-certificates/update-template` | `evcert/editor-ungroup` |  |
| Lock, unlock | `events-certificates/update-template` | `evcert/editor-lock` |  |
| Rename a block | `events-certificates/update-template` | `evcert/editor-rename` |  |
| Rename the template | `events-certificates/update-template` | `evcert/editor-rename-template` |  |
| Add a block before or after another | `events-certificates/update-template` | `evcert/editor-add-before`, `evcert/editor-add-after` |  |
| Hide, show | `events-certificates/update-template` | `evcert/editor-hide` |  |
| Align elements | `events-certificates/update-template` | `evcert/editor-align-left`, `evcert/editor-align-center`, `evcert/editor-align-right`, `evcert/editor-align-top`, `evcert/editor-align-middle`, `evcert/editor-align-bottom` | Six alignments |
| Bring to front, send to back | `events-certificates/update-template` | `evcert/editor-front`, `evcert/editor-forward`, `evcert/editor-backward`, `evcert/editor-back` | The order of the list is the order of the design |
| Duplicate the selection | `events-certificates/update-template` | `evcert/editor-duplicate` |  |
| Delete the selection | `events-certificates/update-template` | `evcert/editor-delete` |  |
| Select all |  | `evcert/editor-select-all` | Selection is the editing session's |
| Position (inline start, block start, align, constraints) and dimensions (width, height, text height, content position of a text with a height, rotation, opacity) | `events-certificates/update-template` | `evcert/editor-tab-block` | inline and block (start, width, height, mode, modeStart, modeEnd) and reference in the file; no height is Auto; a text with a height has style.typography.align { text, vertical } (center, bottom) for its content position |
| Typography: font, size, line height, letter spacing, case | `events-certificates/update-template` | `evcert/editor-tab-block` |  |
| Color, border, radius, stroke | `events-certificates/update-template` | `evcert/editor-tab-block` |  |
| Page: size, margin, background | `events-certificates/update-template` | `evcert/editor-tab-design` |  |
| Colors and theme (light and dark values) | `events-certificates/update-template` | `evcert/editor-tab-design` |  |
| Preview data of the design | `events-certificates/update-template` | `evcert/editor-tab-design` | sample |
| Which roles the template applies to | `events-certificates/update-template` | `evcert/editor-tab-design` | roles |
| See the template as a certificate | `events-certificates/render-template` | `evcert/editor-preview` | html, pdf or png; locale, light or dark, front or back |
| Dark mode | `events-certificates/render-template` | `evcert/editor-dark` | mode: dark, when Settings offers it |
| Show the declaration page | `events-certificates/render-template` | `evcert/editor-side` | side: back |
| Export the template as a file | `events-certificates/export-template` | `evcert/editor-export` | The block markup; a single template is not restricted (ADR 0044) |
| Export a template with its pictures and fonts (.zip) | `events-certificates/export-template` | `evcert/editor-export-zip` | format: zip; import-template takes the zip; missing_fonts says the families the site lacks (never fetched) |
| Import a template file | `events-certificates/import-template` | `evcert/editor-import` | A new template, or the one named by id |
| Clear the design | `events-certificates/update-template` | `evcert/editor-clear` |  |
| Restore the design | `events-certificates/restore-starter-templates` | `evcert/editor-restore` |  |
| Zoom and fit the canvas |  | `evcert/editor-zoom-in`, `evcert/editor-zoom-out`, `evcert/editor-zoom-100`, `evcert/editor-fit-view`, `evcert/editor-fit-horizontal`, `evcert/editor-fit-vertical` | A view of the canvas: nothing to do for an agent |
| Show or hide the List and the settings |  | `evcert/editor-layers` | A view of the editor |
| Show or hide the settings panel |  | `evcert/editor-sidebar` | A view of the editor |
| Go to another screen |  | `evcert/editor-go-templates`, `evcert/editor-go-certificates`, `evcert/editor-go-events`, `evcert/editor-go-quick`, `evcert/editor-go-settings` | Navigation |

## Settings

| Action | Ability | Palette | Note |
|---|---|---|---|
| Open the tab: features | `events-certificates/get-settings` | `evcert/admin-settings-features` |  |
| Open the tab: certificates | `events-certificates/get-settings` | `evcert/admin-settings-certificates` |  |
| Open the tab: verification | `events-certificates/get-settings` | `evcert/admin-settings-verification` |  |
| Open the tab: declaration | `events-certificates/get-settings` | `evcert/admin-settings-declaration` |  |
| Open the tab: data | `events-certificates/get-settings` | `evcert/admin-settings-data` |  |
| Open the tab: tools | `events-certificates/get-settings` | `evcert/admin-settings-tools` |  |
| Change a setting | `events-certificates/update-settings` | `evcert/admin-go-settings` | Every setting but delete_data, which is for a person |
| Say whether data is deleted when the plugin is uninstalled |  |  | Human only: an agent can read it, not change it |
| Change the signature | `events-certificates/update-settings` |  | signature_svg, remove_signature |

## Events

| Action | Ability | Palette | Note |
|---|---|---|---|
| See the events | `events-certificates/get-events` | `evcert/admin-go-events` |  |
| Make an event | `events-certificates/create-event` |  |  |
| Change an event | `events-certificates/update-event` |  |  |
| Move an event to the Trash | `events-certificates/trash-event` |  |  |
| Restore an event | `events-certificates/restore-event` |  |  |
| Delete an event for good | `events-certificates/delete-event` |  | Asks for confirm |

## Participants

| Action | Ability | Palette | Note |
|---|---|---|---|
| See the participants of an event | `events-certificates/get-participants` |  |  |
| Add participants (a list, text or a Meetup CSV) | `events-certificates/add-participants` |  |  |
| Change a participant | `events-certificates/update-participant` |  |  |
| Mark attended, no show or registered | `events-certificates/set-participant-status` |  |  |
| Move participants to the Trash | `events-certificates/remove-participants` |  |  |
| Restore participants | `events-certificates/restore-participants` |  |  |
| Issue the certificates | `events-certificates/issue-certificates` |  |  |

## Certificates

| Action | Ability | Palette | Note |
|---|---|---|---|
| See and search the certificates; check a code | `events-certificates/get-certificates` | `evcert/admin-go-certificates` |  |
| Revoke a certificate | `events-certificates/revoke-certificate` |  |  |
| Correct a certificate | `events-certificates/correct-certificate` |  |  |
| Move a certificate to the Trash | `events-certificates/trash-certificate` |  |  |
| Restore a certificate | `events-certificates/restore-certificate` |  |  |
| Delete a certificate for good | `events-certificates/delete-certificate` |  | Asks for confirm |

## Quick generator

| Action | Ability | Palette | Note |
|---|---|---|---|
| Make an event and its certificates from a list | `events-certificates/quick-issue` | `evcert/admin-go-quick` |  |
| Import the people of a WordCamp | `events-certificates/import-wordcamp-people` |  | Only where CampTix (WordCamp.org) is active |
| Import an event of GatherPress | `events-certificates/import-gatherpress-event` |  | Only where GatherPress is active |

## Export and Import

| Action | Ability | Palette | Note |
|---|---|---|---|
| Export data (JSON) | `events-certificates/export-data` | `evcert/admin-go-export` | The pictures and fonts of a ZIP do not travel |
| Import data (JSON) | `events-certificates/import-data` | `evcert/admin-go-import` | Rewriting and the settings ask for confirm |

## Tools

| Action | Ability | Palette | Note |
|---|---|---|---|
| Make the pages again, the starter templates, tables, addresses, cache | `events-certificates/run-tool` |  |  |

## Overview

| Action | Ability | Palette | Note |
|---|---|---|---|
| See how the site is set up | `events-certificates/get-overview` |  |  |
| See the design schema | `events-certificates/get-design-schema` |  |  |
| Check a design without saving | `events-certificates/validate-design` |  |  |
