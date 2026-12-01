# 0065 — Draw 0.30: no bleed, no page text alignment, the position is inlineStart and blockStart

Status: accepted (0.71, the first version: no migration).

## Context

The page kept a bleed that no renderer used (the PDF is `setPaper(0,0,w,h)`; it only made the editor's canvas bigger) and, since draw 0.29, a text alignment that its texts inherited. The owner wants neither as a setting of the design: the plugin centers a text by itself. The file wrote the position as `x` and `y`, which say nothing about the writing direction.

## Decision

- **No bleed** anywhere: not in the model (`Design.page`), the editor (canvas, zoom, Certificate tab), the render, the file or the abilities. A `bleed` in a file is dropped (camaleaun/draw 0.30, ADR 0005 there).
- **No text alignment of the page.** The plugin gives the default itself: `Render\TEXT_ALIGN` and `TEXT_ALIGN` in `src/editor/model.ts` are `center`, passed to `Text::align()` / `textAlignOf()`; the block toolbar shows it for a text that says none. A text may say `center` (or `left`, `right`) in its own `style.typography.textAlign`.
- **The file writes the position `inlineStart` and `blockStart`** (draw 0.30), read as `x` and `y`; the model, the editor and the abilities' model arrays keep `x` and `y`. The attributes of every block are written with their keys in a fixed order, so two designs with the same values give the same bytes.
- The starter templates (`templates/designs/*.html`), the downloadable ones and the examples were rewritten; the dev site's templates were converted once by a script that is not shipped.

## Consequences

- A file written before draw 0.30 has no position: nothing was shipped, so there is no reader for it.
- A host that wants another default alignment changes the constant.
- **A block with no position** (a file that writes `x` and `y`, which a block no longer reads) is drawn at the corner, with no PHP warning in a preview and no NaN in the editor (draw 0.33, `resolve()`; `includes/render.php`). It is not read as a position, and it is not reported on import: the guard only keeps it from breaking. After a change of the file format the demo sites are made again (`npm run demo-sites -- <case> --fresh`).
