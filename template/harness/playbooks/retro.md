# Playbook: review and retro

Closes a period so the owner sees what moved, what didn't, and which lessons to adopt. The agent
writes it and **the PM adopts or drops each lesson**; the owner may change any of it after. No step waits on the owner: agents plan, confirm, build, review, merge and close; the owner normally gives the intent, is told after, and their word outranks an agent's (`harness/autonomy.json` → `merge: "person"` puts a person back).

## 1. The period
- The sprint or cycle when the project has one (its tracker's, or a plan folder); otherwise the
  week just ended, Monday to Sunday.
- `node harness/bin/retro.mjs --since <first day> --until <last day> --write` drafts
  `harness/retros/<last day>.md` from git, the backlog, the run log and `harness/LESSONS.md`.

## 2. Finish the draft (facts only from what it cites)
- **Review**: for each goal in `intent.md`, whether the period moved it, citing an item or a commit.
  A goal nothing moved says so.
- **What didn't**: keep the script's lines; add what the commits and the backlog show (an item past
  its date, work redone, a correction from the owner). Most costly first.
- **Proposed lessons**: at most three, each citing a line under *What didn't*, each with a rule and,
  where a script could check it, a gate. "None" is allowed.
- **Next period**: proposals only.

## 3. Hand over
- Send each proposed lesson to the Lesson agent (`playbooks/lesson.md`) as a draft; it goes into
  `harness/LESSONS.md` once the PM adopts it (the owner may drop it after).
- Tell the owner in a handful of lines: the verdict, what was accepted and adopted, what they may want to
  overturn, and where the file is.
- With the Watchdog ticked, record the run: `watchdog.mjs --start retro` / `--end retro …`.
