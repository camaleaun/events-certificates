# 0070 — The paths of an svg are inner blocks in the file

Status: accepted (0.71). It replaces the paths half of 0047.

## Context

0047 made an SVG one block with its paths in a `paths` attribute. The Draw plugin, and the owner, want the file to say each path as a block (`draw/svg-path`), while the certificate editor keeps showing one SVG block (not a node for each path).

## Decision

- In the file the paths of a `certificate-svg` block are inner blocks `draw/svg-path` with `d`, `fill` and `rule` (camaleaun/draw 0.34, its ADR 0007); the dialect option `paths` is `'inner'` (`block_options()`, `src/editor/dialect.ts`). A stroke is not written: strokes are not drawn yet.
- In memory the editor still holds one svg element with its `paths`; only the file has the inner blocks. The List shows one SVG.
- Nothing was shipped with the attribute (0.71 is the first version): there is no migration. The templates that the project keeps (the shipped designs, the downloads, the dev site's) were rewritten once by a script that is not shipped.

## Consequences

- Export, Import, the abilities and the downloadable templates carry `wp:draw/svg-path` blocks; the cleaner drops the attributes a path does not have.
