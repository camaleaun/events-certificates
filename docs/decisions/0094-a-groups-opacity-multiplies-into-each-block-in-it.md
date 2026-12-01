# 0094 — A group's opacity multiplies into each block in it

Status: accepted.

## Context

A group's Opacity only reached its own rectangle (the canvas) or, in the PDF, its container when the group clips; a group that does not clip left what is in it fully opaque. The Appearance panel was hidden for a group for that reason.

## Decision

A group has Opacity. It multiplies into the opacity of each block in it, at any depth (each nested group has already multiplied its own): in the canvas (`seenWith()` in `src/editor/tree.ts`, `draw( el, alpha )` in `BlockCanvas.tsx`), in the PDF and in the HTML preview (`includes/render.php`, group case: the group's opacity times the block's own is the block's `opacity`, whether the group clips or not). The container of a group that clips no longer fades by itself, so a drawing whose colors have an alpha gets the one number of 0095 (a colour's alpha times the opacity, once).

## Consequences

- It is not a layer composite (the PDF engine has no transparency groups): blocks that overlap inside a faded group show through each other, a little differently from a design tool's group opacity.
- A file whose group already had an opacity looks different (what is in it fades too), on purpose.
- A group's Rotation is 0103.
