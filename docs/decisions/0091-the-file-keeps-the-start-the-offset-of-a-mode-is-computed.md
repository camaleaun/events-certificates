# 0091 — The file keeps the start; the offset of a mode is computed

Status: accepted. Uses camaleaun/draw 0.44 (draw ADR 0017).

## Context

An anchored block used to keep the offset of its mode (`modeStart`, `modeEnd`, and stretch with two margins): what the file said depended on the mode, so changing the mode, the size of the block or the size of its box changed what the numbers meant.

## Decision

The file keeps, for each axis, the **start edge** (`start`, from the start of the page, its safe margin or the group) and the size; `mode` (start, center, end, and inset: 0096) is only a label of how the Position panel shows the offset. The offset a mode shows is computed (`axisOffset()`: from the center `start + size/2 − total/2`, from the end `total − start − size`) and the number typed is written back as the start (`axisWithOffset()`), in px. There is no stretch: a block that fills is 100% wide or high (Fill). The two shipped templates that had modes were converted once, with no difference in the picture.

## Consequences

- The PDF, the preview and the canvas resolve `start` and the size whatever the mode.
- Changing the mode only changes the label and the number shown; the block does not move.
- A block that stays in start mode with a plain px size and the page as its box reads back as a box (x, y, width, height): the same place, written as a box.
