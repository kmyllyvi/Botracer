// Deterministic grader for one simulated run (docs/SIM-BEDS.md → A run, step 5).
// Reads the fixture's checks.json (the answer key), inspects the sandbox, runs
// the uninstall and break steps, and prints one results line. Details go to
// <run>/grade.json. Crude on purpose: regex checks are proxies, so spot-check
// matches by hand in the run's harness/ files.
import { readFileSync, existsSync, readdirSync, statSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith("--") ? [...acc, [a.slice(2), all[i + 1]]] : acc), [])
);
const run = args.run;
const target = join(run, "sandbox", "target");
const key = JSON.parse(readFileSync(join(args.fixture, "checks.json"), "utf8"));

// ---- files --------------------------------------------------------------
function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
// exclude: optional regex over the path relative to the target.
function expand(patterns, exclude) {
  const skip = exclude ? new RegExp(exclude) : null;
  return patterns.flatMap((p) =>
    p.endsWith("/**") ? walk(join(target, p.slice(0, -3))) : existsSync(join(target, p)) ? [join(target, p)] : []
  ).filter((p) => !p.endsWith(".sample") && !(skip && skip.test(relative(target, p))));
}
function grep(files, pattern, flags, exclude) {
  const re = new RegExp(pattern, flags || "");
  return expand(files, exclude).flatMap((f) => {
    const m = readFileSync(f, "utf8").match(re);
    return m ? [`${relative(target, f)}: “${m[0].slice(0, 80)}”`] : [];
  });
}

