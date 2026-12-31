"""Parse sim/results.log into structured runs.

A run line reads:
  2026-10-11T20:58 | INSTALL.md f7513cd+dirty@4e778bf | greenfield-loop #1 | 68/71 | red: A B | owner 5 calls/56 q | $4.25 | sim-runs/... | models: installer=M owner=M cli=V
The models field is N144's (2026-10-27); older lines lack it and parse with those fields None.
A line starting `# ^` is the human note for the run line above it.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

_SCORE = re.compile(r"^(\d+)/(\d+)$")
_OWNER = re.compile(r"owner (\d+) calls/(\d+) q")
_BED = re.compile(r"^(?P<fixture>.+?) #(?P<n>\d+)$")
_MODELS = re.compile(r"^models: installer=(\S+) owner=(\S+) cli=(\S+)$")


@dataclass
class Run:
    when: str
    installer: str
    fixture: str
    n: int
    passed: int
    total: int
    red: list[str]
    owner_calls: int | None
    owner_questions: int | None
    cost_usd: float | None
    run_dir: str
    installer_model: str | None = None
    owner_model: str | None = None
    cli: str | None = None
    note: str = ""
    extra: list[str] = field(default_factory=list)

    @property
    def score(self) -> float:
        return self.passed / self.total if self.total else 0.0


def known(v: str) -> str | None:
    """The grader writes "?" when nothing recorded a version."""
    return None if v == "?" else v


def parse_line(line: str) -> Run | None:
    parts = [p.strip() for p in line.split(" | ")]
    if len(parts) < 8 or not re.match(r"\d{4}-\d\d-\d\dT", parts[0]):
        return None
    bed = _BED.match(parts[2])
    score = _SCORE.match(parts[3])
    if not bed or not score:
        return None
    red = [] if parts[4].startswith("all green") else parts[4].removeprefix("red:").split()
    owner = _OWNER.search(parts[5])
    cost = parts[6].lstrip("$")
    models = _MODELS.match(parts[8]) if len(parts) > 8 else None
    return Run(
        when=parts[0],
        installer=parts[1].removeprefix("INSTALL.md "),
        fixture=bed["fixture"],
        n=int(bed["n"]),
        passed=int(score[1]),
        total=int(score[2]),
        red=red,
        owner_calls=int(owner[1]) if owner else None,
        owner_questions=int(owner[2]) if owner else None,
        cost_usd=float(cost) if re.fullmatch(r"\d+(\.\d+)?", cost) else None,
        run_dir=parts[7],
        installer_model=known(models[1]) if models else None,
        owner_model=known(models[2]) if models else None,
        cli=known(models[3]) if models else None,
    )


def parse_log(text: str) -> list[Run]:
    runs: list[Run] = []
    for line in text.splitlines():
        if line.startswith("# ^") and runs:
            runs[-1].note = (runs[-1].note + " " + line[3:].lstrip("^ ").strip()).strip()
            continue
        run = parse_line(line)
        if run:
            runs.append(run)
    return runs
