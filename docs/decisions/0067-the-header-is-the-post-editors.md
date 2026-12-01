# 0067 — The editor's header is the post editor's

Status: accepted (0.71).

## Context

The template editor's header was measured against the post editor's (WordPress 7.1, Gutenberg 24.5): the back button was 64×64 at the edge, the buttons were 4px apart with an extra margin after the inserter, Declaration and Options were 36px, and Undo, Redo and the List showed no keyboard shortcut (the List had none).

## Decision

- Every header button is `size="compact"` (32×32) and the left side is 8px from the edge and 8px between buttons: back at 8, inserter at 48, Undo at 88, Redo at 128, List at 168, as in the post editor. The back button is called **View Templates** (the post editor's "View Pages"), has the chevron (mirrored in RTL) and its tooltip below.
- Tooltips show the shortcut as the core writes it (`src/editor/shortcuts.ts`, a pure module with tests): Undo ⌘Z, Redo ⇧⌘Z (Ctrl+Y elsewhere, and bound there), List ⌃⌥O (Shift+Alt+O elsewhere), Settings ⇧⌘,. The List shortcut and the Settings one work wherever the focus is; the keys that edit text (undo, redo, save) leave a field to the browser.
- The List shortcut goes by the key's code, never accepts Ctrl+Alt outside a Mac (AltGr), and Ctrl+Y is redo only outside a Mac (Cmd+Y is the browser's History there).
- The inserter and the List say `aria-expanded`.

## Consequences

- The screenshots of the editor were retaken. The shortcuts that the tooltips advertise are the ones the editor binds.
