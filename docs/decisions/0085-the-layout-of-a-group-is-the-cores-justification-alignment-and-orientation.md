# 0085 — The Layout of a group is the core's: Justification, Alignment and Orientation

**Status:** Accepted (2026-11-30). Amends 0083.

## Context

The owner compared the Layout and Dimensions panels of a group with the core's (a Row with a Stack in the post editor). The core's Layout has **Justification** (the horizontal choice) and **Orientation** (→ or ↓) on one line, and **Alignment** (the vertical choice) below, each a toggle group of icons whose selection slides and whose group is outlined on hover. Ours said the justification along the flow and the alignment across it, so in a stack Justification was the vertical one, the opposite of the core's.

## Decision

- **Justification is always the horizontal choice and Alignment the vertical one**, as the core's `justifyContent` and `verticalAlignment`, whatever the orientation. The file keeps saying `justify` (along the flow) and `align` (across it); `layoutRoles()` (`layout-roles.ts`) maps them: a row's Justification is `justify` and its Alignment `align`; a stack's Justification is `align` and its Alignment `justify`; a grid only aligns. The panel and the toolbar share the mapping.
- **Orientation** (→ row, ↓ stack) is a toggle beside Justification and a shortcut for the Row and Stack of the variation picker. It keeps what the controls say on the screen, as the core does: the horizontal choice stays horizontal, so the two keys swap, and what the other axis does not offer (space between, stretch) is left out (`orientationPatch()`).
- The controls are the core's `ToggleGroupControl` with `ToggleGroupControlOptionIcon`, also for the Justification and Alignment of a block in a free group or on the page (with Fill as a fourth icon; the choices are disabled when the axis is stretched). The CSS of the buttons we had is gone.
- A group's **Layout comes before its Dimensions** in the Block tab, as the core's.
- Padding and Block spacing are a text field with the slider that goes by one beside it (0 to 100 px; the core's custom value, 0083 had them without it). The padding shows the two axes at once, **Block** (y: top and bottom) and **Inline** (x: left and right); unlinked, each splits into its sides (top / block start, right / inline end, bottom / block end, left / inline start). The icons are the core's (`sides-vertical`, `sides-horizontal`, `sides-top`, `sides-right`, `sides-bottom`, `sides-left`); **Block spacing has no icon**.
- Width and Height have a **Fill** button (the icon of the Fill of the Justification) that makes the side 100%; it is not seen when it already is. A text with the height Auto shows the field empty with the placeholder **Auto**, not the computed number.

## Consequences

- The file does not change: only the words, the order and the icons of the panel and the toolbar of a stack.
- Changing the orientation of a group with space between or stretch loses that choice.

## Addendum (2026-11-30): only a row or a stack has Justification and Alignment

The Justification and Alignment of a **block** (where it sits in its box: the Layout panel of a block, the free group's own items and the two menus of the block's toolbar) are gone: they only make sense for a group that is a row or a stack, where they say how it places what is in it. A block is placed with Inline and Block (the anchor menu, the offset and the button that zeroes it) and Fill on Width and Height. The Layout panel is only a group's (its Clip content, and the Justification, Orientation and Alignment of a row or a stack, the Columns of a grid); a block has no Layout panel.
