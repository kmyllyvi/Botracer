from botracer_eval.results import parse_log

LOG = """\
2026-09-24T15:00 | INSTALL.md fcdf126 | empty-repo #1 | 8/9 | red: UNINSTALL | owner 2 calls/16 q | $0.28 | sim-runs/a
# ^ harness defect, not an installer result
2026-09-24T15:09 | INSTALL.md 722ab17 | empty-repo #2 | 9/9 | all green | owner 2 calls/12 q | $0.28 | sim-runs/b
# stray comment with no run above it is ignored by the parser
"""


def test_parses_runs_and_notes():
    a, b = parse_log(LOG)
    assert (a.fixture, a.n, a.passed, a.total) == ("empty-repo", 1, 8, 9)
    assert a.red == ["UNINSTALL"] and a.note == "harness defect, not an installer result"
    assert b.red == [] and b.cost_usd == 0.28 and b.owner_questions == 12


def test_real_log_parses_every_run_line():
    from botracer_eval.cli import DEFAULT_LOG

    text = DEFAULT_LOG.read_text()
    lines = [l for l in text.splitlines() if l[:4] == "2026"]
    assert len(parse_log(text)) == len(lines)


def test_parses_models_field_and_unknowns():
    line = ("2026-10-27T10:00 | INSTALL.md abc | solo #1 | 5/5 | all green | owner 1 calls/2 q | $1.00 | d/1"
            " | models: installer=claude-opus-5-5 owner=? cli=2.1.280")
    (r,) = parse_log(line)
    assert (r.installer_model, r.owner_model, r.cli) == ("claude-opus-5-5", None, "2.1.280")
    assert r.run_dir == "d/1"
