# 0083 — Padding and Block spacing are in Dimensions, as text fields

**Status:** Accepted (2026-11-30). Amends 0068.

## Context

The padding and the gap of a group were two number fields in the Layout panel, hidden in the panel's menu, and the padding was one number for the four sides. The core's Group has them in Dimensions, shown, with a padding for each side; the owner's reference (a stack that holds a logo at the bottom, with padding only at the right and left) needs it. The core's spacing controls start as a slider over spacing presets, which a certificate does not have.

## Decision

- **Dimensions** of a group (any layout) shows **Padding**; a row, a stack or a grid also shows **Block spacing**. Both are shown by default and are reset with the panel.
- **Only text fields**, no slider and no presets: Padding is one field for all the sides, or two when unlinked (**Block**: top and bottom, **Inline**: left and right), each with the icon of what it sets in front of it; Block spacing is one field, the same between the rows and between the columns.
- The padding is the model's `padding`: one number when the four sides are the same, the sides that are said otherwise (camaleaun/draw 0013). `paddingPatch()` in `size.ts` keeps the shortest form.
- The **Layout** panel of a row, a stack or a grid shows Justification and Alignment by default (the core shows them always). They are radio groups of icons: the ones that do not apply are gray and the one that applies is outlined, as the core's layout controls.

## Consequences

- A padding with different top and bottom (the file can say it) shows the top in the unlinked field and writes both when it is edited.
- The justification and alignment a block takes in a free group or on the page (Position) are menus of the block's own, a different thing from these.
