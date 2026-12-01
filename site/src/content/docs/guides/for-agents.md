---
title: "Working with AI agents"
description: "Let an AI agent read, create and check certificate templates and issue certificates, through the WordPress Abilities API and MCP."
---

Everything an agent needs to **work with templates** is an **ability** of the plugin, so an assistant can read a template, create one from a design, check it, and see the result. The abilities are in the `events-certificates/` namespace and need the management capability; the full list is in [Abilities](../../reference/abilities/).

To use them from an assistant (Claude, ChatGPT, Cursor…), expose them with the WordPress [MCP Adapter](https://github.com/WordPress/mcp-adapter): every ability of the plugin is marked public to MCP. The assistant works as someone who manages the plugin.

## The loop to make a template

A template is **block markup**, the way WordPress keeps a page: HTML comments (`<!-- wp:events-certificates/certificate-text {…} /-->`) with the attributes of each block. It is what the plugin saves and what **Export** writes, and it is the only form the abilities read and write.

1. **`get-design-schema`**: how a design is written (the root block, the block of each element, the rules and an example that is a design itself), the field keys a text may use (`[[name]]`, `[[event]]`…), the fonts, the roles, the site's languages and the limits.
2. **`create-template`**, or **`import-template`**: makes a template, from Basic, from a blank one, as a copy, or from the markup the agent brings. The markup is **cleaned** as the editor's save does: what is not allowed (a block that is not ours, an attribute a block does not have, a picture outside the uploads, a path that is not filled) is dropped, and the answer says what and where.
3. **`validate-design`**: checks markup the same way without changing anything, so the agent can fix it before writing.
4. **`render-template`**: draws the template as a certificate with the preview data, in one of the site's languages, light or dark, front or declaration page, as `html`, `pdf` (an assistant can read a PDF) or `png` (only where the host has Imagick with Ghostscript).
5. **`update-template`**: changes the title, the roles or the whole markup. `dry_run` shows the result without writing, and `if_modified` stops it from overwriting a change made meanwhile, for example by someone with the editor open.
   For a small change, **`patch-template`** changes elements by their id (`set`, `insert`, `remove`, `move`) without sending the design whole: all or nothing, with the same `dry_run` and `if_modified`, and an error that says which operation failed and why.
6. **`export-template`** and **`get-template`** give the markup back: what comes out is what went in, byte for byte.

Then **`get-templates`**, **`set-template-use`**, **`move-template`**, **`trash-template`**, **`restore-template`** and **`delete-template`** (it asks for `confirm`) are what the Templates screen does.

## Example: a template from a Figma design

With Figma's MCP server and this plugin's abilities (through the MCP Adapter) both connected, this is the whole request:

> Read the certificate in this Figma link and create its template on my site.

or, shorter:

> Make a certificate template from this Figma frame: `<link>`.

What the assistant does: reads the frame and its screenshot with Figma (`get_design_context`, `get_screenshot`), reads `get-design-schema`, writes the markup of a design (page size from the frame, each text as a text block with its fields, each shape as a rectangle or ellipse block, colors as the colors of the root block), makes it with `create-template`, looks at it with `render-template`, compares it with the screenshot and corrects it with `update-template` until they match.

Things it cannot bring over by itself: pictures (they must be in the site's uploads) and fonts the site does not have (it uses the closest one and says so).

## Other requests
- "Add the volunteers' template: the same as the default one with the word *Volunteer*, for the volunteer role." (`create-template` as a copy, then `update-template`).
- "Show me how the default template looks in Spanish." (`render-template` with `locale`).
- "Issue certificates for everyone who attended the event." (`issue-certificates`).
