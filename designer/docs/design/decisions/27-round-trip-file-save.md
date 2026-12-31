# 27 — Round-trip a pipeline file in place (BL-009)

**Date:** 2026-09-17
**Built from:** `backlog.md` → BL-009 ("Round-trip a pipeline file in place"), no design artifact
needed per that entry's own "Source of truth: none needed — this is a packaging fix, not a
contract or cost change."

## Spike (required before any implementation)

BL-009's risk: the File System Access API is Chromium-only and may be unavailable on `file://`
pages — this tool's primary way of running.

Tested against a real Chrome 152.0.7977.83 binary (`/Applications/Google Chrome.app`), loading a
plain `file:///...` page (not this app yet — an isolated probe page) via headless Chrome
(`--dump-dom`, since the File System Access dialog can't be driven by CDP, but feature detection
and the write path don't need the dialog):

- `window.isSecureContext` → `true` on a `file://` page.
- `typeof window.showOpenFilePicker` → `"function"`.
- `FileSystemFileHandle.prototype.createWritable` → present.
- A full write/read round trip through `FileSystemFileHandle.createWritable()` →
  `writable.write()` → `writable.close()` → `handle.getFile()` → `file.text()`, run against the
  browser's Origin Private File System (which exercises the identical handle-write code path Save
  uses, without needing the native picker dialog headless Chrome can't drive), returned the
  written bytes back unchanged.

Conclusion: the API is available and functional on `file://` in this browser. Spike passes —
proceeding to implement, scoped exactly as BL-009 describes.

## What shipped

- `index.html`: `btnImport` now tries `window.showOpenFilePicker()` first (types filtered to
  `application/json`), keeping the returned `FileSystemFileHandle`. Any failure (API absent, or
  the call rejects for a reason other than the user cancelling) falls back to the original
  `<input type="file">` path (`fileImport`) unchanged — Import keeps working everywhere it did
  before.
- A new session-only, in-memory map `fileHandles` (pipelineId → `{ handle, fileName }`), same
  shape/lifetime convention as `migrationNotes` — never persisted, never part of the pipeline
  document or `localStorage`. A handle can't survive a reload without IndexedDB handle storage,
  which is explicitly out of scope; on reload the map is empty and Save is hidden again, which is
  the expected, documented behaviour (BL-009 scope item 2).
- A handle is attached to `fileHandles[currentId]` only when the import was a single pipeline (not
  a batch) — a multi-pipeline file has no one file a single pipeline's Save should write back to,
  and multi-pipeline files are explicitly out of scope for Save.
- A new **Save** button next to Export, hidden unless the current pipeline has an entry in
  `fileHandles`. Save calls `pipelineDoc()` — the same single source of the export shape Export
  and Copy already use — and writes it via `handle.createWritable()` → `write()` → `close()`.
  Export is untouched and still always downloads a fresh copy.
- A small `#openFileName` label in the topbar shows the open file's name whenever a handle exists,
  so "which document am I editing" is answerable, per BL-009 scope item 3.
- `updateFileHandleUI()` is called from `loadWorkspace()` (covers switching pipelines, New,
  Duplicate, Delete) so Save/the filename always reflect whichever pipeline is actually open;
  deleting a pipeline also drops its `fileHandles` entry.

## What was deferred (explicitly, per BL-009's own "Out of scope")

- Any auto-save, file watching, or syncing.
- Multi-pipeline files getting a Save target (a file with several pipelines imports fine, same as
  before, but never attaches a handle).
- Persisting the handle across reloads (would need IndexedDB handle storage — a bigger piece of
  machinery than this crawl-sized fix calls for).
- A backend of any kind — none was needed or considered.

## Verification

- `node --check` on the extracted inline `<script>` — passes.
- Loaded the modified `index.html` in headless Chrome (`--dump-dom`): `#btnSave` and
  `#openFileName` both render with `hidden` as expected on first load (no pipeline has a handle
  yet); no `Uncaught`/`TypeError`/`ReferenceError`/`SyntaxError` in the browser's own console log.
- Could not drive the native file-picker dialog itself headlessly (CDP has no hook for OS-level
  file dialogs used by `showOpenFilePicker`), so the full "pick a real file → edit → Save → read
  the file back changed" loop was not exercised end-to-end inside this session. The write
  mechanics it depends on (`createWritable`/`write`/`close`) were verified directly (see Spike),
  and the button-wiring/state logic was verified by reading the code and confirming syntax +
  render state above. Recommend Kimmo do one manual pass (Import a real file, edit, Save, check
  the file on disk) before relying on this day to day.
