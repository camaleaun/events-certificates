# 0068 — The panels of the Block tab start with only what a block needs

Status: accepted (0.71). It amends 0062.

## Context

The Block tab showed every control of Typography, Position and Dimensions at once, and a new text started with a color and a size already set (and no way to take them away). The core's tools panels (`ToolsPanel`) show only what a block needs and keep the rest behind the panel's menu (the + and ⋮), as the core's Group, Row, Stack and Grid blocks do.

## Decision

- **Typography and Layout start empty**, with only the + : a new text has no color and no size (it inherits the Text color of the template, which the code makes black, and the default size) and every control is added from the menu and taken away again.
- **Position starts with one line, Inline and Block** (no "start" suffix); **Dimensions with Width and Height**. Everything else is an item of the panel's menu: Constraints (relative to, the anchor of each axis) in Position; the height mode of a text, the aspect ratio, Fit or Fill, Rotation and Opacity in Dimensions. An item that already has a value is shown by itself.
- **Layout** (new) has Justification and Vertical alignment as items (the Align row, split in two); a group keeps them in its own Layout panel, whose items other than Type are also optional.
- **A text with no alignment shows the center icon with nothing selected**: it inherits the alignment of the page (center, by code) and picking the selected one takes it away (`TextAlignControl`).
- **The block card is the core's**: the icon and the name (bold) on a row, the description under them across the whole width.
- **The details of the lists of colors** close by themselves when the last color is removed (Done goes away).

## Consequences


## Amended

- The aspect ratio is locked with a **chain between Width and Height** (`RatioLink`, the core's Link sides button): Lock aspect ratio / Unlock aspect ratio, for shapes, the QR code, drawings and signatures (`canLockRatio`). Locked, a side typed changes the other (`ratioPatch`); a side an axis that fills decides cannot be typed. The old item Aspect ratio of the Dimensions menu (Lock, and Fit: as large as fits keeping the ratio) is gone; Fit is to be planned again.
