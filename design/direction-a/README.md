# Direction A — Swiss signage (the shared look)

The look every part of the product uses. Drawn in Doop (canvas `2Wn5inu0zd`), rebuilt there from
Paper direction A, and first shipped in Workflow Designer on 2026-11-11
([decision 74](../../designer/docs/design/decisions/74-direction-a-reskin-shipped.md)).

## The rules

- Square corners, 2px ink borders on primary surfaces, no soft shadows.
- 11px uppercase captions; mono for money and numbers.
- Fonts: Inter Tight (400–800) and IBM Plex Mono.
- Colour tokens: `--ink`, `--rule`, `--lane`, `--yellow`, `--cobalt`, `--orange`, `--green`, `--hl`.
- Who does the work, by colour: agent cobalt, human orange, tool or script green, file or
  trigger/output ink. Yellow is the one accent: the current stage, the main action, a needed mark.

## Where it is implemented

Only Workflow Designer so far: the marked "Direction A" blocks at the end of the `<style>` in
`designer/index.html` (decisions 74 and 75). The installer has no UI yet; its drawn page
([`../installer/`](../installer/README.md)) uses the same rules.

## Examples

- [`../designer/`](../designer/README.md): Workflow Designer's views.
- [`../installer/`](../installer/README.md): the install wizard.
