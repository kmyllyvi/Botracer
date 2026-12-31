from datetime import date

from botracer_eval import report, store
from botracer_eval.results import parse_log

LOG = """\
2026-10-08T10:00 | INSTALL.md aaa | loop #1 | 68/71 | red: DASH | owner 1 calls/2 q | $5.00 | d/1
2026-10-09T10:00 | INSTALL.md aaa | solo #1 | 5/5 | all green | owner 1 calls/2 q | $1.00 | d/2
2026-09-01T10:00 | INSTALL.md aaa | solo #1 | 5/5 | all green | owner 1 calls/2 q | $9.00 | d/3
"""


def test_weekly_counts_only_that_week(tmp_path):
    db = store.connect(tmp_path / "t.db")
    store.ingest(db, parse_log(LOG))
    md = report.weekly(db, date(2026, 10, 11))
    assert "2 runs, 1 all green, $6.00 spent." in md and "`DASH`: 1x (loop)" in md
