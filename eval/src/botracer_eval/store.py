"""SQLite store for runs. Check-level rows come from archived grade files (sim/grades/<run>.json) when they exist."""
from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from .results import Run

SCHEMA = """
create table if not exists runs (
  run_dir text primary key, ts text not null, installer text, fixture text not null, n integer,
  passed integer, total integer, red text, owner_calls integer, owner_questions integer,
  cost_usd real, note text, installer_model text, owner_model text, cli text
);
create table if not exists checks (
  run_dir text not null, check_id text not null, pass integer not null, primary key (run_dir, check_id)
);
"""
# Added by N144; a store created before it gets them on connect.
VERSION_COLUMNS = ("installer_model", "owner_model", "cli")


def connect(path: Path) -> sqlite3.Connection:
    db = sqlite3.connect(path)
    db.executescript(SCHEMA)
    have = {row[1] for row in db.execute("pragma table_info(runs)")}
    for col in VERSION_COLUMNS:
        if col not in have:
            db.execute(f"alter table runs add column {col} text")
    return db


def ingest(db: sqlite3.Connection, runs: list[Run], runs_root: Path | None = None) -> tuple[int, int]:
    """Upsert runs; returns (runs written, runs with check-level detail)."""
    detailed = 0
    for r in runs:
        db.execute(
            "insert or replace into runs (run_dir, ts, installer, fixture, n, passed, total, red, owner_calls,"
            " owner_questions, cost_usd, note, installer_model, owner_model, cli) values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (r.run_dir, r.when, r.installer, r.fixture, r.n, r.passed, r.total, " ".join(r.red),
             r.owner_calls, r.owner_questions, r.cost_usd, r.note, r.installer_model, r.owner_model, r.cli),
        )
        grade = (runs_root / f"{Path(r.run_dir).name}.json") if runs_root else None
        if grade and grade.exists():
            for c in json.loads(grade.read_text()).get("checks", []):
                db.execute("insert or replace into checks values (?,?,?)", (r.run_dir, c["id"], int(c["pass"])))
            detailed += 1
    db.commit()
    return len(runs), detailed
