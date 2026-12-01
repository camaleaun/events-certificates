# 0095 — A color with an alpha and an opacity multiply once

Status: accepted.

## Context

A drawing at opacity 0.2 with a path `#3858E926` (alpha 0.149) must be drawn at 0.030, as the editor and a browser do. The PDF drew it at 0.15: the picture of an SVG carries the opacity of the block, and php-svg-lib, which turns a color's alpha into `fill-opacity` rounded to 2 decimals, replaces the picture's alpha with it instead of multiplying (draw ADR 0018).

## Decision

For a rectangle, an ellipse, a line, a drawing and a signature, when the block has an opacity below 1 **and** a color with an alpha below 1 (`alpha_folds()` in `includes/render.php`), the opacity is folded into the colors: each is written as an opaque color and a `fill-opacity` / `stroke-opacity` that is its alpha times the opacity (`paint_attrs()`, camaleaun/draw's `Svg::paint()`, 4 decimals), and the picture has no `opacity`. In every other case nothing changes: the opacity stays on the picture and fades the whole block.

## Consequences

- The PDF, the HTML preview and the share image draw the same SVG.
- Folded, each color fades on its own (dompdf has no transparency groups): where a semi-transparent fill and stroke overlap, the result differs a little from the editor's layer opacity.
- Not covered: the container of a group that clips still puts `opacity` on a `<div>` over children with alpha colors, and an 8-digit hex in a text or QR color; both are left to the group opacity work.
