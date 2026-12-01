# 0074 — The SVG has View box and Content panels

Status: accepted (0.71). The file format only gains the origin of the viewBox (camaleaun/draw 0.38, its ADR 0008); a viewBox with its origin at 0 0 is written as before.

## Decision

- The **size** of an SVG (Width and Height) is in the **Dimensions** panel, as in any block. A side left empty is as big as the viewBox on that side (the field shows it as a placeholder); clearing a field is the Reset of the item.
- **View box** is a panel of its own. **Size** (Width, Height) is always there and is listed in the menu as always on; **Origin** (Inline and Block, the min-x and min-y) is off until the menu turns it on, and an origin of 0 shows only as a placeholder. All in px.
- The viewBox and the size cannot both be left empty: with no viewBox size the SVG takes its own size as the viewBox, with no size it is as big as the viewBox. Size of the viewBox can be reset (back to the SVG's own size) only when Dimensions says that size and the origin is 0 0, since then nothing of the viewBox is left to say.
- **Content** holds the paths (the label Paths, with the + that adds one on its line). Its menu: **Paste another SVG** (an SVG in a text area, read back with `sanitizeSvg` when the field is left; invalid code changes nothing and says so), **Download** (the SVG file, with the colors of the theme resolved) and **Remove all**.
- The Edit SVG dialog (also the media tab and the signer panel) has the same groups, so there is one component for the sidebar and the dialogs.
- The paths are blocks named `events-certificates/certificate-path` (the `blocks['svg-path']` option of draw 0.37).

## Consequences

- Drawn on screen, in the PDF and in the file with the origin: `translate(-s·vx, -s·vy)` in the PDF; the saved images (signature, event pictures) do not keep the origin for now.
- Nothing changes in the shipped templates: their viewBox has its origin at 0 0, and the import stays byte for byte.
