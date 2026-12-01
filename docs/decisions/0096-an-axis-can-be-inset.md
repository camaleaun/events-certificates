# 0096 — An axis can be inset

Status: accepted. Uses camaleaun/draw 0.46 (draw ADR 0019).

## Context

From start, Center offset and From end keep the size and move the block. A frame or a band that is the page (or its group) less the same distance on both sides had to be written as a start and a px size, which did not follow the box when it changed size.

## Decision

The Position panel offers a fourth mode, **Inset** (pt_BR: Das extremidades; Recuo is the Padding), for the axes that say a size. The field shows and edits the distance from both edges, in px; the file keeps the start (that distance) and a size of `calc(100% - twice it)` (`100%` at 0), so the PDF, the preview and the canvas need nothing of their own and the block follows a page, a margin or a group that changes size.

- Choosing Inset centers the block (the distance is the box less its size, halved); Width or Height typed on an inset keep it centered and inset; the Zero button makes it 100% (Fill).
- Aligning an inset to the center does nothing; to a side makes it from that side.
- The option is disabled on an axis with no size (the height of an Auto text, a drawing as big as its viewBox). An inset whose size is no longer the box less the start twice is shown as From start (`shownMode()`).
- The unit typed for a size is not kept on an inset (it is px).
