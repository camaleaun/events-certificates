# 0066 — The shipped fonts are called Sans-serif and Serif

Status: accepted (0.71).

## Context

The plugin ships two small fonts. Their real names (IBM Plex Sans and Instrument Serif) leaked into the font picker, the Export and Import and the markup. The owner wants generic names: a template that says `Sans-serif` or `Serif` is read as such on any site, and the real names belong to the credits.

## Decision

- In a design, in the font picker, in the markup (`fontFamily` slug `sans-serif` and `serif`) and in the Export and Import, the two fonts are **Sans-serif** and **Serif**. The picker's labels are the same words, translated.
- The plugin keeps its own CSS and PDF names, `CertSans` and `CertSerif` (`Fonts\internal()` and `design_name()` convert; `src/editor/fonts.ts` `CSS_NAMES`), because dompdf already defines a family `sans-serif` (Helvetica): a font-face named like that would draw the PDF in Helvetica.
- A family a design names that the site lacks is drawn by the shipped one of its kind: its own kind when it is installed, a serif by its name (`serif`, `lora`, `georgia`, `times`, `garamond`, and not `sans`) otherwise, the sans if not (`looks_serif()`, the same in TypeScript).
- The readme's credits keep the real names and the license.

## Consequences

- Nothing was shipped under the old names: no migration. The starter templates and the dev site's templates were rewritten.
