# 87. The designer inside the Botracer app, designs in `project.botracer` (shipped)

Date: 2026-11-30. From: `loop/QUESTIONS.md` Q57. Kimmo: "next steps so that Botracer can be used generally from a repo where the tool is installed — put the designer into the installer app bundle and lose the html path"; then "one `project.botracer` file that includes everything ... separate json config files can still coexist"; "the demo is always separate from the app"; "just start now". Tech choices are Claude's ("you decide all tech", 2026-11-24).

## Why the designs had to leave the browser
The app's Mac window starts its server on a new port at every launch, so browser storage there is a new, empty origin each time: designs kept in `localStorage` would be gone at the next launch. And agents, hooks and git can't read browser storage (the MCP bullet in `AGENTS.md`). So in the app the repo holds the designs, and the page is the view (Q55).

## The rule
- **One source, two ways to run.** `index.html` stays one file with no build step. The app serves it for one repo (`GET /designer?path=`), with `window.BOTRACER` put ahead of the page's script; opened from `file://` it is the demo, on browser storage, unchanged. Nothing may make the page need the server.
- **One project file:** `project.botracer` at the repo root, JSON, pretty-printed:
  `{ format: "botracer-project/1", project, botracer: { install, createdWith }, legend, services, workflows }`.
  `install` points at `harness/choices.json` when there is one; the install's files are not copied (hooks, CI and the scripts read them without the app, and an upgrade rewrites them). `workflows` are the designer's stored documents (the export's fields plus `id` and `updatedAt`), in the designer's order. Export, Import and the handed-over `plan.json` are unchanged: Export still writes `gate-and-ledger/v3`.
- **The owner owns the file.** Upgrades never read or write it (`docs/UPDATE-CHANNEL.md`). Opening a project writes nothing; the first edit does.
- **Saved whole, never over someone else's change.** About 400ms after the last change the page posts the whole file with the hash it read; the server writes through a temp file and a rename, or refuses when the file changed on disk since. An idle page whose file changed (an agent, a `git checkout`) reloads on focus; a page with edits gets a bar: *Load the file* or *Keep mine*. A file that can't be read is never written over; the bar says what is wrong.
- **No examples in an owner's file.** The Scrum seeds are the demo's; an empty project opens one blank workflow named after the repo.
- **Not the leave-single-file trigger.** The server checks only the format line, ids and node lists; `validatePipeline` and every figure stay in the page.

## Shipped
- `index.html`: `APP` from `window.BOTRACER`; `loadFromStorage()` → `appLoad()`, `saveStore()`/`saveSvcStore()` → `appScheduleSave()`, `appFlush()`, `appCheckDisk()`, `appBar()`, `appStart()` (exposes `window.botracerFlush`); seed passes skipped in app mode. Nothing else changes.
- `plugin/app/lib.mjs`: `readProject()`, `saveProject()`, `designerPage()`; `server.mjs`: the page route and `POST /api/designer/state|save` (32 MB body limit for the save).
- `plugin/app/index.html`: Home → **Workflows** tab. The designer is one frame outside the redrawn page, laid over the tab's slot, so a redraw (a chat turn, a tab) never reloads it; other tabs hide it; leaving the project saves what is pending, then closes it.

## Verified
`plugin/app/test/run.mjs` W1-W8 (read, served page, first save, conflict, keep mine, bad lists, broken file never written over). `plugin/app/test/e2e.mjs` D1-D8, real server, headless Chrome, real folders: the tab shows the designer and opening writes nothing; a paste lands in `project.botracer`; a tab change keeps the frame; a change on disk is read again on focus; an edit after a change on disk is not written over it and *Keep mine* writes it; an edit just before leaving is saved; only `project.botracer` is new in the repo. Golden runner 114/114 on the served page and 114/114 with `--file`.

## Next
Explain inside the designer (a step or the whole workflow, sent to the app's chat over `postMessage`). The packaged Mac app must carry `designer/index.html` (it sits outside `plugin/app/`). The Home header takes room above the canvas on a small window; tighten it if it gets in the way.
