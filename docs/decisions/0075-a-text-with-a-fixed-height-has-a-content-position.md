# 0075 — A text with a fixed height has a content position

Status: accepted (0.71). The file gains `verticalAlign` (camaleaun/draw 0.39, its decision 0009); a text that does not say it is drawn as before.

## Decision

- A text whose height is **Fixed** or **Fill** (not Auto) has a **Content position**: a button of the text's toolbar (the Cover's; it was also an optional item of the Dimensions panel, taken out on 2026-11-30: the toolbar is its only place): the 3 × 3 matrix of the Cover block (`AlignmentMatrixControl`). Each cell writes the horizontal alignment into `align` (`style.typography.textAlign`) and the vertical position into the new `verticalAlign` (`center` or `bottom`; top is not written). The alignment the host gives (center) is not written either. Resetting the item takes both off.
- The canvas (`textStyle()` in `Shape.tsx`, also the inline editor) makes the text's box as tall as its height and puts the lines at its start, middle or end with `justify-content: safe …`; the front end and the PDF draw the same with a table cell as tall as the box (`vertical-align: middle` or `bottom`: dompdf has no flex); the public generator adds the room to the first baseline. A content taller than the box stays at the top in the four.
- A text with no height (Auto) is as tall as its lines, so there is no room and no matrix.
- Selecting several texts has no matrix (the toolbar keeps the horizontal alignment).

## Consequences

- No shipped template says `verticalAlign`: the import and the downloads do not change.
- Duplicate keeps it (`ELEMENT_KEYS`), and the abilities name it.
