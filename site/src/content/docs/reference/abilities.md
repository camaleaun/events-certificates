---
title: "Abilities"
description: "The WordPress Abilities API actions the plugin registers."
---

The plugin registers **abilities** (WordPress's Abilities API), so tools and agents can work with events and certificates. They need the management capability.

| Ability | What it does |
|---|---|
| `events-certificates/get-overview` | Where to start: whether certificates can be checked on this site, who signs, how many certificates there are by state, the events, the templates and the active integrations. |
| `events-certificates/get-design-schema` | Start here to work with a template: how a design is written as block markup (the blocks, the rules, an example), the field keys, fonts, roles, languages and limits. |
| `events-certificates/get-templates` | Lists the templates: roles, default, Quick generator's, certificates drawn, where to edit. |
| `events-certificates/get-template` | Reads one template whole, as block markup (what it is kept as and Export writes). |
| `events-certificates/validate-design` | Checks the markup of a design as saving does, changing nothing: the markup that would be kept, what was dropped and where. |
| `events-certificates/update-template` | Changes a template's title, roles and/or whole design as block markup (cleaned as the editor's save; `dry_run`, `if_modified`). |
| `events-certificates/patch-template` | Changes elements of a template by their id (set, insert, remove, move), all or nothing, saved like update-template. |
| `events-certificates/render-template` | Draws a template (or the markup of a design) as a certificate with the preview data, in a language, light or dark, front or declaration page: `html`, `pdf` (base64) or `png` (base64, where the host has Imagick with Ghostscript). |
| `events-certificates/create-template` | Makes a template from Basic, blank, a copy, or the markup of a design you bring (cleaned; dropped parts reported). |
| `events-certificates/set-template-use` | Makes a template the default (everyone left) or the Quick generator's. |
| `events-certificates/move-template` | Moves a template in the list: up or down, or after another template (the place a drag gives). |
| `events-certificates/trash-template`, `events-certificates/restore-template` | Move a template to the Trash (never the default) and back. |
| `events-certificates/delete-template` | Deletes a template in the Trash for good (`confirm: true`). |
| `events-certificates/restore-starter-templates` | Makes the Basic and Meetup starters that are missing. |
| `events-certificates/trash-event`, `events-certificates/restore-event` | Move an event to the Trash (participants and certificates stay) and bring it back. |
| `events-certificates/delete-event` | Deletes an event in the Trash for good (`confirm: true`); its certificates stay valid. |
| `events-certificates/update-participant` | Changes a participant's name and e-mail. |
| `events-certificates/restore-participants` | Takes participants out of the event's Trash. |
| `events-certificates/correct-certificate` | Corrects a valid certificate (a new code with verification on, in place without). |
| `events-certificates/trash-certificate`, `events-certificates/restore-certificate` | Move a certificate to the Trash (its code stops answering) and back. |
| `events-certificates/delete-certificate` | Deletes a certificate in the Trash for good (`confirm: true`). |
| `events-certificates/run-tool` | Runs a tool of Settings > Tools (pages, starter templates, tables, addresses, cache); what moves a page to the Trash needs `confirm: true`. |
| `events-certificates/export-data` | Exports templates, events, people, certificates and/or settings as a bundle in JSON (what Settings > Export writes, without the pictures and fonts of a ZIP). |
| `events-certificates/import-data` | Brings a bundle in; what is there is skipped, `existing: update` and the settings section need `confirm: true`. |
| `events-certificates/export-template` | Gives a template as the file the editor's Export writes (block markup). |
| `events-certificates/import-template` | Makes a template from such a file, or rewrites the one named by `id`. |
| `events-certificates/get-events` | Lists events. |
| `events-certificates/create-event`, `events-certificates/update-event` | Add or change an event. |
| `events-certificates/get-participants` | Lists an event's participants (not the Trash). |
| `events-certificates/add-participants` | Adds participants. |
| `events-certificates/set-participant-status` | Marks attended, no-show or registered. |
| `events-certificates/remove-participants` | Moves participants to the event's Trash. |
| `events-certificates/issue-certificates` | Issues the certificates of who attended. |
| `events-certificates/get-certificates` | Lists or searches certificates (not the Trash); also answers "is this code valid?". |
| `events-certificates/revoke-certificate` | Revokes a certificate: its page then says it is no longer valid. |
| `events-certificates/quick-issue` | Creates an event, adds who attended and issues their certificates in one go. |
| `events-certificates/import-wordcamp-people`, `events-certificates/import-gatherpress-event` | Bring the people of a WordCamp, or an event of GatherPress, in (only where that integration is active). |
| `events-certificates/get-settings`, `events-certificates/update-settings` | Reads and changes settings. |

Run `wp-json/wp-abilities/v1` on your site for the exact list and schemas.
