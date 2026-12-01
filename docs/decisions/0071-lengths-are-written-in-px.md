# 0071 — Lengths are written and shown in px

Status: accepted (0.71). It changes the unit written by 0052 and 0068; the numbers do not change.

## Context

A pixel is a point here (`UNITS.pt === UNITS.px === 1` in camaleaun/draw and in `includes/render.php`), so `60.94pt` and `60.94px` are the same length. Files wrote `pt` and the editor showed `pt` beside every field, which asked the person to learn a unit that the web (and the Block editor's fields) does not use.

## Decision

- A file writes `px`: `"inlineStart":"60.94px"`, `"fontSize":"13px"`, `"safe":"24px"`. camaleaun/draw 0.36 writes a length in `pt` back as the same number in `px` (also inside `calc()`), so saving, exporting and the abilities never write `pt`.
- Every unit is still read: `pt`, `px`, `mm`, `cm`, `in`, `%` and a number with none (px). A `12pt` typed in a field or found in a file works and is kept as `12px`; `4.4mm` and `0.5in` stay as written.
- The editor's unit lists are `px`, `mm`, `cm`, `in` (and `%` where it makes sense): `pt` is not offered. The font sizes of the list read "8 px" to "42 px". `asPx()` (`src/editor/size.ts`) shows a length found in `pt` as `px`.
- A page that is round in neither `mm` nor `in` is written in `px`; an A4 stays `297mm` by `210mm`, and the safe margin is in `mm` by default.
- The PDF is still drawn in points: the HTML given to dompdf keeps `pt` (a CSS `px` there is 0.75 pt), and the snapshots do not change. Internal names (`sizePt`, `fontSizePt`, `length_pt`) keep their name: they are numbers.
- Nothing was shipped with `pt` (0.71 is the first version): no migration. The shipped designs, the downloads, the demo sites and the dev site's templates were rewritten once by a script that is not shipped (read as `pt`, written as `px`).

## Consequences

- The files and the guides say `px`; the editor shows `px` in Position, Dimensions, Gap, Padding, Radius and Font size.
- Only the unit written changed: the same design draws the same pixels (the downloads stay at 0.00%).
