# 0076 — A block says its axes in `inline` and `block`

Status: accepted (0.71, camaleaun/draw 0.40; its decision 0010). The first version of the format: there is no reader for the names it replaces.

## Decision

- A block of the template says its position, its size and its anchor in two objects: **`inline`** (`start`, `width`, `mode`, `modeStart`, `modeEnd`) and **`block`** (`start`, `height`, `mode`, `modeStart`, `modeEnd`), and a **`reference`** at the top (`page`, `safe`, `parent`). `inlineStart`, `blockStart`, `width`, `height` and `layout` (`horizontal`, `vertical`, `reference`) are no more; the two ends of a line are `inline1`, `block1`, `inline2` and `block2`.
- The editor's model does not change (`x`, `y`, `w`, `h`, `layout`, `x1`…): only the file does. `style` stays (`style.typography`, `style.color`, `style.border`…); `verticalAlign` is `style.typography.verticalAlign`.
- The four templates the plugin offers (Basic, Meetup WordPress, WordCamp Brasil 2026, WordPress Campus Connect), the starting designs (`templates/designs/*.html`) and the designs of the development site were converted once by a script that is not shipped.
- The Line's Position fields say **Inline** and **Block**.

## Consequences

- A stale box is not written next to an anchor that stretches nor for the height of a text that is as tall as its lines (Auto), so those blocks no longer repeat what the anchor says.
- The abilities (`get-design-schema`, `update-template`, `patch-template`) speak the same names; the guide of the template files shows them.
