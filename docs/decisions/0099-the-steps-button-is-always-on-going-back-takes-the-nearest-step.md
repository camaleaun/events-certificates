# 0099 — The steps button is always on; going back to the steps takes the nearest step

Status: accepted. Amends 0072.

## Context

0072 disabled the button that swaps the open field for the slider of steps while the value was off the steps ("it has no position there"). Dragging the open slider of Opacity passed through values that are not steps, so the pressed button turned disabled and gray at each tick, and left the tab order while it was dragged. The block editor's own controls (box control, preset input, font size picker) bind the pressed state to what the person chose and never disable the button.

## Decision

The button is pressed while the open field is shown and is never disabled. Over a value that is off the steps, going back to the steps writes the nearest step (35% becomes 40%, 359° becomes 0°; a tie goes to the higher step, a turn is measured around the circle: `nearestStep()` and `stepToggle()` in `src/editor/steps.ts`) and shows the slider on it; undo gives the value back. Writing the step is better than leaving the value and putting the thumb on the nearest one, which would show 40% over a saved 35%. A value that moves off the steps from outside (undo, a pasted block) still shows the open field.
