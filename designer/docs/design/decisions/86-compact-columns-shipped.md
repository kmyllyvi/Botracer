# 86. Compact columns (shipped)

Date: 2026-11-30. Kimmo: "vertical spacing between boxes is super long, generally — let's try to compact." This reverses the 2026-09-16 call (one fixed `ROW_H`, uneven gaps accepted): collapsed cards are 61-217px tall, so a 240px row left most of each row empty.

## Shipped (`index.html` only)
- `autoLayout()` is unchanged and still writes the `ROW_H` grid, because it runs where there is no DOM (import).
- `compactColumns()` re-stacks each column (cards sharing an `x`) top to bottom in the same order, by each card's measured **collapsed** height + `COMPACT_GAP` (28px). An expanded card still floats above its neighbours (decision 21) and reserves no room. It moves positions only; no undo entry of its own.
- It runs after **Tidy** (inside Tidy's undo step), after a lane change that re-arranges (decision 85), and in `loadWorkspace()` when the document is still on the untouched grid (`isGridLaid()`: every card exactly on the grid, at least one stacked). The opened case saves positions without touching `updatedAt`, so opening never reads as editing, and is redone once when web fonts finish loading (card heights change).
- A canvas someone has arranged by hand is never moved; Tidy compacts it on request.

## Verified
Golden runner 114/114. Headless Chrome: the Scrum walk seed and a 14-step imported map open compacted with no overlapping cards (collapsed shells checked pairwise), Tidy keeps it so, and a reload keeps the positions. No console errors.
