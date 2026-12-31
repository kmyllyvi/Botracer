"""Weekly report from the store: what ran, what broke, what it cost."""
from __future__ import annotations

import sqlite3
from datetime import date, timedelta


def weekly(db: sqlite3.Connection, week_ending: date) -> str:
    start = week_ending - timedelta(days=6)
    lo, hi = start.isoformat(), (week_ending + timedelta(days=1)).isoformat()
    rows = db.execute(
        "select ts, installer, fixture, n, passed, total, red, cost_usd, note from runs "
        "where ts >= ? and ts < ? order by ts", (lo, hi)).fetchall()
    out = [f"# Botracer eval: week {lo} to {week_ending.isoformat()}", ""]
    if not rows:
        return "\n".join(out + ["No runs this week."])
    cost = sum(r[7] or 0 for r in rows)
    green = sum(1 for r in rows if not r[6])
    out += [f"{len(rows)} runs, {green} all green, ${cost:.2f} spent.", "", "## By fixture", "",
            "| fixture | runs | green | latest | cost |", "|---|---|---|---|---|"]
    for f in sorted({r[2] for r in rows}):
        fr = [r for r in rows if r[2] == f]
        out.append(f"| {f} | {len(fr)} | {sum(1 for r in fr if not r[6])} | {fr[-1][4]}/{fr[-1][5]} | ${sum(r[7] or 0 for r in fr):.2f} |")
    broke = {}
    for r in rows:
        for c in r[6].split():
            broke.setdefault(c, []).append(r[2])
    if broke:
        out += ["", "## What broke (checks that went red)", ""]
        for c, fs in sorted(broke.items(), key=lambda kv: -len(kv[1])):
            out.append(f"- `{c}`: {len(fs)}x ({', '.join(sorted(set(fs)))})")
    return "\n".join(out)
