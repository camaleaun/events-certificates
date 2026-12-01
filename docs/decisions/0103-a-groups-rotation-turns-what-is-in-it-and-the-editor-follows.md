# 0103 — A group's rotation turns what is in it, and the editor follows

Status: accepted.

## Decision

A group's Rotation turns the group and everything in it around the group's center, with or without clip:

- **Canvas:** already so (the group's shape and what is in it are drawn inside one rotation).
- **PDF and preview:** a group that clips turns its container, so what is in it turns with it. A group that does not clip has no container, so each block in it is moved around the group's center by the rotation and its own rotation grows by it (`turn_around()` in `includes/render.php`, in a `turn` the block carries; a line has its two ends turned; a group in a turned group takes the two rotations, nested ones add up). A signature that stands upright in its box (its own 90° swaps the box) still turns with its group, and the swap goes by its own rotation, not the sum.
- **Editing a block in a turned group:** its selection box and handles are drawn inside the turns of the groups it is in (`turnsOf()` in `src/editor/tree.ts`, one `rotate()` inside another, outermost first); the pointer's movement is turned back by their sum (`unturn()`), so a block follows the pointer inside the group; and nothing snaps there (the guides and the page's edges are not the group's).
- The Appearance panel offers Rotation for a group as for any block but a line; it starts off and is turned on from the panel's menu (0100).

## Consequences

- The hover outline and the marquee of a block in a turned group are still drawn unturned (they are a hint, not what is dragged).
- A block that is itself turned keeps its selection unturned, as before.