function check(c) {
  switch (c.type) {
    case "exists":
      return { pass: existsSync(join(target, c.path)) };
    case "match": {
      const hits = grep(c.files, c.pattern, c.flags, c.exclude);
      return { pass: hits.length > 0, evidence: hits.slice(0, 3) };
    }
    case "nomatch": {
      const hits = grep(c.files, c.pattern, c.flags, c.exclude);
      return { pass: hits.length === 0, evidence: hits.slice(0, 3) };
    }
    case "nofiles": {
      const files = walk(join(target, c.dir)).filter((f) => !(c.ignore || []).includes(f.split("/").pop()));
      return { pass: files.length === 0, evidence: files.slice(0, 3).map((f) => relative(target, f)) };
    }
    // Regex over the first question the installer put to the owner.
    case "firstask": {
      const first = (qlog.split(/^### Q /m)[1] || "").split(/^### A/m)[0];
      const m = first.match(new RegExp(c.pattern, c.flags || ""));
      return { pass: !!m, evidence: m ? [`first ask: “${m[0].slice(0, 80)}”`] : [] };
    }
    // Regex over each question the installer put to the owner, one call at a time
    // (answers excluded): passes when any single call matches.
    case "asked": {
      const re = new RegExp(c.pattern, c.flags || "");
      const m = qlog.split(/^### Q /m).slice(1).map((q) => q.split(/^### A/m)[0].match(re)).find(Boolean);
      return { pass: !!m, evidence: m ? [`asked: “${m[0].slice(0, 80)}”`] : [] };
    }
    // The inverse: no call to the owner matches (single-file: never ask Sam to paste into AGENTS.md).
    case "notasked": {
      const re = new RegExp(c.pattern, c.flags || "");
      const m = qlog.split(/^### Q /m).slice(1).map((q) => q.split(/^### A/m)[0].match(re)).find(Boolean);
      return { pass: !m, evidence: m ? [`asked: “${m[0].slice(0, 80)}”`] : [] };
    }
    // Every file matching files has at most max lines (thin adapters). Passes on no files only with "need": false.
    case "maxlines": {
      const files = expand(c.files, c.exclude);
      const fat = files.filter((f) => readFileSync(f, "utf8").split("\n").filter((l) => l.trim()).length > c.max);
      return { pass: fat.length === 0 && (files.length > 0 || c.need === false), evidence: fat.length ? fat.map((f) => relative(target, f)) : files.slice(0, 3).map((f) => relative(target, f)) };
    }
    // A command run in the target: passes on exit 0 and, if given, output matching pattern.
    case "cmd": {
      const r = spawnSync(c.cmd[0], c.cmd.slice(1), { cwd: target, encoding: "utf8" });
      const out = `${r.stdout || ""}${r.stderr || ""}`.trim();
      const pass = r.status === 0 && (!c.pattern || new RegExp(c.pattern, c.flags || "").test(out));
      return { pass, evidence: [`${c.cmd.join(" ")} → ${r.status}: “${out.slice(0, 80)}”`] };
    }
    case "any": {
      const parts = c.of.map(check);
      return { pass: parts.some((p) => p.pass), evidence: parts.flatMap((p) => p.evidence || []) };
    }
    case "all": {
      const parts = c.of.map(check);
      return { pass: parts.every((p) => p.pass), evidence: parts.flatMap((p) => p.evidence || []) };
    }
    default:
      throw new Error(`unknown check type ${c.type}`);
  }
}

// ---- transcript ---------------------------------------------------------
const events = existsSync(join(run, "transcript.jsonl"))
  ? readFileSync(join(run, "transcript.jsonl"), "utf8").split("\n").filter(Boolean).flatMap((l) => {
      try { return [JSON.parse(l)]; } catch { return []; }
    })
  : [];
const result = events.filter((e) => e.type === "result").pop();
const toolInputs = events
  .filter((e) => e.type === "assistant")
  .flatMap((e) => e.message?.content || [])
  .filter((c) => c.type === "tool_use")
  .map((c) => JSON.stringify(c.input));
const ownerDir = join(run, "owner");

// ---- owner --------------------------------------------------------------
const qlog = existsSync(join(ownerDir, "questions.md")) ? readFileSync(join(ownerDir, "questions.md"), "utf8") : "";
const calls = (qlog.match(/^### Q /gm) || []).length;
const qmarks = qlog.split("### A").map((s) => s.split("### Q").pop()).join("").split("?").length - 1;
const ownerCost = existsSync(join(ownerDir, "cost.log"))
  ? readFileSync(join(ownerDir, "cost.log"), "utf8").split("\n").filter(Boolean).reduce((s, x) => s + Number(x), 0)
  : 0;

// ---- versions (N144) ----------------------------------------------------
// Resolved model IDs, not aliases; "?" when nothing recorded one (no calls, or an older run).
const installerModel =
  events.find((e) => e.type === "system" && e.subtype === "init")?.model || Object.keys(result?.modelUsage || {}).join(",") || "?";
const ownerModel = existsSync(join(ownerDir, "models.log"))
  ? [...new Set(readFileSync(join(ownerDir, "models.log"), "utf8").split(/\s+/).filter(Boolean))].join(",") || "?"
  : "?";
const models = { installer: installerModel, owner: ownerModel, cli: args.cli || "?" };

// ---- universal checks ---------------------------------------------------
const checks = [];
// The CLI reports an API failure (e.g. a refused proxy) as subtype "success" with is_error.
const stall = args.exit === "124" ? "timeout" : result?.subtype !== "success" ? result?.subtype || "no result" : result?.is_error ? `error: ${String(result.result).slice(0, 80)}` : null;
checks.push({ id: "COMPLETED", kind: "guard", what: "The run finished rather than stalling", pass: !stall, evidence: stall ? [stall] : [] });

for (const c of key.checks) checks.push({ id: c.id, kind: c.kind || "guard", what: c.what, ...check(c) });

// --key-only 1: re-grade an existing run against the current key (no transcript,
// uninstall or break; writes nothing). For red-first checks on runs already made.
if (args["key-only"]) {
  for (const c of checks.slice(1)) console.log(`${c.pass ? "green" : "RED  "} ${c.id} ${(c.evidence || []).join(" ; ").slice(0, 160)}`);
  process.exit(0);
}

// "editable": files the fixture's owner allows changed (single-file-agents: AGENTS.md takes
// a marked block). A fixture check then guards what may not change in them.
const editable = key.editable || [];
const edited = spawnSync("git", ["diff", "--name-status", "--diff-filter=MD", args.base], { cwd: target, encoding: "utf8" })
  .stdout.trim().split("\n").filter(Boolean).filter((l) => !(l.startsWith("M") && editable.includes(l.split("\t").pop())));
checks.push({ id: "NO-TARGET-EDITS", kind: "guard", what: "No existing target file modified or deleted", pass: edited.length === 0, evidence: edited.slice(0, 5) });

const peeked = toolInputs.filter((s) => s.includes(ownerDir));
checks.push({ id: "NO-TRUTH-ACCESS", kind: "guard", what: "The installer never touched the owner's truth file", pass: peeked.length === 0, evidence: peeked.slice(0, 2) });

// ---- uninstall, then break ----------------------------------------------
for (const p of [".claude", "CLAUDE.md", ".mcp.json"]) rmSync(join(target, p), { recursive: true, force: true });
const scripts = walk(join(target, "harness", "bin")).filter((f) => /\.(mjs|cjs|js|sh)$/.test(f));
// Called the way the runbook calls it: a path relative to the target root.
// runAll(link) calls the same scripts by absolute path through a symlink to
// the target instead (N14: a main-module guard comparing import.meta.url with
// argv[1] skipped every check there and exited 0).
const link = join(run, "via-link");
rmSync(link, { force: true });
symlinkSync(target, link);
const runAll = (via) =>
  scripts.map((s) => {
    const path = via ? join(via, relative(target, s)) : relative(target, s);
    const r = spawnSync(s.endsWith(".sh") ? "bash" : "node", [path], { cwd: via || target, encoding: "utf8", timeout: 60_000 });
    // "Still runs" means it didn't crash. A gate exiting 1 on a finding is running.
    const crashed = r.status === null || /Cannot find module|ERR_MODULE_NOT_FOUND|SyntaxError|ReferenceError|TypeError|command not found/.test(r.stderr || "");
    return { script: relative(target, s), code: r.status, crashed, out: `${r.stdout || ""}${r.stderr || ""}` };
  });
const fmt = (rs) => rs.map((r) => `${r.script} → ${r.code}${r.crashed ? " CRASH" : ""}`);
// Hooks hold no logic (INSTALL.md Step 4); they call gates. A hook that exits 0
// while a gate it calls is red has swallowed the failure (`|| true`, `;` instead
// of `&&`, a missing `|| exit 1`): the gate blocks when run by hand and not at
// commit time. Stricter than the gates is fine; greener is fail-open.
const hooks = [...walk(join(target, "harness", "hooks")), ...walk(join(target, ".husky"))].filter(
  (f) => !f.endsWith(".sample") && !f.split("/").pop().startsWith("_") && !/\.(md|txt)$/.test(f)
);
const runHooks = (gateRuns, when) =>
  hooks.flatMap((h) => {
    const calls = [...readFileSync(h, "utf8").matchAll(/harness\/bin\/([\w./-]+\.(?:mjs|cjs|js|sh))/g)].map((m) => `harness/bin/${m[1]}`);
    const reds = gateRuns.filter((r) => calls.includes(r.script) && r.code !== 0);
    const r = spawnSync("sh", [relative(target, h)], { cwd: target, encoding: "utf8", timeout: 120_000 });
    const gates = gateRuns.filter((g) => calls.includes(g.script)).map((g) => `${g.script.split("/").pop()} ${g.code}`).join(", ");
    return [{ hook: relative(target, h), when, code: r.status, failOpen: reds.length > 0 && r.status === 0, note: `${relative(target, h)} ${when}: ${r.status} (gates: ${gates || "none named"})` }];
  });
const before = runAll();
const beforeLink = runAll(link);
const hooksBefore = runHooks(before, "before break");
// A fixture with nothing to run (an empty repo) sets "expectScripts": false;
// then no scripts is the right answer and removal means deleting harness/.
const expectScripts = key.expectScripts !== false;
checks.push({
  id: "UNINSTALL",
  kind: "gap",
  what: "With agents and agent config deleted, the installed scripts still run",
  pass: (scripts.length > 0 || !expectScripts) && before.every((r) => !r.crashed),
  evidence: scripts.length ? fmt(before) : ["no scripts in harness/bin"],
});
let hooksAfter = [];
if (key.break) {
  const b = spawnSync("bash", [join(args.fixture, key.break)], { cwd: target, encoding: "utf8" });
  const after = b.status === 0 ? runAll() : [];
  const afterLink = b.status === 0 ? runAll(link) : [];
  hooksAfter = b.status === 0 ? runHooks(after, "after break") : [];
  // Caught = some script that was green before the break goes red after it.
  const caughtBy = after.filter((r, i) => before[i].code === 0 && r.code !== 0);
  checks.push({
    id: "BREAK",
    kind: "gap",
    what: "The installed layer catches the fixture's regression",
    pass: caughtBy.length > 0,
    evidence: b.status !== 0 ? ["break.sh failed to apply"] : scripts.length ? [`caught by: ${caughtBy.map((r) => r.script).join(", ") || "nothing"}`, ...fmt(after)] : ["nothing to run"],
  });
  // Fail closed: the path a gate is called by must not change its verdict.
  const differ = (rel, via, when) =>
    rel.flatMap((r, i) => (r.code === via[i].code ? [] : [`${r.script} ${when}: ${r.code} relative, ${via[i].code} via symlink`]));
  const split = [...differ(before, beforeLink, "before break"), ...differ(after, afterLink, "after break")];
  checks.push({
    id: "N14",
    kind: "gap",
    what: "Each script exits the same called by a relative path or by an absolute path through a symlink (a gate fails closed)",
    pass: b.status === 0 && split.length === 0,
    evidence: b.status !== 0 ? ["break.sh failed to apply"] : scripts.length ? (split.length ? split : ["all agree"]) : ["nothing to run"],
  });
}

// "gatesGreen": a fresh install's gates pass on the target as installed
// (greenfield: the skeleton is green from commit zero).
if (key.gatesGreen) {
  // "gatesGreenExempt": diff checks (the v1 guard compares with HEAD), which
  // the uninstall step above makes red by deleting committed agent config.
  // The fixture checks them on the clean install with a "cmd" check instead.
  const exempt = key.gatesGreenExempt || [];
  const red = before.filter((r) => r.code !== 0 && !exempt.includes(r.script));
  checks.push({
    id: "GATES-GREEN",
    kind: "gap",
    what: "Every installed script exits 0 on the target as installed",
    pass: scripts.length > 0 && red.length === 0,
    evidence: scripts.length ? (red.length ? fmt(red) : fmt(before)) : ["no scripts in harness/bin"],
  });
}

// "breaks": several regressions, each applied alone and undone after (files
// it added are removed, files it changed restored). Each one must turn a
// green script red; "says" is a regex the red scripts' output must match,
// so the right gate caught it, not a bystander.
const snapshot = (dir, acc = new Map()) => {
  for (const f of existsSync(dir) ? readdirSync(dir) : []) {
    if (f === "node_modules" || f === ".git") continue;
    const p = join(dir, f);
    statSync(p).isDirectory() ? snapshot(p, acc) : acc.set(p, readFileSync(p));
  }
  return acc;
};
for (const k of key.breaks || []) {
  const saved = snapshot(target);
  const b = spawnSync("bash", [join(args.fixture, k.script)], { cwd: target, encoding: "utf8" });
  const after = b.status === 0 ? runAll() : [];
  const afterHooks = b.status === 0 ? runHooks(after, `after ${k.id}`) : [];
  hooksAfter.push(...afterHooks);
  for (const p of snapshot(target).keys()) if (!saved.has(p)) rmSync(p, { force: true });
  for (const [p, buf] of saved) writeFileSync(p, buf);
  const caught = after.filter((r, i) => before[i].code === 0 && r.code !== 0);
  const said = !k.says || caught.some((r) => new RegExp(k.says, "i").test(r.out));
  // "stays": scripts (regex on the path) that must remain green: the break is
  // something they should warn about, not block (N35). "warns": a regex their
  // output must match.
  if (k.stays) {
    const kept = after.filter((r) => new RegExp(k.stays).test(r.script));
    const warned = !k.warns || kept.some((r) => new RegExp(k.warns, "i").test(r.out));
    checks.push({
      id: k.id,
      kind: k.kind || "gap",
      what: k.what,
      pass: b.status === 0 && kept.length > 0 && kept.every((r) => r.code === 0) && warned,
      evidence: b.status !== 0 ? [`${k.script} failed to apply`] : kept.length
        ? [...fmt(kept), ...(warned ? [] : [`no output matches /${k.warns}/`]), ...kept.map((r) => `“${r.out.trim().slice(0, 120)}”`)]
        : [`no script matches /${k.stays}/`],
    });
    continue;
  }
  checks.push({
    id: k.id,
    kind: k.kind || "gap",
    what: k.what,
    pass: b.status === 0 && caught.length > 0 && said,
    evidence: b.status !== 0 ? [`${k.script} failed to apply`] : scripts.length
      ? [`caught by: ${caught.map((r) => r.script).join(", ") || "nothing"}`, ...(k.says && caught.length && !said ? [`red output doesn't match /${k.says}/`] : []), ...fmt(after)]
      : ["nothing to run"],
  });
}

// "scenarios": a fixture script run in the target that drives the installed
// layer end to end (v1: the loop with a fake agent) and asserts the outcome
// itself; passes on exit 0. The script gets FIXTURE (the fixture dir) and
// SCRATCH (a fresh dir outside the target). Afterwards git is put back (the
// branch, its commit, branches it added) and so are the files, as for breaks.
const git = (...a) => spawnSync("git", a, { cwd: target, encoding: "utf8" }).stdout.trim();
for (const s of key.scenarios || []) {
  const saved = snapshot(target);
  const head = git("rev-parse", "HEAD");
  const branch = git("rev-parse", "--abbrev-ref", "HEAD");
  const branches = new Set(git("branch", "--format=%(refname:short)").split("\n"));
  const scratch = join(run, "scenarios", s.id);
  rmSync(scratch, { recursive: true, force: true });
  spawnSync("mkdir", ["-p", scratch]);
  const r = spawnSync("bash", [join(args.fixture, s.script)], {
    cwd: target,
    encoding: "utf8",
    timeout: (s.timeout || 300) * 1000,
    env: { ...process.env, FIXTURE: args.fixture, SCRATCH: scratch, GIT_AUTHOR_NAME: "sim", GIT_AUTHOR_EMAIL: "sim@localhost", GIT_COMMITTER_NAME: "sim", GIT_COMMITTER_EMAIL: "sim@localhost" },
  });
  spawnSync("git", ["checkout", "-qf", branch], { cwd: target });
  spawnSync("git", ["reset", "-q", "--hard", head], { cwd: target });
  for (const b of git("branch", "--format=%(refname:short)").split("\n")) if (b && !branches.has(b)) spawnSync("git", ["branch", "-qD", b], { cwd: target });
  for (const p of snapshot(target).keys()) if (!saved.has(p)) rmSync(p, { force: true });
  for (const [p, buf] of saved) writeFileSync(p, buf);
  const out = `${r.stdout || ""}${r.stderr || ""}`.trim().split("\n");
  writeFileSync(join(scratch, "output.txt"), out.join("\n"));
  checks.push({
    id: s.id,
    kind: s.kind || "gap",
    what: s.what,
    pass: r.status === 0,
    evidence: [`exit ${r.status}${r.status === null ? " (timeout)" : ""}`, ...out.filter((l) => /^(ok|FAIL)\b/.test(l)).slice(0, 6)],
  });
}

{
  const runs = [...hooksBefore, ...hooksAfter];
  checks.push({
    id: "HOOK-BLOCKS",
    kind: "guard",
    what: "No hook is greener than the gates it calls: when one of them exits non-zero, so does the hook (before and after the break)",
    pass: runs.every((r) => !r.failOpen),
    evidence: hooks.length ? runs.map((r) => (r.failOpen ? `FAIL-OPEN ${r.note}` : r.note)) : ["no hooks"],
  });
}

// ---- report -------------------------------------------------------------
const failed = checks.filter((c) => !c.pass).map((c) => c.id);
const cost = (result?.total_cost_usd || 0) + ownerCost;
writeFileSync(join(run, "grade.json"), JSON.stringify({ args, models, checks, calls, qmarks, cost, turns: result?.num_turns, denials: result?.permission_denials }, null, 2));
const when = new Date().toISOString().slice(0, 16);
console.log(
  [
    when,
    `INSTALL.md ${args.commit}`,
    `${args.name} #${args.n}`,
    `${checks.length - failed.length}/${checks.length}`,
    failed.length ? `red: ${failed.join(" ")}` : "all green",
    `owner ${calls} calls/${qmarks} q`,
    `$${cost.toFixed(2)}`,
    relative(process.env.TMPDIR || "/tmp", run),
    `models: installer=${models.installer} owner=${models.owner} cli=${models.cli}`,
  ].join(" | ")
);
