---
title: "Templates and the editor"
description: "Design the look of a certificate: blocks, colors, roles."
---

A **template** says how a certificate looks. **Certificates › Templates** lists them; one is the **default** and applies to everyone not covered by another. A new site starts with two: **Basic**, the default, and **Meetup**, which the Quick generator uses (the same layout with "WordPress Meetup" on the band). A template added with the form (from the Base design, a blank design or another template) opens in the editor; duplicating one from its row keeps you in the list.

![The template editor.](../../../assets/screenshots/editor.webp)

## The editor

The editor shows the certificate page as you design it:

- **Typing in a text**: a new or empty text opens ready to type, with the pencil (**Edit text**) pressed; press the pencil (or Esc) to move and resize the text, and press it again, click the text or press Enter to type. Group (Cmd+G) works while you type too, and deleting the last block leaves an empty text, as a post keeps an empty paragraph. An empty text shows *Block / and Field [[*. Type **/** to add a block (in an empty text it takes the text's place, and after a text with words it goes right after it) and **[[** to insert a value such as the participant's name; each list filters as you type, the arrows and Enter choose, and Escape closes it.
- **Blocks**: text, shapes, images, an SVG, the **logo**, the **signature**, the **verification block** (QR code, code and a hint), the **date of emission** and more. Texts can use values such as the participant's name, the event, the date and the hours (write a value as `[[name]]` or `[[issued_date:long]]`, **bold** as `**bold**` and *italic* as `*italic*`). The date of emission shows the date in the format of Settings → General; edit it and write another format (`d/m/Y`, `j \d\e F \d\e Y`) to change it.
- **Selecting**: click a block (inside a group it selects the group; double-click goes down a level). Shift+click selects a range, Cmd/Ctrl+click adds or removes one, and dragging a box on the page selects what it touches. Cmd+A selects all (again: the group), Esc goes back up. With several selected, Delete, Shift+Cmd+D, the arrows and dragging act on all of them, and the bar over them groups them (Group, Row, Stack, Grid) or opens the Options menu. Cmd+C, Cmd+X and Cmd+V copy, cut and paste blocks, also into another template. The **Options** menu of a block (in its toolbar and in the List) is the post editor's, with the same shortcuts: Copy, Cut, Duplicate (Shift+Cmd+D), Add before and Add after (Option+Cmd+T and Y, in the toolbar), Group (Cmd+G), Lock, Rename (Option+Cmd+R), Hide (Shift+Cmd+H) and Delete (Ctrl+Option+Z, or Backspace). On Windows and Linux use Ctrl for Cmd, Alt for Option and Shift+Alt+Z for Delete. Bring to front and Send to back are in the command palette.
- **Position**: the **Position** panel starts with one line, **Inline** and **Block**; the menu button in the corner of each field has the **anchor** of its axis (left, center or right for Inline; top, middle or bottom for Block), and the field shows the distance from it (from the center, a negative number is to the left or above). The panel's menu (the +) adds **Anchor**. **Anchor** says what a block is measured from (**Page**, **Safe** margin, or its group): **Inline** and **Block** show the position from it (from the safe margin, the position on the page minus the margin), and the file keeps the position on the page. **Fill**, in the **Layout** panel, makes the width or the height 100% of the box. Changing the anchor keeps the block where it is and writes the offset again from the new anchor, in the unit it had (a block anchored to the right stays at the right when the page changes). **Justification** and **Vertical alignment**, in the **Layout** panel's menu, **move** the block to that side of its box and keep its anchor. A block that fills has nothing to align, and one placed by a row, a stack or a grid is placed by its group. With several blocks selected, **Align** in the Options menu (⋮) aligns them to the box they make together. **Dimensions** starts with **Width** and **Height** and the chain between them (**Lock aspect ratio** / **Unlock aspect ratio**, for shapes, the QR code, drawings and signatures): locked, changing one changes the other and keeps the aspect ratio; the height of a text (Auto, Fixed, Fill), Rotation and Opacity are in its menu. Typography and Layout start empty, and a new text takes the text color of the template until you add a color.
- **Opacity** and **Rotation** go by steps (opacity by 20%, rotation by 90°). The button with the settings icon beside the label opens the field and a slider that goes by one, to type 35% or 45°; a value that is not a step opens them by itself.
- **Text size**: pick a size of the list or type your own in px (a pixel is a point here), with any decimals (12.5, 9.75); the arrows and the slider go by 0.1.
- **Colors** (the Colors section of the sidebar, always open) hold the **Theme** and the colors the certificate uses. The **Theme** is the list of colors to pick from, and **Elements** the colors the certificate uses (Text, Background, brand, lines…). None of them is fixed: each can be renamed (in Show details) and removed, a new template starts with Base and Contrast in the Theme and Text and Background in Elements, and an empty one (Clear) starts with none. The **+** adds a color (Color 1, Color 2…) and opens its name. A certificate with no colors still works: text is black and the page white. By default a certificate is light, so each color is one circle and one value (the PDF is always light). With **Settings → Certificate colors → Light and dark**, each color shows two circles, Light and Dark; click it to choose its Light and its Dark value on two tabs, from the theme or any color, or Clear (a color may have no value). Dark values you gave a color are kept when you go back to light only. A color keeps the values you gave it, so changing the theme later changes nothing already set. Without a Dark value, the Light one is used in dark mode. With Light and dark, the moon button in the section header (and the one in the top bar) previews the certificate in dark mode. A pure white background is left unpainted in the PDF, so the paper shows through. **Preview data** is also always open: change the sample values the editor shows (Participant, Event, Location and Workload, or what the Quick generator fills in its own template; a site can change the rows with the `evcert_editor_preview_fields` filter).
- **Fonts**: the plugin ships only two, called Sans-serif and Serif. Any other font is installed in WordPress (Site Editor › Styles › Typography › Fonts) and shows in the **Font** list of a text. For the PDF to use it, install it as **TrueType, OpenType or WOFF** (the Upload tab): fonts from Google Fonts are WOFF2, which shows on the page and in the editor but not in the PDF (the list says what the PDF uses instead). A template that names a font the site does not have still works, with the shipped font that stands in for it.
- A **command palette** (<kbd>⌘K</kbd>) searches the editor's actions.
- **Shortcuts** of the header, as in the post editor (their tooltips show them): <kbd>⌘Z</kbd> undo, <kbd>⇧⌘Z</kbd> redo (<kbd>Ctrl Y</kbd> on Windows and Linux), <kbd>⌘S</kbd> save, <kbd>⇧⌘,</kbd> the settings, and <kbd>⌃⌥O</kbd> the List (<kbd>Shift Alt O</kbd> on Windows and Linux).

The **signature** block draws the Settings signature (a picture or an SVG) or the one the event brings.

A **text** is words, values (tags such as the name or the date) or both: the title of the event can sit among words.

![A text that mixes words and a value: the title of the event among words, in edit mode.](../../../assets/screenshots/editor-text-tags.webp)

![Editing a drawing: its place on the page, its dimensions, its view box and the blocks inside it (its paths).](../../../assets/screenshots/editor-inner-blocks.webp)

A drawing is safe: only filled paths are kept (they are blocks inside the SVG, listed in **Content**), and the code box of **Content** takes a pasted SVG.

![The Content group of an SVG on Paste another SVG: the box takes a pasted SVG and keeps only its filled paths.](../../../assets/screenshots/editor-svg-code.webp)

An **SVG** block has its size in **Dimensions** (a side left empty is as big as the viewBox), a **View box** group (**Size**, the width and the height of the viewBox, and **Origin**, its Inline and Block, off until the group's menu turns it on) and a **Content** group with the paths. The menu of **Content** edits them as code, downloads the SVG file or removes them all. The Edit SVG dialog has the same groups.

A **text** with a height (Fixed or Fill, not Auto) has a **Content position**, the 3 × 3 matrix of the Cover block, a button of the text's toolbar: it puts the text at the top, the middle or the bottom of its box and at the left, the center or the right of it.

The icon of a block in its toolbar opens **Transform to**: an SVG becomes a signature (and back, with the default icon), and a text becomes a date of emission (and back).

## Roles

A template can be limited to roles (for example only *speaker*), so speakers get another look. The first template that applies wins, in the order of the list; the default is used for the rest.

## Moving a template

The editor can **export** a template as a file and **import** one. To move all your templates, events and certificates at once, use [Export and import](../export-and-import/).
