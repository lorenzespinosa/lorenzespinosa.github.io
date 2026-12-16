---
phase: quick-261216-1os
verified: 2026-12-16T08:07:40Z
status: passed
score: 6/6 must-haves verified
behavior_unverified: 0
overrides_applied: 0
source_commit: a6be1d5f7786b22f99a35bebe7e676c85b357193
browser_source_commit: 4fe29e35fabcfc75985d93f90b11da2fc36d0b4d
covered_files: [".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/261216-1os-PLAN.md", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/SUMMARY.md", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/A001-CTRL.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/A001-PREINIT.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/A001.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F001-CTRL.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F001-FAIL.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F001-HASH.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F001-LATE.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F001-RESIZE.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F001.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F002-CTRL.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F002-LIVE.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F002.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F003-CTRL.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F003.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F004-CTRL.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/F004.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/boundary-checks.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/diff-check.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/projects-pairs.json", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/run.log", ".planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence/verification-astra/summary.json", "automation-assessment/index.html", "coral.css", "index.html", "js/editor.js", "shift-desk/index.html", "styles/assessment.css", "tests/assessment-layout.test.cjs", "tests/browser/audit-fixes.cjs", "tests/editor-sync.test.cjs", "tests/shift-desk-guide.test.cjs"]
covered_digest: "v4:sha256:52315225895b5689890564c73100a6309eb13a75b245725576fecc67455fd55e"
re_verification:
  previous_status: gaps_found
  previous_score: 5/6
  gaps_closed:
    - "git diff --check over the branch is clean"
  gaps_remaining: []
  regressions: []
---
# Quick 261216-1os: independent verification

**VERIFIED — local merge gate clear.** All five behavioral findings and the branch hygiene requirement pass. The `/projects/` control remains noisy on both base and source; see F-003. No override applied.

## Focused re-verification

- Checked out `hermes-subagent/subagent-sa-0-4f0b36e4` tip `a6be1d5f7786b22f99a35bebe7e676c85b357193` on isolated verifier branch `hermes-subagent/subagent-sa-0-e7a938cf`. The unfiltered `git diff --check 065c8965d5c52bda625d163faf87484a15359946..HEAD` exited 0 with no output. Fresh `node --test tests/*.test.cjs`: 91/91 passed, none skipped.
- `git diff --name-status 4fe29e3..a6be1d5` contains only this report, 21 files under `evidence/verification-astra/`, and `evidence/red/node-task2.log`. `git diff --exit-code 4fe29e3..a6be1d5 -- . ':(exclude).planning'` exited 0. No production, test, harness or threshold changes.
- `68411d1` has the identical Git tree as the original verifier commit `052a33c`. Only the RED Node log differs between that tree and `a6be1d5`: nine whitespace-only lines removed and three emptied. All 413 nonblank lines are byte-identical and in the same order. `diff-check.json` documents the original failure at `4fe29e3`, not the current gate.
- Browser results below were collected at `4fe29e35fabcfc75985d93f90b11da2fc36d0b4d`, not rerun for this documentation-only correction. Rechecked the unchanged GSD fingerprint, the original browser summary and the paired control sources. The approved quick plan supplies the requirements; SUMMARY was checked against Git and raw observations. Evidence paths below refer to `evidence/verification-astra/` unless otherwise specified. Headless Chrome 159.0.8154.59; loopback only.

## Original browser verification and gate commands

```sh
Q=.planning/quick/261216-1os-implement-all-five-confirmed-website-aud/evidence
node --test tests/*.test.cjs
B=$(node -e "process.stdout.write(require('./$Q/isolation/verdict.json').branch)")
test "$B" = fallback && node tests/browser/audit-fixes.cjs --baseline=$Q/red --f003-branch="$B" --out=$Q/verification-astra
node -e "const s=require('./$Q/verification-astra/summary.json');process.exit(s.exitCode===0&&!Object.values(s.assertions).some(a=>a.outcome==='PROVISIONAL')?0:1)"
git diff --check 065c8965d5c52bda625d163faf87484a15359946..HEAD
```

- Node v24.18.0: exit 0, **91/91 passed**, no skips, failures, cancellations or TODOs. Browser and summary check: exit 0 on the first independent full run, **119 PASS, 8 RECORDED**, no FAIL, ERROR or PROVISIONAL (`summary.json`, `run.log`). No expected failures in this run.
- `evidence/red/summary.json`: HEAD `dd8e0e0`, production identical to base; 37 FAIL exactly matching `expectFail`, 61 PASS, 29 RECORDED, no setup errors. The same 127 assertion IDs were present in the independent run; all 37 RED failures passed. `evidence/red/node-task2.log` records 81 passes and eight failures. The browser test change after RED (`eb45b43`) only corrected the isolation table's rounded-row sum, not its gate.
- **Branch hygiene: VERIFIED.** The unfiltered check above now passes at `a6be1d5`; the original failure and its resolution are documented in the focused re-verification.
- Plan branch-count and allowlist/gzip commands: both exit 0, `fallback [1,0]`, no unexpected files. Gzip deltas in bytes: `automation-assessment/index.html` +237, `coral.css` +8, `index.html` +111, `js/editor.js` +115, `shift-desk/index.html` +336, `styles/assessment.css` +20 (limit +512 each). Four allowed test files. No ROI, claim, copy, analytics, route, dependency or deployment change; the static question duplicates existing content. No edits outside this worktree, no upstream, main ref still at base. Per isolation instructions I did not inspect the main checkout's dirty files or assert its local `.gitignore` state. No push, merge or deploy.

## Observable truths, artifacts and wiring

### F-004 VERIFIED: enlarged-text footer

`styles/assessment.css:99-101` keeps navigation nowrap but lets `.assessment-page .foot-links a` wrap anywhere. `F004.json` uses actual nonempty DOM Range fragments after font readiness and footer end alignment. RED: six outside at 320 including LinkedIn ending at x=328.3125; at 390 the four were Automation assessment, Law firm automation, Missed Call Rescue and Small business AI. At 768 Law firm automation escaped and two pairs overlapped; at 1440 Automation assessment overlapped GitHub.

| Viewport, 32px root | Links | Fragments | Outside horizontal limits / overlaps / clipped contacts | scrollWidth |
|---|---:|---:|---|---:|
| 320x568 | 13 | 25 | 0 / 0 / 0 | 320 |
| 390x844 | 13 | 19 | 0 / 0 / 0 | 390 |
| 768x1024 | 13 | 16 | 0 / 0 / 0 | 768 |
| 1440x900 | 13 | 14 | 0 / 0 / 0 | 1440 |

All 74 fragments also fit the padded content bounds within 0.5px. `F004-CTRL.json` at 100% is exactly equal to RED for all border boxes and fragments at 390/768/1440. Scope clarification: plan lines 326-333 require horizontal containment for all links and both axes for LinkedIn/Email. At 320 the footer is taller than the screen: parts of four earlier links are above the viewport when bottom aligned, not horizontally clipped. LinkedIn spans x=164..265.72 and Email x=18..85.36, both in view. A separate reachability check scrolled each of the 13 links fully into view (`boundary-checks.json`); it did not substitute for the plan's single-offset check.

### A-001 VERIFIED: first question without insertion

`automation-assessment/index.html:1,134-135` sets `.js` before theme initialization and supplies one inert fieldset after the only noscript. `js/assessment.js:88-102,246` replaces `.as-body` with live step 0 and focuses legends on navigation. `tests/assessment-layout.test.cjs` compares the static fieldset to actual render output except inert. `styles/assessment.css:101` hides it when JS is off.

`A001.json`: only `/js/assessment.js` held; FCP preceded each checkpoint. At 768/390/1366/768 doubled text, seven choices and an intersecting fieldset replaced RED absence. Next had moved 481.73 to 959.64 at 768; worst sampled delta now 0px in all four. Post-FCP non-input sums: 0 / 0 / 0 / 0.000059; the three natural checks also passed. `A001-PREINIT.json` measured-center mouse click: zero checked, focus stayed outside, direct focus failed, Next disabled; after init checked and enabled. `A001-CTRL.json`: both motions at 390/768 advanced to focused Q2 and restored Q1 selection. JS disabled: message and mail link visible, zero displayed fieldsets, unchanged control state and geometry.

### F-001 VERIFIED: bounded Shift Desk release

`shift-desk/index.html:1,218,780,1123-1139,1158-1175`: head gate hides following siblings and footer without removing boxes. Hidden desk contains the queue. Mount checks late state; render, reveal and first reserve are guarded; successful return releases before font/observer setup and hash focus. Rollback hides both, clears the reservation, removes measurement clones and rethrows; outer catch releases on earlier exceptions. DOMContentLoaded clears the timer and gate. Timer marks a pending desk late at 4000ms.

- `F001.json`: RED #supporting 188.22 to 701.22 at 1366 CPU5, shift 0.246365. Every held run had seven hidden-pending targets and usable settled content. Post-FCP sums at CPU5, reduced, 390, 768 and 1366 doubled text: 0.000488 / 0.000488 / 0.000282 / 0 / 0.001366, all below 0.01.
- `F001-FAIL.json`: missing engine, mount throw and both reserve throws including `#queue-ticket` recovered by DCL+500ms. Injected exceptions surfaced; desk and queue hidden, empty min-height, zero clones, visible support/study/footer. RED reserve throw exposed the desk. Extra `node -e` browser checks (`boundary-checks.json`) threw once on clone removal after 497px had been assigned, with both elements visible and a clone attached: all rolled back, exception surfaced. Throwing on resize registration after commit preserved the mounted 497px desk with the gate already off.
- `F001-HASH.json` shows active, visible targets for studies and queue; the extra focus-event sample saw studies open and visible. `F001-CTRL.json` exercised begin, approve, next, reset, support and no-JS at 1366 and 390. No JS retained the message and support/footer, desk hidden.
- `F001-LATE.json`: at 4312ms during a 4500ms hold the page was released and marked late. Still no desk or queue after arrival, zero later shift entries. This deliberately leaves the static layout without the noscript sentence. `F001-RESIZE.json`: post-load 0.155917, min-height 497px before/after; separately diagnostic, not cold-load failure.

### F-002 VERIFIED: reduced-motion Play

`js/editor.js:76-112` and `index.html:2910-2947` are synchronized; `tests/editor-sync.test.cjs` checks exactly one inline copy with byte equality plus wrapping newlines. The page uses that inline copy. Click enters `run`, invalidates the old token, clears, and synchronously finishes only non-error links; both 600/900ms callbacks use `autoRun` with a live motion check.

`F002.json`, `F002-CTRL.json`, `F002-LIVE.json` and `boundary-checks.json`: both `/` and `/index.html` went from RED zero badges to five run+done nodes, four active wires, four visible badges at opacity 1 on the first trusted-click frame, fallback/error path idle and no pulse additions. Identical after 1500ms, second click and compared with normal end. Normal auto-run and replay each alias worked (cleared badges, four replay pulses). Switch at 1868.2ms after queuing at 1860.5ms with 600ms delay left zero nodes touched, badges and pulses; explicit click still finished.

### F-003 VERIFIED: article font swap and controls

`evidence/isolation/F003-ISO.json` and `verdict.json` at `eb45b43`, before the CSS change: three runs per arm. All held face0 runs used Helvetica, moved #main 678.5625 to 613.921875 (64.640625px) and shifted 0.094096 with `MAIN#main.post-main` among sources immediately after face0 responseEnd. Control, held face1 and held SVG stayed at 0px movement, stable lines and zero face0 sum. Aborted face0 settled Helvetica with 280px h1 vs control 210px. This supports fallback independently of total shift.

`coral.css:19` now names `Bricolage Fallback` defined in `styles/typography.css` using local Arial Bold/Arial at 97%. No article preload. `F003.json`: held 1201ms, FCP 56ms, checkpoint 259.6ms, face0 end 1245.7ms. CDP platform glyphs: 61 Arial-BoldMT (primary not loaded) then 61 custom Bricolage Grotesque 96pt ExtraBold. Three lines, tops and heights change by exactly 1px, #main fixed at 613.921875. Face0 / post-FCP / full sums: RED 0.094096 / 0.094096 / 0.094096; independent 0 / 0 / 0.000484. The latter is pre-FCP. Held settled lines equal RED. `F003-CTRL.json`: at 1366 and 390 exact RED settled line rectangles (three/four), lead-in, main top and article SHA-256. All four other-page settled heading boxes match RED exactly.

#### /projects/ control: variable, not evidence of a heading regression

The original `green-final-attempt1` really failed only this guard: 0.014015 vs RED 0.008056 + 0.005. Unchanged `d44a328` rerun 0.007578; independent full run 0.011938. The original guard saves aggregates, not source nodes for that specific attempt; the claim about its exact source cannot be proven retrospectively. `evidence/f003-ctrl-noise/projects-noise.json` does include separate source probes on both arms.

I repeated the control independently (`node -e` paired probe, `projects-pairs.json`): served `git show <commit>:<asset>` bytes on loopback for six alternating base/source pairs, new Chrome contexts at 1366x768 normal motion, cache off, face0 held at least 1200ms, FCP plus two frames, fonts ready and settle. Only `coral.css` differed among requested files. All settled h1 fragments were identical. Post-checkpoint non-input sums:

| Arm | Range | Median | Above original gate |
|---|---|---:|---:|
| Base | 0.006601-0.014309 | 0.009995 | 1/6 |
| Source | 0.006615-0.016445 | 0.009245 | 2/6 |

All 123 shift entries, including the three over-limit observations' entries, named only `SPAN.wv-agent-tag`. `projects/index.html:165-168,596` styles and creates those moving labels using the body font, not the changed display stack. This reproduces both passes and failures on untouched base and source. It supports an animation-sensitive guard rather than a new font regression; a single run remains noisy. No observation was discarded or tolerance changed. Independent other controls: Shift Desk 0.000213, assessment 0, law firm 0.000136.

## Verification quality and scope

GSD `verify.key-links`: 6/6. `verify.artifacts` accepted nine files and rejected the tenth path as a directory; the plan explicitly requires an evidence directory. I inspected its RED, intermediate, isolation, failed and successful final runs directly. No missing deliverable. No unresolved debt markers, disabled new tests or circular expected-value writes found. Tests use real pages, measured holds, explicit failure injection and separate RED comparisons. No additional shell probes declared. The supplemental server initially lacked a `/` mapping; the corrected read-only probe served `index.html` and completed both aliases. This did not affect the planned harness run.

### Decision Coverage

No CONTEXT.md - nothing to check.

### Advisory (New Scope, Unevidenced)

None. The evidenced `/projects/` warning and the late-engine, resize and enlarged-text limitations above remain unchanged.

These findings concern the specified Chrome diagnostics, not field frequencies, physical devices, browser zoom, assistive technology or Safari/Firefox. Keep planning and evidence private; this is not publication approval.
