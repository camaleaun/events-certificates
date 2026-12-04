---
title: "Template files and blocks"
description: "A template is made of blocks: what the file of a template looks like, how to export, import and clear one."
---

A **template** is kept as **blocks**, the way WordPress keeps a page: one block for the certificate, and inside it a block for each rectangle, ellipse, line, shape, picture, text, QR code and verification part. What you see on the canvas is those blocks, and the **List** panel is the block editor's own List View.

## Export, import and clear

In the template editor, the **Options** menu (the three dots) has:

- **Export** downloads the template as `certificate.<name>.html`, a file of blocks. The name is the template's title made into a slug: *Basic* is `certificate.basic.html`.
- **Import…** replaces the whole template with a file of blocks, such as one exported here. A file of any other kind is refused, and nothing is saved until you click **Save**.
- **Restore the Basic design** puts the Basic template back.
- **Clear** empties the template: the page, the Background and Text colors and the palette Base and Contrast stay, and nothing else. Nothing in a template is required, not even the name.

Each of these is one step of the history, so **Undo** takes it back.

The **Export** screens of Certificates, Events and the rest also write each template as blocks, inside the file (a JSON, or a ZIP with the fonts and the pictures).

## What the file looks like

```html
<!-- wp:events-certificates/certificate {"page":{"width":"297mm","height":"210mm","backgroundColor":"$background","safe":"10mm"}} -->
	<!-- wp:events-certificates/certificate-rect {"inline":{"start":"0px","width":"841px"},"block":{"start":"0px","height":"40px"},"style":{"color":{"background":"var:preset|color|primary"}}} /-->
	<!-- wp:events-certificates/certificate-text {"inline":{"start":"40px","width":"300px"},"block":{"start":"80px","height":"30px"},"text":"Dear [[name]], **welcome**","fontFamily":"inter","style":{"typography":{"align":{"text":"center"},"fontSize":"13px"},"color":{"text":"var:preset|color|text"}}} /-->
	<!-- wp:events-certificates/certificate-svg {"metadata":{"name":"Seal"},"inline":{"start":"600px","width":"120px"},"block":{"start":"480px","height":"44px"},"viewBox":"0 0 120 44"} -->
		<!-- wp:draw/svg-path {"d":"M0 0L10 10Z","fill":"var:preset|color|text"} /-->
	<!-- /wp:events-certificates/certificate-svg -->
<!-- /wp:events-certificates/certificate -->
```

- A block says its place, its size and its anchor in two objects, `inline` and `block` (`start`, the start edge from the start of the page, its safe margin or the group, `width` or `height`, and `mode`: `start`, `center`, `end` or `inset`, only a label of how an editor shows the offset; an `inset` is the same distance from both edges, its `start` is that distance and its size is `calc(100% - twice it)`; a block that fills is `100%`), and `reference` (`safe`, `parent`; `page` is the default). **What is the default is not written**: a text of 16px, line height 1.5, weight 400 and the serif font (a text with no `fontFamily`) says none of them, nor does a block say `mode` start, a distance of 0px or `reference` page. The ends of a line are `inline1`, `block1`, `inline2` and `block2`. `verticalAlign` (`center` or `bottom`; top is the default) is `style.typography.align.vertical`, next to `style.typography.align.text`.
- The page has lengths with their unit and no version: its size is in the unit that makes it round (`297mm` by `210mm` for an A4, `11in` by `8.5in` for a letter), and the safe margin is in millimeters (by default).
- An empty template is only its page (`{"page":{"width":"297mm","height":"210mm"}}`): no colors, no theme. A group says no `id` (it is made again by position when the file is read); a block that means something, such as the signature, keeps its own. The **preview data** of the Certificate tab travel in the `sample` attribute of the certificate block.
- A block says its look with the attributes a core block says: `style.typography` (`fontSize`, `fontWeight`, `lineHeight`, `letterSpacing`, `align` (`{ text, vertical }`), `textTransform`), `style.color` (`text`, `background`), `style.border`, `style.spacing`, `fontFamily` (the slug of a font this site has, such as `inter`; the name as it is for any other), `lock`, and `metadata.name`. Every length has its unit (`"13px"`, `"4.4mm"`); a file that has plain numbers (points) is still read. A drawing's `viewBox` is its own units. A block has no `anchor` (its id) unless the id means something (`title`, a label and its value). Colors are a preset of the template (`var:preset|color|primary`).
- Every shape is a block of this plugin (`certificate-rect`, `certificate-text`, `certificate-svg`, `certificate-group`…). The date of emission is `certificate-date-of-emission`: with no `text` it shows the date in the site's date format, and `"text":"d/m/Y"` is the format it is shown in (the letters of Settings → General; a backslash is written twice in the file). A drawing (SVG) is one block with its filled paths as inner blocks (`draw/svg-path`, with `d`, `fill` and `rule`): no SVG code is kept. Only `<path d="…">` elements are read and only their fill is drawn: strokes are not drawn yet, and shapes, text and strokes must be converted to filled paths first.
- What a file may not have is left out when it is saved or imported: other kinds of block, attributes a block does not have, pictures that are not in this site's Media Library, paths that are not made of commands and numbers. This is the same cleaning as for any template.

## Where the code lives

The reading, writing and cleaning of these blocks is the [`camaleaun/draw`](https://github.com/camaleaun/draw) library (Composer and TypeScript), and the shapes are also a plugin of their own, *Draw*, that draws them as SVG on any page. The PDF is only this plugin's: the library and the Draw plugin make SVG and nothing else.

## A template with its pictures and fonts

The `.html` file carries the name of a font and the address of a picture, not the files. When the saved template uses pictures from the Media Library or fonts installed in WordPress, the editor's Options menu (and the command palette) also offers **Export with its files (.zip)**: the ZIP has the template, its pictures and its fonts. Importing the ZIP (Certificates › Import, or `events-certificates/import-template` with the `zip`) brings the pictures into the Media Library and keeps the fonts with the plugin (in `uploads/events-certificates/fonts`). A font family the site does not have is never downloaded for you: the import tells you which ones are missing, and the certificate is drawn with the Sans-serif or the Serif until you install them in the Font Library.

## The same in the command palette

Everything the editor's screen does has a command in the palette (<kbd>⌘K</kbd> or <kbd>Ctrl K</kbd>): add a block, align, order, Export, Export with its files, Import, Clear, Restore, the view and the languages. On the other screens of the plugin the palette goes to a screen, starts a new template or opens the search of the templates.
