# Botracer

**A modular agent workflow app for software development and product management.**

Plan the backlog, let AI agents build it, and keep your own checks in charge. Take the parts you need.

Pick an item and press Build. An agent builds it in its own copy of your repo, your checks run, and it
comes back as a pull request with a reviewer's report. The backlog lives in git, so the whole team
sees the same board.

Botracer has three parts:

1. **Work**, the team tool and the heart of it (`plugin/app/`). The board shows what's ready, being
   built, in review and done. Each card shows its steps as they happen, and says why when it's stuck
   or needs an answer.
2. **Install**, what makes that safe (`plugin/`, `template/`, `harness/`). It puts a backlog, checks
   that run before work is merged, a reviewer and a lessons file into your repo. Every real mistake
   becomes a rule, and where one can be written, a check that fails the next time. The checks are
   plain files in your repo and keep working with or without an agent.
3. **Design**, the earliest part (`designer/`). Map how work flows today, plan the agent version, and
   see what it costs and where it will stall.

Built and tried with Claude Code first. The checks themselves are Node scripts and git hooks and
don't depend on any agent.

## Try it

- **The app** (macOS), for Install and Work. You need Node 22+, git and a Claude login or API key;
  pull requests also need GitHub's `gh`. Start on a throwaway copy of a repo.

  ```
  cd plugin/app && npm install && npm start
  ```

  Pick a project and what goes in; once it's installed, open its **Work** tab. More:
  [`plugin/app/README.md`](plugin/app/README.md).
- **Install without the app:** in Claude Code, in the repo you want to install into, follow
  [`plugin/v0/INSTALL.md`](plugin/v0/INSTALL.md).
- **Design:** open `designer/index.html` in a browser, or the app's **Workflows** tab.

This repo runs its own harness: `node harness/bin/check.mjs` runs before a push to the main branches
and on every pull request.

## Status

Early, and not yet used by real teams. Expect things to change.

- **Work** and **Install** are used daily to build Botracer itself, and tried on simulated projects (`sim/`).
- **Design** is alpha: the least finished part, and the one that will change most.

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
