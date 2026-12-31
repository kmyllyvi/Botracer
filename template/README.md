# template/

The installer's part catalogue, every version, as data. An installed harness's dashboard starts
from these two files.

- [`harness/dashboard/map.json`](harness/dashboard/map.json): every part the installer plans, in
  lanes (intent, build, verify, run as columns; learn as the `bottom` row under them all). Each part has a `version` (v1, v2, v3), a `when` (the fact
  about the project that makes an install get it), `who` does the work (person, agent, machine),
  a `plain` sentence for a first-time reader, a technical `what`, the files it's installed as, and
  the KPIs that watch it. The `intro`, `who` and `laneNotes` at the top are the page's *how to
  read this*. Journeys are the main workflows through the parts, each with the version it arrives in.
- [`harness/dashboard/kpis.json`](harness/dashboard/kpis.json): the KPI catalogue. v1's 20 match
  INSTALL.md Step 2.5's table; Botracer's dashboard goes red if they differ. v2 and v3 KPIs are
  planned, and their targets are provisional.

## The scripts an install copies

[`harness/bin/`](harness/bin/) holds the page scripts the installer copies into an install as
they are (`INSTALL.md` Step 2.5 and G10): `dashboard.mjs` (Health + Plan or Sprint), `page.mjs`,
`sprint.mjs`, `sprint-tab.mjs` with the KPI dashboard card; `checklog.mjs` and `effort.mjs` with every install
(its `check.mjs` logs each run; agent and person time, G2); `report.mjs` and `weekly.mjs` with
the weekly report card. They are the same files Botracer runs on itself: change them in
`harness/bin/`, then copy them here; `check.mjs` is red while the two differ.

## The versions

- **v1**: the MVP. Greenfield commit zero plus the loop: people confirm intent, the machines gate
  build and run. Specified in [`plugin/v0/INSTALL.md`](../plugin/v0/INSTALL.md).
- **v2**: brownfield on a real bed, intent from where people already talk (chat, meetings, a
  Workflow Designer map), and model steps at volume. Test bed 2 needs it.
- **v3**: only when a real engagement asks for it. Covers other surfaces than code, agents that
  watch the run, and autonomy that is earned and given back.

The v2 and v3 assignments are a first cut (2026-10-03) for Kimmo to move.

## Adapting it to a project

1. **Version.** Keep the parts and journeys of the install's version and lower; drop the rest.
2. **When.** A part whose `when` holds keeps its `files`. A part whose `when` doesn't hold stays,
   with `files: []` and a `why` (*no model call yet: the AI replies step brings it*). The page
   then shows it as *not installed*, with the reason.
3. **Words.** Rewrite `intro`, `plain`, `what` and the journey steps in the project's words: its name, the owner's
   name, its steps. Drop `version` and `when`.
4. **KPIs.** Copy the version's KPIs to `harness/dashboard/kpis.json`. Turn off the ones the level
   doesn't need, each with a `why`. The owner tunes the targets.

`measure.mjs` and `dashboard.mjs` then read them as INSTALL.md Step 2.5 says. Today the installer
writes both files from the spec. Making it read this catalogue instead is open; see
`tasks/todo.md`.

## Botracer's own page

`node dashboard/build.mjs` writes `dashboard/index.html` (gitignored), Botracer's dashboard for
itself. It shows the same map with every version, plus how far Botracer has got on each part. That
progress is measured, not asserted:

- **specified:** the part's strings in [`dashboard/sources.json`](../dashboard/sources.json) all
  appear in INSTALL.md.
- **sim-checked:** its sim checks passed in each fixture's latest batch, read from the run's
  `grade.json` while the sim output folder still holds it.
- **red:** one of its checks failed in that latest batch.
- **planned:** none of the above.

Parked items (IP) are left out of the catalogue on purpose.
