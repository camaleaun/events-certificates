# 0089 — Grid is out of the screens, behind a flag

**Status:** Accepted (2026-11-30).

## Context

The owner wants Grid out of the editor for now (the Row and the Stack, with the Orientation toggle, cover what is used), without losing the work: it may come back.

## Decision

- The editor does not offer Grid: not in the variation picker of a group, the Options menu (several blocks) and the List's variations. The code stays: the markup (`arrange` grid), the drawing, the PDF, the Columns control and the toolbar of a group that already is a grid keep working, and **a group that is a grid still shows as one** in the picker.
- It comes back with the **option** `evcert_editor_grid` or the **filter** of the same name (`AdminApp\grid_enabled()`, off by default); the editor reads it from `window.evcertEditor.grid` (`gridEnabled()` in `features.ts`).

## Consequences

- Nothing to migrate: a design with a grid is read and drawn as before.
