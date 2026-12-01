# 0087 — Inline and Block have a reset of their offset

**Status:** Accepted (2026-11-30).

## Context

Inline and Block say where a block is on an axis, measured from the start, the center or the end of its box. Going back to the start at 0 meant retyping 0 and choosing the start anchor again. The Auto height of a text already had a small button that goes back to the default.

## Decision

- Each of the Inline and Block fields has a **"−" button before the menu of the anchor** named by the mode it zeroes, as the menu of the anchor names it ("Zero from start", "Zero center offset", "Zero from end"). It zeroes **the offset of the mode the axis is in**, keeping the mode and the size (a block with no size stays with none): from the start it goes to the start, from the center it is centered, from the end it is flush with the end (`axisResetPatch()`); a block with no layout moves its box to the start of the box it is measured from.
- The button is **not seen** (visibility, so the fields do not move) when the offset of its mode is already 0 (`axisAtZero()`) or when the axis fills (the field is disabled).

## Consequences

- It is a way back to the default, as the Auto height button is, not a second way to type 0.
