# 0097 — A swatch is marked only for a reference to it; choosing it again keeps the color

Status: accepted.

## Context

The color popover marked swatches by the value of the color. A Theme swatch and an Element that share a slug and a hex were both marked for the variable that points at one of them; a literal hex marked every swatch with that hex; `currentColor` marked the ones equal to the text color; and choosing the marked swatch cleared the color, because the palette of the block editor runs the same `clearColor` for that click and for its own Clear button (`@wordpress/components` ColorPalette: `onChange(undefined)`). Clear was also disabled for a transparent color, whose value the palette reads as none.

## Decision

- **A swatch is marked only when the value is a reference to it** (`$slug`: an Element the design offers first, then a Theme swatch, as the color resolves): `selectedSwatch()` in `src/editor/color-selection.ts`. A literal color (any case), `currentColor`, a transparent color and a built-in color the design does not have mark none. A reference follows its swatch when the swatch changes and a literal does not, so they are not the same color; and choosing a swatch is then always a reference to it. The palette is given `selectedSlug` with the group in it (`t:slug`, `e:slug`), or a slug no swatch has (`NO_SWATCH`), because any `selectedSlug` turns off the match by value.
- **Clear is the popover's own button**, enabled whenever the value is not what Clear gives (`canClear()`), a transparent color included. The palette is `clearable={ false }`, so `onChange(undefined)` can only be the marked swatch chosen again, and it means "keep the color" (`swatchPicked()` is null). In the Colors section the Dark tab keeps "Use the Light color" as its only way back.
- The custom color button shows the color the value is (`pickerValue()`: a transparent one as `#00000000`), and the trigger's label and the popover's agree for a literal (`colorLabel()` moved to the same file, and never throws for a value that is not text, such as the page background kept as a Light/Dark pair).
- The branch of the popover that offered the Elements alone was not used and is gone, with its `theme` prop.

## Consequences

- With a literal `#ffffff` nothing is marked; choosing White makes it `$white`. `currentColor` shows its text color in the custom button.
- The page background kept as a Light/Dark pair is shown by its color in the mode; picking a color replaces the pair by that color.
