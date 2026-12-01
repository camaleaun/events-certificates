# 0100 — Appearance starts with no item shown (Opacity and Rotation are turned on from the panel's menu); reset clears them

Status: accepted.

## Decision

The Appearance panel starts with no item shown: Opacity and Rotation are turned on and off from the panel's menu (each shows by itself when the block has a value), for every block but a line, a group included. Resetting them (an item or all) removes the attribute (`undefined`, not written to the file) instead of writing the defaults (0 and 1). A whole turn (360°, 720°) is not a rotation (`rotationSet()`); the open fields go by whole numbers (step 1), as `opacityFrom()` and `turnFrom()` keep them. A line has no Rotation (`appearanceItems()` in `src/editor/panels.ts`).
