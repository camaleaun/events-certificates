# 0079 — A text with a height has two alignment controls in the toolbar

Status: replaced (2026-11-30). The owner tried the two controls in the toolbar and went back to the 3×3 matrix (0075): it is in the toolbar again, for a text with a height, as it was.

## Context

0075 gave a text with a height (Fixed or Fill) a Cover-style 3×3 matrix for its content position, in the toolbar and in the Dimensions panel. The core's block toolbar has two separate controls for this (the alignment of the text, and the vertical alignment of a block), and the owner wants the toolbar to have those.

## Decision

- The toolbar of a text has **Align text** (left, center, right) and, for a text with a height (`hasContentPosition`: Fixed or Fill, room above and below its lines), the core's **vertical alignment** (top, middle, bottom). A text with no height (Auto) has only Align text.
- They write the model's `align` and `verticalAlign`, which camaleaun/draw 0.41 writes as `style.typography.align { text, vertical }` (draw decision 0012); top, and the alignment the host gives, are not written (0077).
- The 3×3 matrix stays in the Dimensions panel (Content position), which says both at once.
- `verticalOf()` and `verticalPatch()` of `text-box.ts` are what the control shows and writes (tests/js/text-box.test.mjs).

## Consequences

- The toolbar is as short as the core's for a text, and the matrix is a choice of the panel.
