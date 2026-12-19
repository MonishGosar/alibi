# ALIBI | Execution plan

**Goal** — Find a change that passes the current tests and deliver a regression test that fails on that change while keeping the original code green.

| Step | Evidence | State |
| --- | --- | --- |
| Establish a small reproducible benchmark | Three synthetic JS modules, nine baseline checks, independent validators and reference functions | Complete |
| Challenge the tests | Generate syntax-tree mutations, freeze six tests per target and compare with a same-size control | Complete |
| Verify outcomes | Apply test-only patches in clean folders and execute against originals and held-back faults | Complete |
| Exercise recovery | Send a real SIGKILL mid-job and check unique completion IDs after restart | Complete |
| Improve selection | Reproduce 14/14 before follow-up on the three public projects with the original budget | Complete |
| Measure generalization | Compare with equal-budget controls on independently prepared targets | Open |
| Record the unattended run | [6h 03m 35s of work and separate restart proof](evidence/night-shift/README.md) | Complete |
| Confirm eligibility and submit | [Tooling disclosure, form and remaining steps](docs/NIGHT-SHIFT.md) | Open |

## Decision from the pilot

The local selector caught **11/14** held-back edits, ahead of random sampling at **9.1 expected**, behind the ordered **13/14** control. Keep the lightweight control in every run. The separate follow-up patch caught all 14 known faults with three additional tests. The follow-up score cannot measure generalization.

The live run used six Tirion completions through two Omega agents per target, locally on Qwen3 1.7B. It took about 3½ minutes. One proposal passed the input checks. Two were rejected. No model-authored probe made the final selection. Detection totals matched the no-model control. Keep the local control as the default until the extra model work pays off.

## Selector revision

The [revised selector](evidence/selector/) caught **14/14** on the original tasks, with six generated tests per target and no repair pass needed. The separate retry fixture scored **4/5**. Its missed zero-limit case is a concrete example of a gap that remains. [See the experiment record](research/NOTES.md).

## Overnight evaluation

The first 20 fresh synthetic policies yielded 69/80 with Tirion and Omega and 66/80 without model proposals. Four follow-up tests raised detection to 74/80. The [morning report](evidence/night-shift/README.md) lists the six remaining gaps. All scores exclude repeated input pools.

## Next experiment

Freeze new applications and evaluation edits before making another selection change. Compare ALIBI against existing tests, equal-count hand-selected probes, an actual one-pass coding agent and uniform sampling. Record actual model requests, elapsed time, test counts and rejected suggestions. Keep the simplest method that wins consistently. Increase autonomous workloads only with real independent work queued.

## Short demo

The [88-second demo](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/demo.mp4) follows a day-60 refund through test selection and replay. It includes Tirion coding, a live Omega handoff, the recovery drill and the morning handover.
