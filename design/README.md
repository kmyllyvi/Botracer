# Design

One design direction for the whole product: **Botracer**, in three parts, **Work**, **Install**
and **Design** *(Kimmo, 2026-12-31; two halves until then)*. They look like one thing.
The lockup is the yellow mark, "Botracer", and under it "Designer" or "Installer" *(Kimmo, 2026-11-13; refines ONE-REPO R2: the
shared design sits at the root, not under `designer/`)*. Work is a tab in the Installer app and has no lockup so far.

| Folder | What |
|---|---|
| [`direction-a/`](direction-a/README.md) | The shared look, Direction A "Swiss signage": the rules every part follows |
| [`designer/`](designer/README.md) | Workflow Designer's views drawn in that look: canvas, Tools, Analysis, Compare, expanded card |
| [`installer/`](installer/README.md) | The install wizard: stages 3–4 on one page, module tiles |
| [`concept/`](concept/README.md) | **Signage**: the same look written project-neutral, for any project visualisation (tokens, two colour grammars, 8 patterns, paste-in CSS) |
| `pitch/` | A one-page pitch built from all the screens above, with the value proposition (HTML, not in Doop) |

## Where the source is

Designs are made in **Doop** through its MCP *(Kimmo, 2026-11-13; Paper before that)*. Canvas
`2Wn5inu0zd`:

| Doop page | Exported to |
|---|---|
| "A — Swiss signage (from Paper)" | `designer/` |
| "Botracer installer" (frame "Installer · Pick modules and parts (1440)") | `installer/` |
| "X-check · Design draft" frame | not exported yet |
| "Concept — Signage (reusable)" (frame "Signage · Concept sheet (1440)"), plus the canvas tokens and the `signage` style guide | `concept/` |

Doop holds the editable source; this folder holds PNG exports and a README per design, so the
design can be read from git. After a design changes in Doop, re-export its PNGs and update its
README in the same commit.

## What lives elsewhere

- **Workflow Designer's UX specs and decisions** stay in `designer/docs/design/` (`ux/`,
  `decisions/`). They describe how the designer behaves, not the shared look.
- **The installer's UX rules** are in `docs/WIZARD.md` and `docs/INSTALL-PICKER.md`.
- **Design ticket ideas** not drawn yet are in `backlog.md` → *Design ticket ideas*.

## Who writes here

Any agent doing design work, the designer's belle included (an exception to "the designer agents
write only under `designer/`"). Product code never lives here.
