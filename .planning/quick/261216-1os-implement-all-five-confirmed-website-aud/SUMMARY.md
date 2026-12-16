---
quick_id: 261216-1os
plan: 261216-1os-PLAN.md (revision 4, approved 2026-12-16T02:12:41-05:00)
base_commit: 065c8965d5c52bda625d163faf87484a15359946
branch: hermes-subagent/subagent-sa-0-4f0b36e4
worktree: /Users/lorenzleslie/Documents/Projects/Jelly/lorenzespinosa.github.io/.worktrees/subagent-sa-0-4f0b36e4
requirements: [F-004, F-002, F-001, A-001, F-003]
f003_branch: fallback
status: complete
---

# 261216-1os: five Astra audit fixes

Every finding now has a browser assertion that failed at RED for the plan's stated reason and passes in the final run. F-003 took the **fallback** branch, which scripted isolation CONFIRMED in 3 of 3 runs, so it is **GREEN**.

| Finding | Verdict | RED (primary) | Final |
|---------|---------|---------------|-------|
| F-004 assessment footer at root text 200% | GREEN | 390: exactly Automation assessment, Law firm automation, Missed Call Rescue, Small business AI outside `.foot-in`. 320: 6 labels outside, and LinkedIn 226.59–328.31 clipped by the 320 viewport. 768: Law firm automation outside; overlaps Missed Call Rescue~Shift Desk 2.02px and Automation assessment~GitHub 58.05px. 1440: Automation assessment~GitHub 23.13px | All 16 containment, non-overlap, contact-visible and no-hscroll checks PASS at 320/390/768/1440. F004-CTRL 100% geometry equals RED within 0.5px at 390/768/1440 |
| F-002 reduced-motion Play demo | GREEN | First frame after Play: 0 badges and no finished nodes on `/` and `/index.html` | First frame: 5 main nodes run+done, 4 badges, Fallback idle, 0 pulses, unchanged 1500ms later and after a second click. It equals the normal-motion end state. The queued auto-run is suppressed after a live switch. Normal replay is unchanged on both aliases |
| F-001 Shift Desk first paint | GREEN | `#supporting` painted at 188.22 vs settled 701.22 (1366, cpu5). Post-FCP cls 0.2464 (1366 cpu5), 0.2464 (1366 reduced), 0.5732 (390), 0.3238 (768), 0.2661 (1366, root text 200%) | Every target is `hidden-pending` or settled. cls 0.000488 / 0 / 0.000282 / 0.000197 / 0.001366. F001-FAIL (engine-missing, engine-throws, reserve-throws, reserve-throws with `#queue-ticket`), F001-LATE, F001-HASH and F001-CTRL PASS. No `--provisional` was needed |
| A-001 assessment first question | GREEN | `.as-q` absent. Next 481.73→959.64 (768), 500.77→978.67 (390), 242.09→725.78 (1366), 582.23→1450.08 (768, root text 200%). cls 0.2100 / 0.1729 / 0.0454 / 0.3125 | Inert fieldset painted in the viewport with 7 options; Next moves 0px; cls 0 in all 4 held and 3 natural runs. Pre-init click checks nothing and moves no focus; post-init click works. The no-JS state equals the RED baseline |
| F-003 article reflow on late display face | GREEN (fallback) | `#main` moved 64.64px; checkpoint font Helvetica; face0-attributed shift 0.0941 | `#main` moves 0px; checkpoint font Arial (Bricolage Fallback); face0 shift 0; settled font Bricolage Grotesque 96pt ExtraBold with the RED line boxes |

F-003 cls vs full-cls (held face0, 1366x768):

| Run | face0-attributed cls | post-FCP cls | full-cls |
|-----|----------------------|--------------|----------|
| RED | 0.094096 | 0.094096 | 0.094096 |
| Final | 0 | 0.000484 | 0.000484 (pre-checkpoint only) |

