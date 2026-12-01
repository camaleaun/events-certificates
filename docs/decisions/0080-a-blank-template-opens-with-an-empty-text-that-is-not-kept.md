# 0080 — A blank template opens with an empty Text that is not kept

Status: accepted (0.71). 0082 makes that Text open in edit and brings it back when the last block is deleted. Its placeholder and its "/" (the list of fields) are replaced by 0081: "/" opens the list of blocks and "[[" that of fields.

## Context

The post editor opens a new post with an empty paragraph, ready to type in, and does not save it when it stays empty (a lone unmodified default block is not serialized). A blank template opened with nothing, and the editor showed an empty canvas with no hint of where to begin. The paragraph also says "Type / to choose a block".

## Decision

- A design with no elements, when the editor loads it, is cleared or is imported, gets one empty Text (`seedBlank`, `src/editor/default-text.ts`). It opens as saved: the Text is not an undo step.
- Save, Export and Preview leave out a Text that is the only element and is as the editor made it (`isUnmodifiedDefault`: no words, slot, style, lock or variants; its box and its name `Text` are no change). The server is unchanged: it never has the Text, and its ZIP reads what was saved.
- An empty text shows "Type / to choose a field" in the editor only (`textPlaceholder`): the certificate never has it.
- In a text, "/" at the start or after a space opens the list of fields (`slashAt`, `matchFields` of `src/editor/slash.ts`): what is typed after it filters the list, the arrows choose, Enter or Tab replace the "/" and what was typed by the field, Escape closes it and leaves the "/". The text of a date format has no list (a field there is only text).

## Consequences

- A template with one text that the person emptied again is saved as an empty template, as the post editor does with its paragraph.
