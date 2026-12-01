# 0078 — A block is hidden in the editor, in the published content, or in both

Status: accepted (0.71).

## Context

A certificate has no viewports, so the core's Hide dialog (a block hidden on mobile, tablet or desktop) has nothing to offer. The owner wants the same dialog with the two places a certificate has: Edit, the editor's canvas, and View, the published content (the page and the PDF).

## Decision

- An element keeps `hidden: true` (both) or `hidden: { edit?: true, view?: true }`; the file says it in `metadata.blockVisibility` as camaleaun/draw 0.41 reads and writes it (draw decision 0011).
- **Hide** and **Show** (the Options menu of a block and of a layer, Shift+Cmd+H, the Hidden button of the toolbar, the command palette) open one dialog: "Hide in the editor" and "Omit from the certificate", each a checkbox, mixed when several blocks differ. What is hidden nowhere has no `hidden`.
- The canvas is the editor's place: what is hidden there is not drawn and takes no room in a row, a stack or a grid; what is hidden in the published content only is drawn faded (40%). `inEdit` projects the elements before they are resolved.
- The certificate is the published content: `Render\artwork()` projects the elements to `view` (`Visibility::in_context`) before it draws, and the Quick generator and `flattenTree` do the same, so what is hidden there is not in the page, the PDF or the share image, and takes no room in a flow.
- In the block editor's store the element's `hidden` is `metadata.blockVisibility: false` when it is hidden anywhere (the List shows its hidden icon), and `visibility` says where.
- The responsive previews of the development screen (`views[device].hidden`) are not this: they stay booleans.

## Consequences

- A block hidden in the editor only is still in the certificate; one hidden in the published content only is on the canvas, faded, so the person who edits knows it will not print.
