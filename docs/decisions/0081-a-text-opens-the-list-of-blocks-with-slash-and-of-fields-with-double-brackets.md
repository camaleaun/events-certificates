# 0081 — In a text, "/" opens the list of blocks and "[[" the list of fields

Status: accepted (0.71). 0082 makes the lists the core's autocomplete (its popover and options). Replaces the "/" and the placeholder of 0080.

## Context

0080 made "/" open the list of fields and said "Type / to choose a field". The post editor's "/" lists blocks ("Type / to choose a block"), and the owner wants that: the blocks of a certificate (the inner blocks of the draw) are what "/" lists, and the fields get a key of their own.

## Decision

- An empty text shows **"Block / and Field [["** in the editor (`textPlaceholder`, only there: the certificate never has it). The "/" and the "[[" are the keys; a translation keeps them.
- **"/"** at the start of a text, or after a space or a new line, opens the list of **blocks** (the inserter's: Text, Line, Rectangle, Ellipse, Group, Image, SVG, Logo, Date of emission, Signature, Verification), filtered by what is typed after it (`slashAt`, `matchBlocks`: titles that start with it, then titles that contain it, then the words of the block). The arrows choose, Enter or Tab take the choice, Escape closes the list and leaves the "/" (it does not open again for that "/").
- A block chosen **takes the place of the text** when the text has no words in any language and is not required nor locked against removal; the new block is in the same list and place, is selected, and a Group asks its layout. Otherwise the words typed are kept (without the "/" and what was typed after it) and the block goes **right after the text**, in the same list (`slashOutcome`). Choosing Text puts the editing in the new Text. It is one commit, one undo. The post editor's "/" works in an empty paragraph only and always replaces; opening it in a text with words is ours.
- What a group cannot hold (Verification, the signature slot, a group too deep) is not offered inside one, and no block is offered to go after a text when the template is at its limit of elements (a block that replaces an empty text adds none).
- **"[["** anywhere in a text (`fieldsAt`) opens the list of **fields**, filtered by what is typed after it (`matchFields`); choosing one replaces the "[[" and what was typed with the field. A space, a "]" or a ":" closes it: a field typed by hand (`[[name]]`) is text, as it always was. Escape closes it and it does not open again for that "[[". The toolbar's "Insert a field" stays.
- The text of a date format (the date of emission) has no list: a "/" there is a date separator.

## Consequences

- A blank template invites to type a "/" for a block or a "[[" for a value, as a post invites to type "/".
- Enter takes the choice while a list is open: to break a line right after a "[[" or a "/", Escape first.
