# The anomaly log, to try in another repo

Two skills and a person, for weak signals in how a team works and how customers behave. Not an
error log. Design and rules: `harness/playbooks/anomaly-logger.md`, `anomaly-finder.md`,
`harness/ANOMALIES.md`.

```bash
node harness/bin/export-anomaly.mjs /path/to/the/other/repo
```

It copies two scripts and two playbooks, writes the two Claude Code skills to `.claude/skills/`, a
sources file with everything off but git, and an empty log. It never overwrites a file that is
there, and carries nothing from this repo's data. Needs Node only.

In the other repo: `/anomaly-logger` asks which sources to tick and how far back to read, then
reads the past in dated slices, oldest first, and can stop and resume (8 slices a run).
`/anomaly-finder` then shows patterns with evidence; you write your reading in `harness/ANOMALIES.md`.
Git history needs no model: `node harness/bin/sightings.mjs git --since <date>`.

Team level only, read-only on what is ticked, a warning and never a gate.
