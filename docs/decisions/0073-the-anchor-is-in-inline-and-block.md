# 0073 — The anchor is in Inline and Block

Status: accepted (0.71). It replaces the Constraints item of 0062 and 0068; the file format does not change.

## Decision

- Inline and Block each have, in the corner of the field, a small menu button (the pattern of the Corner shape in the Border): the icon is the anchor of the axis in use, and the list has Left, Center and Right (Top, Middle and Bottom). There is no item of Constraints any more, nor Horizontal and Vertical rows.
- The field shows the distance from the anchor: from the start, from the end (right or bottom edge) or, for Center, a signed distance from the center (negative: left or above). It keeps its units (px, mm, cm, in, %); there is no calc() toggle in Inline and Block (the Width and Height fields of Dimensions are the place for percentages).
- What is typed goes to the box (x and y; the file stays as it is) when the block has no layout, is anchored at the start and the number is in px (`anchorTyped()` in `src/editor/size.ts`); in any other case it goes to the layout of the axis.
- Fill is only in the **Layout** panel (the fourth button of Justification and of Alignment) and only makes the width or the height **100%** of the box, with the block at the start of it: no distance from each side, no row of two fields. The menu of Inline and Block has no Fill. The menu button is named "Inline measured from" and "Block measured from", so it is not confused with the Anchor item (Page or Safe).
- Resetting Position in the panel menu puts both axes back at the start and keeps the block where it is. The **Anchor** item (Page or Safe) keeps its own reset.
- In the Layout the button that already applies is gray, as a disabled one, and the others dark.

## Consequences

- Nothing changes in camaleaun/draw: the layout already has the four modes. The by-hand script only fills Inline, Block, Width and Height, and does not change.
