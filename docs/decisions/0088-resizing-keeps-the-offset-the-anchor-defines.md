# 0088 — Resizing keeps the offset the anchor defines

**Status:** Accepted (2026-11-30).

## Context

A block anchored to the center (Center offset) or to the end (From end) says an offset from that anchor. Making it wider or taller with the Width or Height wrote the offsets again from the box with its left or top edge fixed, so the offset drifted: a block 30 px from the center, made wider, ended 80 px from it.

## Decision

- Making a side another size with the Width or Height (or the Fill button, or a ratio that follows) keeps what the anchor defines and changes only the **size**, in the unit it had: the start stays on an axis from the start, the offset on one from the center (the block grows on both sides of its center), the end on one from the end (it grows toward the start) (`resizedLayout()` in `size.ts`).
- Dragging a handle on the canvas moves an edge on purpose and still writes the offsets again (`layoutFrom()` of camaleaun/draw).

## Consequences

- The size field and the offset fields do not disagree after a resize.
