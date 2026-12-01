# 0093 — A new block is born at the center of its box

Status: accepted. Uses camaleaun/draw 0.44 (draw ADR 0017) and the Center offset of 0091.

## Context

A new block was put at the middle of the page with a box (x, y, width, height). Anything that later changed the size of that box (a page format, a group) did not keep it in the middle, and the Position panel showed a distance from the start.

## Decision

Every block the editor makes (the inserter, Add before/after, a block chosen from "/", a pasted text, the empty Text a blank template opens with) is born at the center of its box, from the center with an offset of 0 on both axes (`centered()` in `src/editor/model.ts`, called by `create()`): the page for a block on the page, the group (reference `parent`) for a block in a free group. A text says no height (Auto), so its vertical axis has no size and centers the lines it has.

- A block in a row, a stack or a grid has no layout: the flow places it, and it only has its width and height.
- A line keeps its two ends. The group that holds a selection (`group()`) is made with `{ bare: true }`: it has no layout of its own and is placed where the selection is.
- The Logo and the Date of emission are born at the center too, as every other block.
- Duplicating a block keeps its mode (only its place moves, 10 px down and right); pasting keeps what the block said.

## Consequences

- A new block shows Center offset with 0 in the Position panel (the Zero button is hidden), and goes on being centered when the page changes size (0092).
- A text that grows with more lines grows downward from its start: its start centered the one line it had.
