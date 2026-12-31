# The backlog's home (H13, E13-1)

One home per install, read through one door: `harness/bin/backlog.mjs`. No two-way sync
*(Kimmo, 2026-12-07: "sounds right")*. The owner's pick is one key in `harness/choices.json`:
`"backlogHome": "file"` (the default when the key is missing) or `"github"` with `"backlogRepo": "owner/name"`
(H14, built 2026-12-16: [`github-issues.md`](github-issues.md)). Linear is the next home (E13) and sits behind the
same door.

## What every home must do

| Verb | What it means | `file` (`backlog.md`) |
|---|---|---|
| list | every item, open and done, in order | each `## [ ] ID. title` heading (deeper `###` are children) |
| read | one item with its fields | the heading and the lines under it, up to the next heading |
| propose | a new item, not ready | a person or an agent writes a card labelled `needs-human` |
| confirm | a named person says build it | a `- **confirmed**: Name, YYYY-MM-DD (...)` line |
| close | the item is done | `[ ]` becomes `[x]` (`close(id)`, the door's only write) |
| testing | the work is merged and a live try is left (H110) | the card stays `[ ]` with `- **state**: testing`, set at the merge when its *done when* or acceptance criteria name "a test install" or "a real run"; the loop skips it and it blocks nobody. *Done* on the Work board takes the line off, adds `- **done**: date, by whom` and ticks it. GitHub Issues has no such state yet: the issue closes at the merge |
| edit | a person changes one field of an open card (H66) | only that field's lines change, given the value the person saw; if it changed meanwhile the edit is refused plainly and nothing is written. GitHub Issues refuses every edit for now (cards are changed on GitHub) |
| move | a person sorts the Backlog: a ticket inside its epic, ready or not (H34, H116) | `move(id, { before \| after, rev })` puts the card's block above or below another's and changes no other line; `rev()` names the file as read and a move on an older reading is refused, and so is one that would carry a card into or out of a part the loop skips. `ordered` says whether the home keeps an order: GitHub Issues doesn't, so the app hides the grip and refuses the move |
| epics | the groups' order and names (H116) | the list under `# Epics` (`- E15 Voice chat`, `- none`): `epics()` reads it, `moveEpic(id, { before \| after, rev, shown })` moves one line of it, and writes the list on the first move. GitHub Issues has no list: the groups come from the epic labels, in the issues' order |
| label | marks such as `needs-human` | a word in backticks in the title |

## The fields the harness uses

| Field | `file` | GitHub Issues | Linear |
|---|---|---|---|
| id | `H13`, `E-…` in the heading | the issue number, prefixed (`GH-12`) | the issue key (`ENG-12`) |
| `needs-human` | label in the title | label `needs-human` | label `needs-human` |
| confirmed, by whom, when | `**confirmed**: Name, date` | the label `confirmed`, added by a person: the timeline's `labeled` event gives who and when (a bot's label, or one taken off, is none; H14) | a comment `/confirm` by a named member, or the state *Todo* set by a named member |
| done when | `**done when**:` | a `## Done when` section in the body | the same section in the description |
| who | `**who**:` | the assignee, or a `who:` line | the assignee |
| epic | `(E13-1)` in the title | a milestone or an `epic:E13` label | the project |
| sprint | the sprint plan names the item (no dates: kanban) | a label `sprint:10` | a label `sprint:10` (not cycles: they have dates) |
| done | `[x]` | closed as completed | state *Done* |

## The card's fields (H36)

Every new card under Build or Harden carries these (H34 is the example). Old cards keep their
*done when* until the PM next refines them; `backlog.mjs` gives them the same `acceptance` value.

| Field | `file` (`backlog.md`) | GitHub Issues | Linear |
|---|---|---|---|
| title | `## [ ] H35. (E11) title` | the issue title | the issue title |
| kind | `**kind**: feature, bug or task` | a label `kind:feature` | the issue type, or a label |
| description | `**description**:` | the body's opening lines | the description's opening lines |
| design | `**design**:` a link to the wireframe | a link in the body under `## Design` | a link attachment in the description |
| acceptance criteria | `**acceptance criteria**:` numbered lines | a `## Acceptance criteria` section in the body | the same section in the description |
| test plan | `**test plan**:` | a `## Test plan` section in the body | the same section in the description |
| sprint | `**sprint**: 11` | a label `sprint:11` | a label `sprint:11` (or a project; not cycles) |
| relates to | `**relates to**: H13` | a link: `Relates to #12` in the body | a *related* issue relation |
| blocked by | `**blocked by**: H13` | a link: `Blocked by #12` (or GitHub's issue dependency) | a *blocked by* relation |
| blocks | `**blocks**: H24` | a link: `Blocks #12` (or GitHub's issue dependency) | a *blocks* relation |
| owner | `**owner**:` a person (optional) | the assignee | the assignee |

The blocker rule (`harness/bin/cardshape.mjs`, `blockersOf`) reads both: a card waits on an open card
its *blocked by* names, and on an open card whose *blocks* names it.

A home that can't carry a field says so on the board and blocks nothing it doesn't need.
The contract test is `harness/test/backlog-home.test.mjs`: every home must pass it. The GitHub home's run of it, on a
local fake `gh`, is `harness/test/backlog-github.test.mjs`.
