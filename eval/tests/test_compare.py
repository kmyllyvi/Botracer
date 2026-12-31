from botracer_eval import store
from botracer_eval.compare import compare
from botracer_eval.results import parse_log

LOG = """\
2026-10-03T10:00 | INSTALL.md aaa | loop #1 | 72/72 | all green | owner 1 calls/2 q | $3.00 | d/1
2026-10-11T10:00 | INSTALL.md bbb | loop #1 | 68/71 | red: GF-AUTONOMY DASH | owner 1 calls/2 q | $5.00 | d/2
2026-10-11T11:00 | INSTALL.md bbb | solo #1 | 5/5 | all green | owner 1 calls/2 q | $1.00 | d/3
"""


def test_flags_newly_red_checks_and_cost_jump(tmp_path):
    db = store.connect(tmp_path / "t.db")
    store.ingest(db, parse_log(LOG))
    kinds = {(f.fixture, f.kind) for f in compare(db)}
    assert kinds == {("loop", "lost-checks"), ("loop", "cost-jump")}


M = " | models: installer={} owner=s cli={}"
VERSIONED = (
    "2026-10-20T10:00 | INSTALL.md aaa | loop #1 | 72/72 | all green | owner 1 calls/2 q | $3.00 | d/1" + M.format("opus-a", "2.1.1") + "\n"
    "2026-10-21T10:00 | INSTALL.md bbb | loop #1 | 70/72 | red: DASH X | owner 1 calls/2 q | $3.00 | d/2" + M.format("opus-b", "2.1.1") + "\n"
)


def test_refuses_baseline_on_other_models(tmp_path):
    db = store.connect(tmp_path / "t.db")
    store.ingest(db, parse_log(VERSIONED))
    assert [f.kind for f in compare(db)] == ["no-baseline"]
    (f,) = compare(db, across_versions=True)
    assert f.kind == "lost-checks" and "opus-a" in f.detail and "opus-b" in f.detail


def test_cli_change_is_named_not_blocking(tmp_path):
    db = store.connect(tmp_path / "t.db")
    same_models = VERSIONED.replace("installer=opus-b owner=s cli=2.1.1", "installer=opus-a owner=s cli=2.1.2")
    store.ingest(db, parse_log(same_models))
    (f,) = compare(db)
    assert f.kind == "lost-checks" and "cli 2.1.1 -> 2.1.2" in f.detail


def test_old_store_gains_version_columns(tmp_path):
    import sqlite3

    path = tmp_path / "old.db"
    sqlite3.connect(path).executescript(
        "create table runs (run_dir text primary key, ts text not null, installer text, fixture text not null,"
        " n integer, passed integer, total integer, red text, owner_calls integer, owner_questions integer,"
        " cost_usd real, note text);")
    db = store.connect(path)
    store.ingest(db, parse_log(VERSIONED))
    assert db.execute("select count(*) from runs where cli = '2.1.1'").fetchone() == (2,)
