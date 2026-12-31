# App practice install: quote-shop (existing code), 2026-11-28

Run through the app's own functions (plugin/app/install.mjs) on a copy of sim/fixtures/single-file/target, choices from the app (Essentials + Alerts + Weekly report), every owner question answered "I don't know". INSTALL.md at 71d07f0. 12 min, $4.21. Installed, not yet proven; 30 of 30 seeded breaks caught; left uncommitted (the owner said "I don't know" to the commit). The six page scripts were copied byte for byte, installedWith was written, and the dashboard (Health + Plan) and weekly page built. Two fixes came out of it, both in the next commit: G8's top-level "# Decide" sections, and report.mjs outside git.

## The run's own gap log

- [run] INSTALL.md says the gap log goes to plugin/v0/runs/, but the app run may write only in the repo | app prompt should name where the gap log goes | installer
- [Step 0] choices.json: setup.level "1" but workflow off with why "level 1: you hand items over yourself" (that is level 0's wording) | app should write level 0, or tick workflow | installer (app)
- [Step 0] setup has no hook / AGENTS.md block / agent tool / worst break / commit permission answers; asked here, every one "I don't know" | app's setup should ask them, or the playbook should say which a headless install may skip | installer
- [G10] alerts card on for a file:// single-file page whose AGENTS.md forbids more files: src/ops/ can't be written | brownfield G10 needs a "no seam possible" path | installer
- [Step 2.5] report.mjs (template) crashes outside a git repo (git log throws) | catch and print "no git" | installer template
- [G3] the brownfield worst-break guard has no test runner (no package.json); used confirmed cases with "guards": "worst-S1" | say what a worst test is on a no-package target | installer
- [Step 6] the owner answered "I don't know" to the commit question; left uncommitted | the playbook has no default for this | installer
- [shell] bash commands containing the literal text --no-verify are refused, even in a replace string; edited files with Edit instead | none | n/a
