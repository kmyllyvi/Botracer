from __future__ import annotations

import argparse
import sys
from datetime import date
from pathlib import Path

from . import compare as cmp
from . import report as rep
from . import store
from .results import parse_log

DEFAULT_LOG = Path(__file__).resolve().parents[3] / "sim" / "results.log"
DEFAULT_GRADES = Path(__file__).resolve().parents[3] / "sim" / "grades"
DEFAULT_DB = Path(__file__).resolve().parents[2] / "botracer-eval.db"


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="botracer-eval")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("summary", help="one line per fixture: runs, latest score, total cost")
    s.add_argument("--log", type=Path, default=DEFAULT_LOG)
    i = sub.add_parser("ingest", help="load sim/results.log (and surviving grade.json files) into the store")
    i.add_argument("--log", type=Path, default=DEFAULT_LOG)
    i.add_argument("--db", type=Path, default=DEFAULT_DB)
    i.add_argument("--grades", type=Path, default=DEFAULT_GRADES, help="dir of archived grade.json files")
    c = sub.add_parser("compare", help="flag fixtures whose latest run is worse than its baseline")
    c.add_argument("--db", type=Path, default=DEFAULT_DB)
    c.add_argument("--across-versions", action="store_true",
                   help="compare against a baseline that ran on different models (named in each finding)")
    r = sub.add_parser("report", help="markdown report from the store")
    r.add_argument("--weekly", action="store_true", required=True)
    r.add_argument("--ending", type=date.fromisoformat, default=date.today(), help="last day of the week, YYYY-MM-DD")
    r.add_argument("--db", type=Path, default=DEFAULT_DB)
    args = p.parse_args(argv)

    if args.cmd == "ingest":
        n, d = store.ingest(store.connect(args.db), parse_log(args.log.read_text()), args.grades)
        print(f"{n} runs stored, {d} with check-level detail")
        return 0
    if args.cmd == "report":
        print(rep.weekly(store.connect(args.db), args.ending))
        return 0
    if args.cmd == "compare":
        findings = cmp.compare(store.connect(args.db), args.across_versions)
        for f in findings:
            print(f"{f.fixture}: {f.kind}: {f.detail}  (baseline {f.baseline}, latest {f.latest})")
        regressions = [f for f in findings if f.kind in cmp.REGRESSIONS]
        print(f"{len(regressions)} regression(s), {len(findings) - len(regressions)} fixture(s) without a same-version baseline")
        return 1 if regressions else 0

    runs = parse_log(args.log.read_text())
    by_fixture: dict[str, list] = {}
    for r in runs:
        by_fixture.setdefault(r.fixture, []).append(r)
    for name, rs in sorted(by_fixture.items()):
        last = rs[-1]
        cost = sum(r.cost_usd or 0 for r in rs)
        print(f"{name:32} runs={len(rs):3} latest={last.passed}/{last.total} total=${cost:.2f}")
    print(f"{len(runs)} runs, ${sum(r.cost_usd or 0 for r in runs):.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
