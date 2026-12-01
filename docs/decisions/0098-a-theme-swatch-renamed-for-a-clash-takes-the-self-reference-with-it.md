# 0098 — A Theme swatch renamed for a clash takes the Element's self-reference with it

Status: accepted.

## Context

A slug is never in both the Theme and the Elements: a Theme swatch that has the slug of an Element is renamed (`custom-N`). A file with the Theme swatch `primary` (Blueberry) and the Element `primary` set to `var:preset|color|primary` meant "the Element is that swatch". The rename left the Element pointing at its own slug, a loop that resolves to no color.

## Decision

When the swatch is renamed, the Element of the same slug whose `light` or `dark` is exactly the variable of the old slug is written as the variable of the new slug: pointing at itself can only have meant the swatch. Nothing else is rewritten: any other reference to the old slug (the page, a fill, another Element) already resolves the Element first, and follows it to the renamed swatch. The editor (`normalizeColors()`) and the renderer (`with_palette()`) do the same, with the same fixtures (`tests/fixtures/palette-cases.json`), and running it again changes nothing.
