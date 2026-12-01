# 0072 — Opacity and Rotation go by steps, the open value one click away

Status: accepted (0.71); the button's rule is amended by 0099. It follows the Block spacing of the block editor (`preset-input-control`).

## Decision

- Opacity has six steps (0, 20, 40, 60, 80, 100%) and Rotation four (0, 90, 180, 270°), as a slider that stops at each step with its marks and a tooltip ("60%", "90°"). `src/editor/steps.ts` has the steps and the pure helpers; `SteppedRange` draws the control.
- A button with the settings icon beside the label (pressed when open) swaps the slider for the open field and a slider that goes by one: 0 to 100% and 0 to 359°. A value that is not a step (35%, 45°) opens the open mode by itself (the button is never disabled, and going back takes the nearest step: 0099).
- The values stay as they were: opacity 0 to 1, rotation in whole degrees (the PDF takes whole degrees). Nothing changes in the file.
- Border and Radius go by whole numbers (arrows and slider); a decimal can only be typed.

## Consequences

- Gap and Padding could use the same control later (a scale of px); the by-hand script clicks the button before typing an opacity that is not a step.
