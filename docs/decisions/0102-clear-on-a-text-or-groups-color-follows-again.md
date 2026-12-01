# 0102 — Clear on the color of a text or a group gives it back to what it follows

Status: accepted. Follows 0077 and 0090 (a default is never written).

## Decision

Clear in the Color item of Typography removes the color (it writes nothing) instead of writing the text color (`$text`). A text in a group follows the group's color again, a group follows its own group, and one on the page has the template's text color, as the menu reset does: Clear and the reset are the same.
