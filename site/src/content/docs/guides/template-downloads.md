---
title: "Templates to download"
description: "Four ready-made certificate templates to download and import: Basic, Meetup WordPress, WordCamp Brasil 2026 and WordPress Campus Connect, with a PDF and pictures of each."
---

Four templates made with the editor and exported by the plugin, ready to import. The **template file** (`.html`) is a file of blocks (see [Template files and blocks](../template-files/)): the same file the editor's **Export** writes. The PDF and the pictures show how each one is drawn, with its preview data. The picture is shown in the best format the browser can read (AVIF, then WebP, then PNG).

### Basic

What a new site starts with: a clean certificate for any event, with the verification block.

<picture>
<source srcset="../../../templates/certificate.basic.avif" type="image/avif">
<source srcset="../../../templates/certificate.basic.webp" type="image/webp">
<img src="../../../templates/certificate.basic.png" alt="The Basic certificate template" width="1170" height="827" loading="lazy">
</picture>

Download: [template file (.html)](../../../templates/certificate.basic.html) · [PDF](../../../templates/certificate.basic.pdf) · [PNG](../../../templates/certificate.basic.png) · [JPG](../../../templates/certificate.basic.jpg) · [WebP](../../../templates/certificate.basic.webp) · [AVIF](../../../templates/certificate.basic.avif)

### Meetup WordPress

The starter for Meetup: a band along the side and the details of the event.

<picture>
<source srcset="../../../templates/certificate.meetup-wordpress.avif" type="image/avif">
<source srcset="../../../templates/certificate.meetup-wordpress.webp" type="image/webp">
<img src="../../../templates/certificate.meetup-wordpress.png" alt="The Meetup WordPress certificate template" width="1170" height="827" loading="lazy">
</picture>

Download: [template file (.html)](../../../templates/certificate.meetup-wordpress.html) · [PDF](../../../templates/certificate.meetup-wordpress.pdf) · [PNG](../../../templates/certificate.meetup-wordpress.png) · [JPG](../../../templates/certificate.meetup-wordpress.jpg) · [WebP](../../../templates/certificate.meetup-wordpress.webp) · [AVIF](../../../templates/certificate.meetup-wordpress.avif)

### WordCamp Brasil 2026

The template for the wcbr26 site: no verification block, the place of the signature left empty.

<picture>
<source srcset="../../../templates/certificate.wordcamp-brasil-2026.avif" type="image/avif">
<source srcset="../../../templates/certificate.wordcamp-brasil-2026.webp" type="image/webp">
<img src="../../../templates/certificate.wordcamp-brasil-2026.png" alt="The WordCamp Brasil 2026 certificate template" width="1170" height="827" loading="lazy">
</picture>

Download: [template file (.html)](../../../templates/certificate.wordcamp-brasil-2026.html) · [PDF](../../../templates/certificate.wordcamp-brasil-2026.pdf) · [PNG](../../../templates/certificate.wordcamp-brasil-2026.png) · [JPG](../../../templates/certificate.wordcamp-brasil-2026.jpg) · [WebP](../../../templates/certificate.wordcamp-brasil-2026.webp) · [AVIF](../../../templates/certificate.wordcamp-brasil-2026.avif)

### WordPress Campus Connect

With the drawn signature of its coordinator.

<picture>
<source srcset="../../../templates/certificate.wordpress-campus-connect.avif" type="image/avif">
<source srcset="../../../templates/certificate.wordpress-campus-connect.webp" type="image/webp">
<img src="../../../templates/certificate.wordpress-campus-connect.png" alt="The WordPress Campus Connect certificate template" width="1170" height="827" loading="lazy">
</picture>

Download: [template file (.html)](../../../templates/certificate.wordpress-campus-connect.html) · [PDF](../../../templates/certificate.wordpress-campus-connect.pdf) · [PNG](../../../templates/certificate.wordpress-campus-connect.png) · [JPG](../../../templates/certificate.wordpress-campus-connect.jpg) · [WebP](../../../templates/certificate.wordpress-campus-connect.webp) · [AVIF](../../../templates/certificate.wordpress-campus-connect.avif)

## How to use one

1. Download the template file (in the browser: right click the link, *Save link as*).
2. In the template editor open **Options** and choose **Import…**, then pick the file. The template is yours to change; save it.
3. Or, for an AI assistant, give the file to the `import-template` ability (see [Working with AI agents](../for-agents/)).

## About these files

- The logos are drawings (SVG paths) inside the file, so nothing has to be uploaded. The fonts are named in the file (Inter and Lora): a site that does not have them uses the nearest one.
- The texts are in Portuguese in the last two, with fields (`[name]`, `[event]`, `[location]`…) that the plugin fills for each person.
- The files are made by the plugin itself (`bin/gallery.php`) and checked by its tests: when the export changes they are written again, and the PDFs and pictures with them (`node scripts/templates.mjs`). An agent that makes each template through the abilities, from the file or from its design as JSON, gets the same page, pixel for pixel.
