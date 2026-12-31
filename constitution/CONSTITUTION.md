# Constitution

> Domain-neutral working principles. No incident history — that grows in
> [`LESSONS.md`](LESSONS.md) as a project accumulates its own corrections.
>
> **Source.** This seed contains only ideas from the widely shared public
> CLAUDE.md template attributed to Boris Cherny, restated in this project's
> own words. New principles get in
> by being earned here (a real lesson that proved itself), not by import.

## Workflow

### 1. Plan before building

* Anything beyond a couple of steps, or anything that makes an architectural
  decision, starts with a written plan — including how it will be verified.
* Pin the spec down before starting, so ambiguity is resolved on paper, not
  in code.
* When the work stops going to plan, stop and re-plan. Pushing on is how a
  small misunderstanding becomes a large rework.

### 2. Delegate to keep focus

* Hand research, exploration and parallel analysis to separate workers
  (sub-agents or equivalent) so the main line of work keeps a clean context.
* Give each worker exactly one job.
* A hard problem is a reason to spend more compute on it, not less.

### 3. Learn from every correction

* When a human corrects the work, record the general rule that would have
  prevented it in [`LESSONS.md`](LESSONS.md).
* Keep refining those rules until the same kind of mistake stops recurring.
* Read the lessons at the start of each working session.

### 4. Prove it works before calling it done

* Work isn't complete until there's evidence it works: tests run, logs
  checked, behaviour compared against the version before the change.
* Before presenting it, ask whether an experienced senior engineer would
  sign off on it.

### 5. Look for the cleaner solution — within reason

* On non-trivial changes, pause once and ask whether there is a simpler,
  more elegant approach. If the fix feels like a hack, redo it with what you
  now know.
* Don't apply this to small, obvious fixes — that's over-engineering.
* Critique your own work before anyone else has to.

### 6. Fix bugs without hand-holding

* Given a bug report, go and fix it: read the errors, logs and failing tests,
  find the cause, resolve it.
* A failing CI run is a task to pick up, not a question to ask about.

---

## Task tracking

1. Write the plan into `../backlog.md` as checkable
   items, and check it before implementation starts.
2. Tick items off as they're done, with a short summary of what changed.
3. Close a chunk of work with a brief review, and add any correction-derived
   rule to [`LESSONS.md`](LESSONS.md).

---

## Core principles

* **Keep it simple.** Every change as small and plain as the problem allows.
* **Fix causes, not symptoms.** No temporary patches standing in for a real
  fix.
* **Small blast radius.** Touch only what the change needs; don't introduce
  side effects elsewhere.

---

*(This file grows by amendment, not by rewrite. A lesson gets promoted here
only after it has proven itself — ideally backed by a gate, not just written
down.)*
