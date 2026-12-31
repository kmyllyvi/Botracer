"""Regression signal: latest run of each fixture against its baseline."""
from __future__ import annotations

import sqlite3
from dataclasses import dataclass

COST_JUMP = 1.5  # flag when latest cost exceeds baseline by this factor
# Findings that mean the installer got worse; "no-baseline" only says why nothing was compared.
REGRESSIONS = {"lost-checks", "cost-jump"}


@dataclass
class Finding:
    fixture: str
    kind: str  # "lost-checks" | "cost-jump" | "no-baseline"
    detail: str
    baseline: str
    latest: str


def _rows(db: sqlite3.Connection, fixture: str):
    return db.execute(
        "select ts, installer, passed, total, red, cost_usd, installer_model, owner_model, cli"
        " from runs where fixture=? order by ts", (fixture,)
    ).fetchall()


def _models(r) -> str:
    return f"installer={r[6] or '?'} owner={r[7] or '?'}"


def compare(db: sqlite3.Connection, across_versions: bool = False) -> list[Finding]:
    """Baseline = the latest run on a different installer revision that was at least as green as every
    run before it (so a one-off harness defect does not become the bar).

    The baseline must have run on the same installer and owner models as the latest run (N144): a model
    change moves the numbers on its own, so it would read as an installer regression. Runs logged before
    versions were recorded only match each other. `across_versions` drops that rule. A CLI version
    change does not block (the CLI updates itself almost daily) but is named in the finding.
    """
    out: list[Finding] = []
    for (fixture,) in db.execute("select distinct fixture from runs order by fixture").fetchall():
        rows = _rows(db, fixture)
        latest = rows[-1]
        earlier = [r for r in rows[:-1] if r[1] != latest[1]]
        if not earlier:
            continue
        if not across_versions:
            same = [r for r in earlier if r[6:8] == latest[6:8]]
            if not same:
                out.append(Finding(fixture, "no-baseline", f"no earlier run on {_models(latest)}",
                                   f"{earlier[-1][0]} {_models(earlier[-1])}", latest[0]))
                continue
            earlier = same
        best = max(r[2] / r[3] for r in earlier)
        base = [r for r in earlier if r[2] / r[3] == best][-1]
        drift = f" (cli {base[8] or '?'} -> {latest[8] or '?'})" if base[8] != latest[8] else ""
        if across_versions and base[6:8] != latest[6:8]:
            drift += f" (models {_models(base)} -> {_models(latest)})"
        new_red = sorted(set(latest[4].split()) - set(base[4].split()))
        if new_red:
            out.append(Finding(fixture, "lost-checks", "newly red: " + " ".join(new_red) + drift,
                               f"{base[0]} {base[2]}/{base[3]}", f"{latest[0]} {latest[2]}/{latest[3]}"))
        if base[5] and latest[5] and latest[5] > base[5] * COST_JUMP:
            out.append(Finding(fixture, "cost-jump", f"${base[5]:.2f} -> ${latest[5]:.2f}{drift}",
                               base[0], latest[0]))
    return out
