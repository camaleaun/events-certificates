# 0101 — A drawing's color is its own, inherited or none, and its item shows the one it says

Status: accepted. Uses camaleaun/draw 0.47 (draw ADR 0020). Replaces, for drawings, what 0052 says of the empty circle and what 0090 says of showing the value in effect.

## Context

An SVG in a group took its group's color, but the Color item showed that color as if it were the SVG's own, Clear wrote `transparent` (invisible, not "follow the group") and there was no way back to following the group; `transparent` had a circle without the diagonal, `currentColor` meant the template's text color and not the typography it is in, and a signature never followed its group.

## Decision

The color of a drawing (an SVG, a signature) is one of three:

- **its own** (`#0000ff`, a color of the design);
- **inherited**: nothing said, empty, or `currentColor`. Inside a group it is the group's color, else the template's text color; a path with no fill, or `currentColor`, is the color of its drawing;
- **none**, explicit: `#00000000`, the one spelling the editor writes (`transparent` is still read as none).

The Color item (the panel is called Color for a drawing) shows what is stored, not what it took: for no color of its own the empty circle (a diagonal from the bottom left to the top right: any no-color spelling shows it, `isEmptyColor()`) and the label "Inherited"; a clear color is the same circle labelled "Transparent". Clear writes nothing (the color is removed) and is off while the drawing only inherits; the item's menu reset and the panel's Reset all do the same. A drawing that changes group keeps its look: the color it took is written when the group it goes to would give another (`keepLook()`).

## Consequences

A file that has `currentColor` on a drawing in a colored group, a signature in one, or a path with `currentColor` in a drawing with a color of its own, looks different from before: on purpose.
