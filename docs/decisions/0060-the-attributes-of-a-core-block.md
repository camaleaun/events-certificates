# 0060 — A template's blocks say their look with the attributes of a core block

Status: accepted (2026-11-28). Amends 0045, 0047, 0050, 0056 and 0059.

## Context

The blocks of a template were saved with the names of the editor's model (`w`, `h`, `size`, `weight`, `font`, `color`, numbers for every length). Copying an element and pasting it in a text editor
gave those names, not the markup the template file has, and neither looked like a core block. The owner asked for the attributes a core block says: `style.typography`, `fontFamily`, `lock`, `metadata`,
lengths with units.

## Decision

- **The file, the post and the copy say it the same way** (camaleaun/draw 0.27: `docs/decisions/0002` there has the table). The model in the editor, `Clean`, the render and the PDF keep their names:
  the change is at the file's edge, in the package's `Names`. Both forms are read (0.26), and a template is written in the new one the next time it is saved; there is no migration.
- **A font is its slug when the site has it, and its name when not**, in `fontFamily`. The plugin gives the package the names of its families (`block_options()` in `includes/designs.php`, `BLOCK_OPTIONS` in
  `src/editor/dialect.ts`).
- **The size of a text** is points (a number in the model, `"13pt"` in the file) or a length with its unit (`"4.4mm"`); `Text::font_size()` and `fontSizePt()` read both.
- **Copy** (ADR 0056, amended): the selected elements as that markup, with no certificate around them, in `text/html` and `text/plain`; the JSON type stays for an exact copy inside the plugin (the colors of the
  template it came from). A paste reads the JSON, then the markup of the file (also the model's old form, a whole certificate and a block of the post editor), then plain text as a new text.
- The layers' own copy (core's List View) still writes the model's attributes, and a paste reads them.

## Consequences

- A template saved by this version loses its styles when it is opened by a version before camaleaun/draw 0.26.
- The rendered certificates do not change (their snapshots are the same).
