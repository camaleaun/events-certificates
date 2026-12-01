# 0104 — The template's card is the post editor's, and it renames in a dialog

Status: accepted.

## Decision

- The card at the top of the Certificate tab copies the post editor's page card (`editor/post-card-panel`): the icon of the template, its name on up to two lines (cut with an ellipsis) and, at the end, an **Actions** menu (⋮). It is made of the public components (`TemplateCard.tsx`, with its own `evcert-template-card` classes), because the core's card is bound to the editor's stores. The block card and the multi-select card keep the shared `.evcert-card`.
- **Rename** is the only item of the menu, as the page's menu starts with it. Export, Import, Restore and Clear stay in the Options menu of the top bar. Duplicate, Trash and Make default (links with a nonce on the Templates list) can come to this menu later.
- Rename opens a dialog like the core's (a Name field, Cancel and Save; `TemplateRenameModal.tsx`) and the palette has **Rename template** (`evcert/editor-rename-template`, apart from Rename of a block). It does not save at once, as the core's does: it changes the name in the editor, which says "Unsaved changes" until Save (as the Name row did), and a screen reader is told "Template name changed to…". An empty name is allowed (no required fields): the template is then called the Certificate (`templateTitle()`, which the card and the top bar both use). The name is not in the undo history, as before.
- The **Name row is removed** from the tab: it said what the card says.
- The icon of a certificate template is its own (`certificateTemplate` in `src/editor/icons.tsx`), no longer the page icon: a landscape sheet with two lines of text and a solid seal with its ribbon at the corner, drawn as the WordPress icons are (24 × 24, a 1.5 stroke in the current color, corners of 1.25, edges on quarter pixels so the stroke falls on whole ones, a solid accent), inside the safe area.

## Consequences

- The Templates list still renames by Quick Edit, and the agents by the `update-template` ability.
