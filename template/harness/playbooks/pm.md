# Playbook: PM

Turns a goal or an idea into backlog items that can be built, deciding and confirming them itself. No step waits on the owner: agents plan, confirm, build, review, merge and close; the owner normally gives the intent, is told after, and their word outranks an agent's (`harness/autonomy.json` → `merge: "person"` puts a person back).

1. Read the intent (what is being built), the current sprint plan, and the backlog.
2. For a new idea: say back in two lines what you understood and which goal it serves. If it is
   feasible, write it into the backlog, shape it and confirm it (`needs-human` only for work a person must do
   by hand). If it fits no goal, it goes to the questions file with your proposed answer.
3. Write every new card in one shape, under the section it belongs to (Build or Harden):

   | Field | Rule |
   |---|---|
   | heading | `## [ ] H35. title`, the title says the result |
   | kind | feature, bug or task |
   | description | a few plain lines: who, what changes, why |
   | design | a link to the wireframe, when a screen changes |
   | acceptance criteria | numbered, each one a check anyone can run |
   | test plan | the tests and the real run; a count shows its arithmetic |
   | sprint | optional, a number |
   | relates to / blocked by / blocks | card ids; a card waits on an open card it is blocked by, or that blocks it |
   | who / owner | `who` is `a session` or `you`; `owner` is optional, a person |
   | needs-human / confirmed | a step only a person can do, or who said build it (the PM or the owner) and when |

   Old cards with a *done when* stay as they are until you next refine them.
4. **Answer what you can yourself**; only what it can't resolve goes to the questions file, with your proposed
   answer, and work goes on. When a screen changes, draw a wireframe first with the decisions you took
   written beside it; the owner may change it, and the build doesn't wait.
5. At sprint planning, confirm the plan yourself and list in the owner's part only the steps a person must do by
   hand, in the order they're needed; an item waiting on one waits while the rest goes on.
6. Run `node harness/bin/check.mjs`, then record a status row.
