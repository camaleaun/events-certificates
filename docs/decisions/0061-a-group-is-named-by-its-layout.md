# 0061 — A group is named by its layout

Status: accepted (2026-11-28). Builds on 0053 (the group element) and 0060.

## Context

A group is a Group, a Row, a Stack or a Grid by its layout. The layers, the toolbar and the Inspector showed "Group" for all of them, with the core's Group icon, because every group was made with the
name `Group` and the icon followed the type. Switching the layout wrote only `arrange`, so the name and the icon never followed it, and a group named "Row" would have been written in the file as if the
owner had named it (the default name was by type only).

## Decision

- **A group has no name until the owner writes one.** It is made with none, and `unnameDefaults()` (`src/editor/group-name.ts`) takes the stock name off the groups of a template when it is read
  (they were all made with `Group`).
- The layers, the toolbar and the Inspector show `groupLabel()`: the name, or the default of the layout (Group, Row, Stack, Grid) in the admin's language. The icon follows the layout
  (`groupIconOf()` in `icons.tsx`); in the layers it is the block's variation (`registerBlockVariation` with an `isActive` function in `blocks.tsx`).
- **Changing the layout** (`withLayout()`, used by `update()` in `Editor.tsx`) takes off the name the group had when it is the default of the layout it leaves, and keeps one the owner wrote.
- The file says the same (camaleaun/draw 0.28, decision 0003 there): the default name of a group is by its layout, so a Row called Row says no name, and a Row called Header does.
- The copy of a group with no name has none (`duplicateEls`).

## Consequences

- A group the owner called "Group" that is a Row or a Stack is read as unnamed: it shows "Row" or "Stack". The two cannot be told apart in a template written before this.
