# The Brain (E14): plan

*Taken 2026-12-14 from the Brain plan of the next install repo (Kimmo: "look at the brain plan in
that repo and take that plan"). Generic here: no client, person or project names; the source plan
and its question answers stay in that repo. Kimmo's correction outranks this reading.*

## What the Brain is

A brain is a muscle and it needs to be trained (Kimmo, 2026-12-10). The Brain is a shared, checked
layer of what the project knows. People and agents read it before they start work. It holds facts,
definitions, decisions with their reasons, commitments, and live figures, and every item carries a
source and a date. Since 2026-12-13 (`loop/QUESTIONS.md`, *what is Botracer beside Paperclip*) it
stays inside engineering: what the team has decided and learned about building its software.

**An installed repo is already Brain v0**, though nothing calls it that:

| Kind of memory | Where it lives in an install |
|---|---|
| History and audit trail | git |
| Reasons (why we decided, what we dropped) | `loop/QUESTIONS.md` *Decided* entries, `harness/architecture-rules.md` |
| Commitments (who promised what, what is open) | `backlog.md`, sprint plans, *Kimmo's part* |
| Events | `STATUS.md`, `status.mjs --record`, sprint reviews |
| Lessons | `harness/LESSONS.md` |
| Procedures (how we work here) | playbooks, skills, `AGENTS.md` |

What's missing: a short page that an agent reads first and that stays current, a date on each claim
saying how long it holds, a test that measures whether the page helps, and a watch that flags stale
entry files.

## Principles we take

1. **Questions first, tool last.** Write down the questions the Brain must answer, with checked
   answers and sources. They become the test. People who start from the tool end up with one more
   index.
2. **The claim is the unit, not the document.** Each claim has a value, a source, a date and a
   certainty. Figures go in tables, not prose.
3. **Two clocks.** When a fact became true (or stopped being true), and when it was written down.
   Old facts are marked as replaced, never deleted. git already gives the second clock.
4. **Know what you don't know.** Every need has a state: ✅ have it · 🔗 we know where to get it ·
   🙋 only a person knows · ❓ unknown. A "don't know" answer counts only with a route to the answer.
5. **Machines keep it current.** The skill that writes a row (a decision, a backlog card, a status
   record) also updates the matching line on the page. A watch is the backstop, not the method.
   A page kept current by hand goes stale; in the source repo it did.
6. **A stop rule.** If the page doesn't measurably beat today's reading order, it isn't built.

## The plan, in order

Each step is a card in `backlog.md` (H57–H61, epic E14). We run them on Botracer itself first, then
ship what passes in `template/` and `plugin/v0/INSTALL.md`.

| # | Step | Output | Done when |
|---|---|---|---|
| 1 | **Question set v0:** about 15 questions. 5 are Kimmo's own, 5 come from what was really asked in chats and sessions, and 5 are traps where today's sources give a wrong or stale answer. Each has a checked answer, a "must contain" list, a "reject if" list, and a source | `harness/brain/questions.md` (test agents may not read it) | Kimmo has checked every answer |
| 2 | **Context page v0:** at most 60 lines, built from what is ✅. Every line points to its source and has a date. Gaps stay visible as ❓ and are not guessed. First check whether a page like this already exists and is just stale (`STATUS.md`, `AGENTS.md`). That's what the source plan found | `harness/brain/CONTEXT-v0.md` | fits on one screen; every line has a source |
| 3 | **A/B test:** two fresh agents get the same prompt and answer the question set. A uses today's reading order. B also gets the v0 page. Neither may read the answers. Scoring is by machine against the checked answers: 1 point = right and sourced, ½ = right but no source, 0 = wrong. Kimmo settles only the borderline cases | `harness/brain/ab-result.md` | **Stop rule:** counting only the non-trap questions, if B scores less than 3 above A, no page is made and E14 stops here |
| 4 | **Staleness watch** (built whatever step 3 shows): compares the age of each file the agents are told to read first against the newest decision; it flags anything older than 30 days | a check in `tidy` or `check.mjs`, with a test | stale entry files show up in Tidy |
| 5 | **If step 3 passed, one in and one out:** `CONTEXT.md` goes in as the first thing a session reads, and the page it replaces is retired. The skills that write decisions, cards and status records update its lines | commit plus `template/` | a new session reads it first; a test decision shows up on the page with no hand edit |

**Kept for later** (frozen until the steps above pass): a register of entities (one ID per
component, connector or person, with aliases); trust marks on sources (our own notes compared with
outside Slack or web text); an outer layer that watches rivals and models, with a register of
assumptions; a query interface over MCP; moving the intake connectors into the Brain and giving it a
tab in the app (E14's original idea).

**Not taken:** a database stack (Postgres and the like) or a hosted brain service. The Brain stays as
files in the repo, in git.

## Outside references

- `garrytan/gbrain` (MIT): a working brain with a resolver (a numbered decision tree an agent walks
  before it creates a page), a register of entities, and trust marks on sources. Its own evals show
  that a well-kept single page or plain grep can beat an index, which is the risk step 3 measures.
  We take the ideas, not the code.
- Survey of company-brain principles, 12/2026 (RevOS, Sentra, Atlan; CoALA memory types), as
  gathered in the source plan.
