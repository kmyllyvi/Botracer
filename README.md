# Botracer

**Design an agent workflow, see what it costs and where it will stall, then install it in your
repo with the discipline that keeps it safe.**

Botracer has two halves in one repo:

- **The Designer** (`designer/`): map how work flows today, plan the agent version, and price it
  before anything is built. One HTML file; open `designer/index.html` in a browser.
- **The Installer** (`plugin/`, `template/`, `harness/`): a coding agent installs a working
  discipline into your repository: a backlog, checks that run before work is merged, a reviewer,
  and a lessons file. Every real mistake becomes a rule, and where one can be written, a check
  that fails the next time. The checks are plain files in your repo and keep working after the
  install, with or without an agent.

Built and tried with Claude Code first. The checks themselves are Node scripts and git hooks and
don't depend on any agent.

## Try it

- **Designer:** open `designer/index.html`.
- **Installer:** in Claude Code, in the repo you want to install into, follow
  [`plugin/v0/INSTALL.md`](plugin/v0/INSTALL.md). Start on a throwaway copy.
- **The installer app** (macOS, early): [`plugin/app/README.md`](plugin/app/README.md).

This repo runs its own harness: `node harness/bin/check.mjs` runs before a push to the main branches
and on every pull request.

## Status

Early. Used daily on this repo and tried on simulated projects (`sim/`); not yet on real teams. Expect things to change.

## Help with it

Botracer is free to use in your own company. If you'd like a hand, I'm Kimmo. I can help you find
where your team's work stalls, install Botracer in your repo and keep it running. Get in touch:
[goaheadand.dev](https://goaheadand.dev/botracer).

## Contributing

Issues and ideas are welcome. Code contributions aren't open yet; when they are, they will need a
short contributor agreement.

## Licence

[FSL-1.1-ALv2](LICENSE) (Functional Source License). You may use, change and share Botracer, including
inside your company and in services you provide to a company that uses it. You may not sell it,
or a product or hosted service doing the same thing, to others. Each version becomes Apache-2.0
two years after its release.
