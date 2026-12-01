# 0092 — A box that changes size places again what is measured from it

Status: accepted.

## Context

With the start in the file (0091), a block centered in its box, or 30 px from its end, no longer centers itself when the box changes size: the file says where its start is. Resizing a group made what was centered in it jump when it was let go.

## Decision

Where a box changes size the editor writes the start again so that each block keeps the offset of its mode (`reanchored()` of camaleaun/draw; `reanchorChildren()`, `reanchorTree()` and `reanchorGroup()` in `src/editor/tree.ts`):

- **The page** (a format, an orientation, the safe margin, in the Design panel): what is measured from the page or from the safe margin, and what is in a group that comes out another size.
- **A group** resized on the canvas, with Width/Height or by a box: what is measured from it, at any depth, in the same change (one undo step). While it is dragged the canvas shows the same (the preview places what is in it again), so nothing jumps when it is let go.
- From the start, a % size and an inset follow the box by themselves and are not changed; what a row, a stack or a grid places is left to the flow.
