# 0077 — What is the default is not written

Status: accepted (0.71, camaleaun/draw 0.40; its decision 0010).

## Decision

- A text that says none of its font size, line height, weight and font has: **16 px**, **1.5**, **400** and **a serif**. The block does not write those values when they are those: no `fontSize:"16px"`, `lineHeight:"1.5"`, `fontWeight:"400"`, `fontFamily:"serif"`. The draw's own defaults become 16 pt and 1.5; the font that is the plugin's default is the `defaultFont` option (`Serif`, in `block_options()` and `BLOCK_OPTIONS`).
- Nor are written `mode` `start`, `modeStart`/`modeEnd` `0px`, `reference` `page` and `verticalAlign` `top`.
- The **Font** of the Typography panel starts with **Default** (no `fontFamily`; a serif); a new text is serif; **Sans-serif** is only written when someone picks it, and the shipped sans templates keep `fontFamily:"sans-serif"`. `DEFAULT_FONT` is `Serif` (`src/editor/fonts.ts`); an empty family is the serif in `includes/fonts.php` (`pdf_family`, `weight_for`, `stack`).
- The model (`TextEl.font`, `weight`) is optional; the drawing, the PDF and the quick generator take the defaults when they are absent.

## Consequences

- A text with no size is 16 px (it was 14 pt) and 1.5 times as tall as its lines (it was 1.2): every shipped text says its own, so the templates look the same.
- The Back (declaration) page keeps its own explicit sans fonts.
