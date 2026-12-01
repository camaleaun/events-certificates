# 0090 — A group has typography that its texts inherit

**Status:** Accepted (2026-11-30). Uses camaleaun/draw 0.43 (draw 0016).

## Context

The core's Group has typography and a text color that what is in it inherits. A certificate wanted to say a font, a size and a color once on a group of texts. The owner decided: the color is in the Typography panel, the alignment of the text is `style.typography.align.text`, a default is not written, and a text shows what it inherits as the value in effect.

## Decision

- A group (any layout) has the **Typography** panel, as a text does, with its Color, Font, Size, Appearance (weight), Line height, Letter spacing and Letter case, and a **Text alignment** (left, center, right: the model's `textAlign`, written `style.typography.align.text`; the group's `align` is the flow's). No Shrink to fit.
- The texts in it, and the groups in it, **inherit** what they do not say (camaleaun/draw `inheritText()`, `Svg::inherit_text()`), in the canvas, the List's selection, the flow's measure of a text's height and the PDF. A text's own panel shows the value in effect; the reset dot is on an item the block says itself, and its reset takes that off, so it follows the group again.
- **A default is not written** (0077), also under a group that says otherwise: choosing 16 px, Regular or no letter case on a text in a typed group says nothing, so it follows the group, as the file will say after a reload.
- **A block that changes group keeps its look** (`keepLook()` in `tree.ts`, used by `moveEl`): ungroup, dragging out and copying write on the block what it had inherited from the groups it leaves, and a block moved into a group takes that group's typography for what it does not say. A group that changes how it places what is in it (`bakeChildren()`) writes only the boxes of its children, not the typography they inherit.
- The abilities text of the templates says it.

## Consequences

- A text cannot go back to a default inside a group that says another value.
- Rotation and Opacity of a group, for the whole group, are a separate decision.
