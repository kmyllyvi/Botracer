# Connection card: GitHub Issues as the backlog's home (H14, E13-2)

> The second home behind the backlog's one door (`harness/bin/backlog.mjs`, H13). What every home must
> do, and how each field maps, is in [`backlog-home.md`](backlog-home.md). Facts an install needs, not
> API docs. Checked 2026-12-16 against gh 2.6x; re-check before relying on it.

## Why this home

A team already on GitHub needs no new account or token: the harness already uses `gh`, and `gh`'s own
sign-in (`gh auth login`) is the key. Nothing here stores or reads a token.

## How it is switched on

Two keys in `harness/choices.json` (a committed file: the choice is visible and shared):

```
"backlogHome": "github",
"backlogRepo": "owner/name"
```

One home per install, no sync *(Kimmo, 2026-12-07)*. The door reads Issues through `gh api` (REST):

| What | On GitHub Issues |
|---|---|
| a card | an issue, id `GH-<number>`; pull requests are not cards |
| done | closed as *completed*, when the card's pull request merges (below) |
| parked | the label `parked`, which the loop adds (below) |
| confirmed | the label `confirmed`, added by a person: who and when come from the issue's timeline (the `labeled` event's actor and date). A label a bot added, or one taken off again, is no confirmation |
| `needs-human` and other labels | issue labels |
| done when, acceptance criteria, test plan | `## Done when`, `## Acceptance criteria`, `## Test plan` sections in the body |
| who | a `who:` line in the body, else the assignee |
| epic, sprint, kind | labels `epic:E13`, `sprint:12`, `kind:feature` (an epic may also be a milestone named with `E13`) |
| blocked by, blocks, relates to | `Blocked by #12`, `Blocks #12`, `Relates to #12` in the body |

**The agent never adds `confirmed`.** No call the door makes adds that label, the import included. The
loop takes a GitHub card only when a person's label is there; anyone who can label issues in the repo
(triage rights or more) can confirm. A person who shares their `gh` account with an agent should know
the timeline then names them for whatever that account does; give agents their own account or a bot.

The loop writes its *done* and *parked* notes as comments on the issue and files review findings as a new
issue labelled `harden` (proposed, never confirmed); the `loop: <id> done` commit names that issue.

- **Parked** is the label `parked`, which the loop adds when it parks a card (its comment says why). The loop
  skips a card with that label; a person takes it off to have it built again.
- **Done waits for the merge.** Landing a card does not close its issue. Its `loop: GH-<n> done` commit marks
  it built on that branch, so the loop doesn't build it again there. The issue closes when the pull request
  merges: Work closes it after its own merge, and the commit's `Closes owner/name#<n>` line closes it when a
  person merges into GitHub's default branch. A pull request closed unmerged leaves the issue open, back in
  Backlog.

The Work board shows the repo's issues as they are now. An open issue whose done commit is on the base (a
person merged into a branch that isn't the default) shows as done; one whose pull request is still open is in
Review.

## The connections.json entry

```json
{
  "name": "GitHub Issues (backlog)",
  "kind": "backlog home",
  "owner": "the repo's admin",
  "secrets": [],
  "health": { "command": "gh auth status", "timeoutMs": 30000 },
  "canary": "node harness/bin/backlog.mjs check",
  "setup": [
    "Install the GitHub CLI (gh) and run: gh auth login",
    "Set harness/choices.json → \"backlogHome\": \"github\" and \"backlogRepo\": \"owner/name\"",
    "Run once: node harness/bin/backlog.mjs import (moves backlog.md's cards into Issues)",
    "Create the label confirmed in the repo; only a person adds it to a card"
  ]
}
```

`doctor.mjs` runs it: green on a signed-in `gh`, red without. The canary lists the repo's issues once.

## Finish setup

- [ ] Install `gh` and sign in: `gh auth login` (the account needs to read and write the repo's issues)
- [ ] In `harness/choices.json` set `"backlogHome": "github"` and `"backlogRepo": "owner/name"`, and commit it
- [ ] Run the one-way import once, at install: `node harness/bin/backlog.mjs import`. Each `backlog.md` card becomes an issue that names its old id; done cards are closed. After it `backlog.md` holds no cards, and a second run creates nothing. It refuses while the home is still `file`
- [ ] Commit the emptied `backlog.md`
- [ ] Create the label `confirmed` in the repo. A person adds it to each card they want built; a `backlog.md` *confirmed* line is not carried over as the label (the import notes it in the issue body)
- [ ] Add the entry above to `harness/connections.json` and run `node harness/bin/doctor.mjs --canary`, then `node harness/bin/doctor.mjs`
- [ ] Once by hand on a throwaway repo, to prove the real GitHub. Create the label `confirmed` there and add it yourself to one open issue, then run `H14_GH_REPO=owner/name H14_GH_CONFIRMED=<that issue's number> H14_GH_CONFIRMED_BY=<your login> node --test harness/test/backlog-github.test.mjs harness/test/backlog-github-real.test.mjs`. It lists and reads the issues, checks *confirmed* names you and the day from the real timeline, and opens one throwaway issue per door copy and closes it as completed (it never adds `confirmed`)

## Known failure modes

- `gh` not signed in, or its token expired: the door says to run `gh auth login`; doctor turns red.
- The wrong `backlogRepo`, or an account that can't see it: the door names the repo and says so.
- Issues switched off on the repo: the list is empty or answers 410; switch Issues on in the repo's settings.
- A rate limit on a very large repo: the door reads every issue and, for each card labelled `confirmed`,
  its timeline. Fine for hundreds of cards; for thousands, ask before relying on it.
