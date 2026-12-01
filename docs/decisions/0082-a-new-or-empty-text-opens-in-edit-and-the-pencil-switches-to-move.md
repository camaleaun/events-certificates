# 0082 — A new or empty text opens in edit; the pencil switches to move and resize

Status: accepted (0.71).

## Context

A new Text was selected in move and resize, and the person had to press the pencil (or Enter, or double-click) to type in it, which made no sense for a text that has nothing yet. The post editor opens a new paragraph with the caret in it, always keeps one empty paragraph, and its "/" list looks one way. This decision brings the Text close to that.

## Decision

- **New or empty opens in edit** (`opensInEdit`, `src/editor/edit-mode.ts`): a Text with no words in the language shown (a field counts as a word), that is not the date of emission (its empty value is the date in the site's format) and is not hidden in the editor. Locked is fine (a lock stops moving and removing, not the words).
- **The pencil is the switch**, and the only one: pressed while editing (label "Edit text" always), pressing it or Escape goes to move and resize; Enter, a click on the selected text, or the pencil again go back. There is no flag for "left on purpose": the automatic start happens only when a person makes a selection, never as a rule that stays true, so nothing loops.
- **Where it starts by itself:** a Text that is made (the inserter, the `add-text` command, Add before and Add after, "/" choosing Text), the Text a blank template opens with (selected, caret in it, the Settings aside closed, status still "Saved"), the one Clear and an import of a blank template leave, and an empty Text that is picked: a click without moving on the canvas (a drag moves it, so it opens on pointer up), its row in the List, a double click that goes down into a group. **Not** by duplicate, paste, undo or redo, Escape going up, Select all, nor with several selected.
- **Group while typing:** the Options menu offers Group (and Add before and Add after) in edit too, and Cmd+G works inside the text; the words typed so far are kept, in the same commit as the group (one undo, which brings back the text as it was before it was grouped).
- **Deleting the last block leaves an empty Text**, as the post editor's `ensureDefaultBlock`: only when no element is left on the sheet, in the same commit as the delete (one undo), selected and in edit mode; with other blocks left nothing is added. It is not kept on save (`withoutLoneDefault`, on the front and on the back). The List's own Delete goes through the same rule.
- **The "/" and "[[" lists are the core's autocomplete** (its popover, `role="listbox"`, `components-autocomplete__result` options and, for a block, `block-editor-autocompleters__block` with its icon), so the block editor's style sheet draws them as a post's. At most nine blocks show when nothing is typed (the core's number); a field is its name only, with no icon and no heading. `aria-autocomplete`, `aria-owns` and `aria-activedescendant` name the list and its size is said. The popover is below the caret (the core's is above, where our toolbar is).
- **A blank edit writes nothing:** `editedLanguagePatch` returns `null` for a blank edit of a text that had no words, so opening an empty text and leaving does not mark the template Unsaved.

## Consequences

- A new template, a new text and an emptied template all invite to type at once, as a post does.
- A text that is empty and picked again opens again; moving it needs the pencil off (or a drag on it when it is not selected).
