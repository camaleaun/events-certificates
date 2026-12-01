# 0084 — A radius may be in rem, and the corner shape is in the Radius

**Status:** Accepted (2026-11-30).

## Context

The core writes a border radius in any CSS length, `rem` included (the owner's reference has `50rem` in the two bottom corners). The Corner shape was a menu in the header of the Border panel, next to the stroke's color and width, though it is a property of the corners.

## Decision

- The radius units are **px, % and rem** (1 rem is 16 px, camaleaun/draw 0014). The unit typed is the one the file keeps; changing the unit of a corner keeps the number (0086; it converted the value before).
- The **Corner shape** menu is in the header of the **Radius**, beside the link button, and is one shape for all the corners, linked or not. (The file may say one for each corner, camaleaun/draw 0015; the editor offers one.)
- The Border panel is only the stroke's color and width; resetting the Radius also clears the shape.
- The radii stay per physical corner (`topLeft`, `topRight`, `bottomRight`, `bottomLeft`), as the core's `style.border.radius`.
