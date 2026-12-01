# 0086 — Changing the unit of a field keeps the number

**Status:** Accepted (2026-11-30). Supersedes the conversion of a radius in 0084.

## Context

Changing the unit of a field converted the value so that the thing kept its size: 50% of a corner became 3.75rem, 120 px of a width became 14.25%. The core does not: the number stays and the unit changes. The owner asked for the core's behaviour in every field with a unit, and a Fill button that sets a side to 100% could not work while the unit change converted (it changed the unit to % and left the old value in it).

## Decision

- In a field with a unit, choosing another unit keeps the number: 50% to rem is `50rem`, 120 px to % is `120%`. This holds for the **Radius** (`radiusFrom()`, the corner is cut to half the shorter side when drawn, and a `%` is kept between 0 and 50), the **Width** and **Height** (`resizeSideLen()`: the size is the one the number and the unit say), **Inline** and **Block** (`typedPatch()`, which already wrote the text) and the **font size** (`fontSizeChange()`, cut to 1 to 1000 points).
- `unitPatch()` and `radiusConvert()`, which converted, are gone, with the `SizeRow` component that nothing drew (`SIZE_UNITS` is in `size-units.ts`).
- Padding and Block spacing are px only.

## Consequences

- A width of 120 px that is changed to % becomes 120% of its box: larger than it, as in the core. The Fill button (100%) is the way to a side that fills.
- The tests of the conversions are rewritten as tests of the number that stays.
