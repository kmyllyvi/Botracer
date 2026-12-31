# Ask, don't guess: a harness for the installer agent (idea sketch, 2026-11-11)

> Kimmo, 2026-11-11: *"what's missing is proper agent harness for this installer (also WDF
> actually). If I ask for a setup for my repo the installer agent needs to understand quite a lot
> of stuff, and instead of guessing it should be able to ask questions from the user for any
> unclarities and preferences."* An idea, not a plan. Open as Q5 in `loop/QUESTIONS.md`.

## What exists today

`plugin/v0/INSTALL.md` already asks a lot, but as a **fixed script**: Step 0 lists its questions,
and every place where the agent may not guess was added by hand, one gap at a time (N44, N61, N77,
N86, N88, N99, N102 …). Where no rule was written, the agent fills the hole itself and nothing
notices. So the asking is in the text, not in a harness: nothing makes the agent find what it
doesn't know, and nothing checks afterwards whether it guessed.

## The shape (my read-back)

Four parts, the same for the installer and for Workflow Designer's design agent:

1. **An understanding file.** While it reads the repo (or the workflow), the agent writes what it
   believes as rows: *fact*, *where it came from* (file, owner's words, default), and *how sure*
   (seen, inferred, assumed). E.g. `harness/UNDERSTANDING.md` or a section of `ASSESSMENT.md`.
2. **One rule instead of many.** Any row that is *inferred* or *assumed* **and changes what gets
   installed** becomes a question. A row that changes nothing stays a note. Preferences (style,
   how strict, where alerts go, how much autonomy) are always asked, never inferred, because there
   is no right answer to find in the repo.
3. **Typed, batched questions.** Each question has a type (choice, yes/no, number, free text), a
   default, and *why it matters* in one line. A handful at a time, the riskiest first. "I don't
   know" takes the default and is recorded as open. This is N150 and the wizard's
   "questions become controls" (`docs/WIZARD.md`).
4. **A check that it didn't guess.** After an install, every decision in `choices.json` traces to
   a row that is *seen* or *owner-confirmed*, or to a recorded default the owner saw. A decision
   that traces to nothing is a red. The sims can measure it: count unasked guesses per practice
   install, the same way gaps are counted now.

## For Workflow Designer: an agent inside, not a blob from outside

> Kimmo, 2026-11-11: *"it just blobs out something but isn't really rooted to its job properly to
> understand what it's designing. It's a design tool, like Paper or Figma; it needs a clever agent
> inside."*

**Why it blobs today** (read 2026-11-11): the page calls no model. An outside chat reads the
in-file readme (`index.html:2-113`), interviews by instruction only, and writes the whole
`{ "pipelines": [...] }` JSON for every level in one go. The person pastes it in. A change means a
new whole document. The agent never sees the canvas unless the person pastes it back, never sees
the tool's own prices or risk findings while designing, and `ASSUMED:` lives in free text:
decision 56 (`config.assumed`) is unbuilt, and assumed figures are priced like stated ones
(BL-014h). No golden cases yet (BL-017).

**What a design-tool agent has that this one doesn't** (the Paper/Figma shape):

1. **A brief it's rooted to.** Before any step exists: the job's outcome, who's involved, the
   volume, what hurts, what must stay human, all as rows with *given / assumed*. Every step on the
   canvas points to the brief line it serves; a step that serves nothing is a finding.
2. **Hands, not a file.** Small operations on the live document: read the canvas, add or change a
   step, set a figure, link a handoff. One change at a time that the person watches land, not
   a regenerated file. BL-018's planned MCP has eyes (`validate`, `price`, `review_risks`) but no
   hands; the hands are the missing half.
3. **Eyes it uses while designing.** After each change it reads the tool's own validation, prices
   and risks, the way a designer looks at the canvas. It doesn't trust its own arithmetic: the
   tool's numbers win.
4. **Questions pinned to the canvas.** An assumed figure shows as assumed on the step and is
   priced as a range; the open question sits on that step, not in an upfront interview. Answering
   it firms up the number.
5. **Golden cases to grade it** (BL-017): the same five to ten hand-worked documents, run through
   the agent from their briefs, judged on figures and on the questions it should have asked.

Order that keeps WFD in crawl: provenance in the format (decision 56) and golden cases first,
both no-server. Hands come with the MCP (BL-018), which WFD's `AGENTS.md` currently pushes back
on, so that one is Kimmo's call.

## What it would replace

Most of the hand-added "ask, don't infer" lines in `INSTALL.md` become cases of rule 2. That
shrinks the spec instead of growing it, and new repos get the behaviour without a new N-number.

## Open

- Does the understanding file live per repo (`harness/`) and get kept after install, so a rerun
  asks only what changed?
- How many questions is too many? A budget per round (say five) or per install?
- Is this a module of its own, or the core every module uses? (My lean: core, under Intake's
  read-back.)
