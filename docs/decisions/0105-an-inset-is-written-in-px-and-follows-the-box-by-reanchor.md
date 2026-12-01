# 0105 — An inset is written in px and follows the box when it is reanchored

Status: accepted. Changes the size of 0096 (draw 0.49, its ADR 0022).

## Decision

An inset's size is the box less the start twice, written in px (`{"mode":"inset","start":"16px"}`, `width: "809.89px"`), never a `calc()`. It no longer follows its box by itself: `reanchorAxis()` (tree.ts) writes it again whenever the page, the safe margin or the group it is measured from changes size, as it already did for the center and the end. Templates saved with a calc() were converted once (the size as it resolved) after a backup.
