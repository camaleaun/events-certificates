# 62. A text is like a paragraph, and the Block tab is ordered like a design tool

Status: accepted (2026-11-28)

## Context
The text element showed every control at once, came with the word "Text" written, kept its alignment in the sidebar and had a fixed height. The Paragraph of the post editor shows Color and Font size first (the rest is in the ⋮ menu), starts empty with a placeholder, and aligns from the block toolbar.

## Decision
- **Typography** shows Color and Font size ("Default" is no size: 14 pt); Font, Appearance, Line height, Letter spacing, Letter case and Shrink to fit are in the ⋮ menu.
- A **new text is empty** and shows "Write text…" in the editor only; a blank text is stored with no words and draws nothing on the certificate.
- **Alignment** is the block toolbar's (one text or several). A text that says none takes the page's (`page.textAlign`; element, then page, then left). The base and basic templates center the page; old templates are not rewritten.
- **Height** is Auto (no `h`, or no size on the vertical axis: explicit lines × font size × line height), Fixed or Fill, chosen in Dimensions. The handles of an Auto text change its width only; the ones above and below make it Fixed. The geometry is camaleaun/draw's (0.29).
- **The Block tab order**, as in design tools: Card, Dimensions (Align, X/Y, Width/Height, Rotation, Constraints), Layout (group), Color, Border, Typography, Settings.

## Consequences
Auto counts only explicit line breaks: a text that wraps and is anchored to the center or the bottom should be Fixed. Texts of existing templates keep their height (Fixed).

## Update (0.71): Position and Dimensions

The Block tab starts with two panels, as the design tools have them: **Position** (the Align row, **Inline start** and **Block start**, and the Constraints) and **Dimensions** (width and height, the height of a text as three icons: Auto, Fixed, Fill; the ratio lock; Fit or Fill of a child of a row or a stack). Rotation and Opacity are not shown until they are chosen in the panel's options menu. The six alignments have their own icons (an edge or center line and two solid bars), in the panel, the toolbar and the command palette. The file says the position `inlineStart` and `blockStart` (ADR 0065).

## Update (0.71): where the toolbar of an element goes

The toolbar of an element (or of a selection) is always near it and inside the page: above the element when the page has room for it there, else inside the element at its top (an element that begins above the page, or one that covers it, has it just inside the top of the page). It is kept inside the page sideways too. The rule is a pure function (`src/editor/toolbar-place.ts`, tested), and the menu that inserts a field in a text is as tall as the room leaves it (it scrolls) and no wider than 320 px.

