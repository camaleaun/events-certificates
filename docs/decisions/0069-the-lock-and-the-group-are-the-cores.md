# 0069 — The lock and the group are the core's

Status: accepted (0.71).

## Context

The toolbar of a block had a Lock button and a Group button, while the core's block toolbar keeps both in the Options menu, and its lock has three choices (move, remove, both) that open a dialog. The model kept one boolean `locked`.

## Decision

- `locked` is `{ move?, remove? }` (camaleaun/draw 0.34, its ADR 0006), the core's `lock`. The lock dialog (`LockModal`, from the core's block-lock modal) offers Lock all, Lock movement and Lock removal, and for a group Apply to all blocks inside. It opens from the **Options menu** of the toolbar and of a row of the List; a locked block shows a lock icon in its toolbar that opens the same dialog.
- A block locked against moving is not dragged, nudged or aligned; one locked against removal is kept by Delete, Cut and the palette (`isMoveLocked`, `isRemoveLocked`, `setLock` in `src/editor/tree.ts`).
- **Group, Ungroup and the Row, Stack and Grid variations** are items of the Options menu, with their shortcuts (⌘G, ⇧⌘G); the bar of several blocks keeps its first menu of variations.

## Consequences

- The palette command Lock (and Unlock) opens the dialog.
