# Work screen: draft layouts (PM, 2026-12-04)

Rough UX layouts, **not accepted**. Spec: `docs/WORK-SCREEN.md` (Q65). Doop canvas `2Wn5inu0zd`,
page "Work · draft layouts". Click-through starts on frame 1 (`/c/2Wn5inu0zd/proto`).

| Frame | Shows |
|---|---|
| Work · 0 Click-through: the order | the good path and the four bad states |
| Work · 1 Board | five columns, Plan / Install / Work switch, project chat in the right rail |
| Work · 2 Item opened: what's missing | checklist, item chat with before / after |
| Work · 3 Item ready | Confirm, then Build |
| Work · 4 Building | live steps, minutes, spend, Stop |
| Work · 5 Needs help | the failing check, what to do next |
| Work · 6 Stopped | Resume, or Throw away with a second press |
| Work · 7 Two branches clash | merge one, redo the other |
| Work · 8 Tools or sign-in missing | setup checks before any Build |
| Work · 9 Needs an answer | the agent asked; answer buttons, same session carries on |
| Work · 10 Finished with gaps | checks green, part of the item left out |

In the prototype, pressing Confirm jumps straight to the build; Build is not a separate screen.

## Proposals made in the drawing (beyond the spec)

- The mode switch sits in the top bar.
- An open item takes over the screen: the board shrinks to one column, the project chat folds to a strip.
- Confirm and Build are two presses.
- Needs help offers *Try again with a note*, *Ask a developer*, *Throw away*.
- Throw away asks twice.
- A clash offers *Redo on top of* the other item, after that one is merged. Nothing does this yet.
- Missing tools get their own screen, with *Show the board anyway*.

## Added later the same day

- On cards and open items: a history line *claimed → passed → verified* (claimed: someone took it;
  passed: checks green; verified: a reviewer merged).
- Cards in Doing show how long they have been held.
- Blocked cards say what they wait for.
- The right panel has *Waiting on you* (oldest first) above the project chat; both stay.
- *Needs an answer* sits in Doing, *Finished with gaps* in Review (spike, third run).
  Open: git and the checks can't always tell what was left out; the agent's report may be the only sign.
- Frames 9 and 10 are wired from their cards.

Who may do what is left out on purpose.

## Questions for Kimmo

1. Are Plan, Install and Work one switch at the top? And is Work separate from the console's Backlog tab (CONSOLE-4), or does it replace it?
2. When you open an item, is it right that only the item's chat is open and the project chat folds away?
3. Confirm and Build: two presses, or does pressing Build also confirm?
4. When a build needs help, what should a non-technical person be able to do themselves?
5. When two changes clash, should the app redo the second one itself, or hand it to a developer?
6. Is *Waiting on you* above the project chat right, or should the list take the chat's place until opened?
