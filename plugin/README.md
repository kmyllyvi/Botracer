# Installer

The agent-run installer: an install conversation that attaches the safety
layer to a target project. Prototyped in Claude Code because it's the tool at
hand — a tooling choice, not a principle. Named `plugin/` as a placeholder.

## v0 — the first POC (not built yet)

**v0 is the build method, run as a conversation.** It walks a target through
`../docs/BUILD-METHOD.md`: assess → baseline →
wrap → runbook. It asks the owner for what only a human can confirm (correct
outcomes for example cases, which actions need approval, what may be changed)
and writes everything else itself.

- **First target:** a throwaway clone of Workflow Designer. Expected output
  and pass criteria: `../docs/testbeds/workflow-designer.md`.
- **Brownfield first.** The target is never hand-edited; gaps are fixed in
  the installer and the run is repeated from a clean clone.
- **Same installer for greenfield**: an empty repo is just a target with an
  empty baseline. Checked directly by the empty-baseline check in
  `../docs/testbeds/trial-b.md`.
- **Logic stays out of the conversation.** Anything that enforces — case
  replay runner, ratchet, approval check — is a plain script the target keeps
  after the installer is gone (the uninstall test in `../docs/PLAN.md`).
- **One installer, sized per step.** Levels L0–L2 and surface adapters are
  defined in `../docs/BUILD-METHOD.md` → *One
  installer, sized by the assessment*. The level choice lives in a readable
  decision table, not in the conversation. v0 implements L0–L1 and the code
  adapter only.
- **Wires the chain without touching secrets.** Inventory → connection
  manifest → a human checklist for accounts, consent and secrets → doctor
  script and smoke checks → canary dry run → health check. Connectors are
  official CLIs, MCP servers or platform credentials, never hand-written
  clients. See `../docs/BUILD-METHOD.md` →
  *Wiring the chain*.
- **Only what the Workflow Designer run needs.** No capability interview,
  skeleton, or resident commands in v0; add pieces only when a test bed's gap
  log asks for them.

## Later (parked)

The earlier design — a capability interview assembling a new project from
[`../gates/`](../gates/) + [`../capabilities/`](../capabilities/) +
[`../skeleton/`](../skeleton/), plus resident commands that keep operating
the harness — is parked. It gets rebuilt from test-bed evidence, or
dropped.