The control article load keeps its pre-FCP 0.101275 shift (IMG.object/MAIN#main). It happens before first paint, outside the F-003 mechanism, and is unchanged.

## Isolation (evidence/isolation)

`--isolate=F003 --runs=3` gave the verdict CONFIRMED → `{"branch":"fallback"}`.
- hold-face0 painted Helvetica in every run, `#main` moved 64.64px, and face0-attributed shift was 0.094096 (sources include MAIN#main).
- control, hold-face1 and hold-art-svg moved 0px, kept their line boxes and had 0 face0 shift.
- abort-face0 settled on Helvetica with a 280px h1 against 210px for control.

## Commits

| Task | Hash | Message |
|------|------|---------|
| 1 test | e8f6dff | test(261216-1os): add browser regressions for five audit defects |
| 1 fix | 6641b2b | fix(261216-1os): let assessment footer links wrap at enlarged text |
| 2 test | 27487a8 | test(261216-1os): require inert first question and bounded Shift Desk gate |
| 2 fix | f18bec0 | fix(261216-1os): ship an inert first assessment question with the page |
| 2 fix | 21057e3 | fix(261216-1os): gate Shift Desk support content until the desk mounts |
| 3 test | b4c8151 | test(261216-1os): keep the inline workflow editor in sync with js/editor.js |
| 3 fix | 7c00c3c | fix(261216-1os): show the finished demo run when motion is reduced |
| 3 test | eb45b43 | test(261216-1os): report isolation shift sums from recorded rows (deviation, below) |
| 3 fix | d44a328 | fix(261216-1os): give coral headings the metric-matched fallback |

The docs commit (this file plus evidence) follows these.

## Gates

- `node --test tests/*.test.cjs`: 91 tests, 91 pass, 0 fail (81 existing + 10 new).
- Final harness `--baseline=red --f003-branch=fallback` → evidence/green-final: exit 0, 119 PASS, 8 RECORDED, 0 PROVISIONAL.
- `git diff --check 065c896..HEAD`: clean. The branch file-count gate gives `fallback [1, 0]` (exit 0).
- Allowlist/gzip gate gives `fallback []` (exit 0). Gzip deltas in bytes: automation-assessment/index.html +237, coral.css +8, index.html +111, js/editor.js +115, shift-desk/index.html +336, styles/assessment.css +20. All are ≤ 512.
- Main checkout: `.gitignore` `+.worktrees/` count is 1, and status lists only ` M .gitignore`. No upstream, and nothing was pushed.

## Deviations

1. **Harness reporting fix (eb45b43).** The first isolation run's ISOLATION.md printed `NaN` for the pre-checkpoint and other-post-checkpoint columns: it summed rounded `{t,v}` rows with the `.value` reducer. The verdict was unaffected, because it uses unrounded `face0Sum`. I fixed only the table, committed it as a test commit, and re-ran the isolation. The committed evidence/isolation is from the re-run, which gave the same verdict.
2. **Final gate attempt 1 failed on a noisy guard. It is kept, not hidden.** evidence/green-final-attempt1 has exitCode 1, from a single FAIL: `F003-CTRL.other-pages.no-regress`, where `/projects/` post-checkpoint cls was 0.014015 against RED 0.008056 + 0.005.
   - Every post-checkpoint shift on `/projects/` comes from `SPAN.wv-agent-tag`, a running animation. None comes from a heading.
   - The base coral.css measures 0.006758–0.01595, and the fallback measures 0.007027–0.014015, from the same source.
   - The raw values and sources are in evidence/f003-ctrl-noise/projects-noise.json.
   - The unchanged final command was re-run once into evidence/green-final and exited 0, with `/projects/` at 0.007578.
   - The guard threshold was not changed.
3. **Intermediate green runs in subdirectories.** Tasks 2 and 3 both write evidence/green. To keep the earlier GREEN runs from being overwritten, they are in evidence/green/task1-F004, green/task2-A001 and green/task3-F002. evidence/green itself is the full Task 2 command run, which passed strict. green-provisional was not used.
4. **Node RED grouping.** Guard-type assertions are folded into the two new assessment tests so that each new test fails at HEAD, as evidence/red/node-task2.log shows (8 new tests fail, 81 pass). These guards are the single noscript inside `.as-body`, render() output never inert, and zero `.reveal`.
5. **Guard mutation check.** I removed the autoRun reduced-motion re-check in a scratch run (not committed). `F002-LIVE.home.queued-timer-suppressed` FAILed with "queued autoRun ran after the switch", which shows the guard is live.

## Trade-offs and limits

- **F001-LATE:** if the engine arrives after 4000ms, the desk is never mounted. The page then reads as the no-JS layout (intro, supporting details, case studies, footer), without the noscript sentence. F001-LATE checks that the support content is visible at 4300ms and that nothing shifts after release.
- **F001-RESIZE** is a diagnostic. After settle, a root font-size change to 32px records a postLoadResize of 0.155917, and `#ticket-detail` keeps min-height 497px. This post-load resize path is unchanged by design and is not an acceptance target.
- **Test environment:** headless Chrome 159.0.8154.59 only. Not tested: physical devices, true browser zoom (root text 200% is the root font size), screen readers, Safari or Firefox.
- **held-\* and natural-\* runs** are forced diagnostic shapes, not field frequencies.
- No push, deploy, install, live-site request or main-checkout edit was made.
