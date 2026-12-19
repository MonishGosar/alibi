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
| Validate competition requirements | Genuine Tirion-led development, public GitHub repo, passing main gate, six unattended hours and a real demo of at most three minutes | Open |

## Decision from the pilot

The local selector caught **11/14** held-back edits, ahead of random sampling at **9.1 expected**, behind the ordered **13/14** control. Keep the lightweight control in every run. The separate follow-up patch caught all 14 known faults with three additional tests. The follow-up score cannot measure generalization.

The live run used six Tirion completions through two Omega agents per target, locally on Qwen3 1.7B. It took about 3½ minutes. One proposal passed the input checks. Two were rejected. No model-authored probe made the final selection. Detection totals matched the no-model control. Keep the local control as the default until the extra model work pays off.

## Selector revision

The [revised selector](evidence/selector/) caught **14/14** on the original tasks, with six generated tests per target and no repair pass needed. The separate retry fixture scored **4/5**. Its missed zero-limit case is a concrete example of a gap that remains. [See the experiment record](research/NOTES.md).

## Next experiment

Freeze new applications and evaluation edits before making another selection change. Compare ALIBI against existing tests, equal-count hand-selected probes, an actual one-pass coding agent and uniform sampling. Record actual model requests, elapsed time, test counts and rejected suggestions. Keep the simplest method that wins consistently. Increase autonomous workloads only with real independent work queued.

## Short demo

1. Show an invoice settlement where posting by row position rather than by invoice ID produces the wrong balance for each person. The sum still reconciles.
2. Inspect the failing witness in the report. Show the test-only diff and replay it against both versions.
3. Interrupt the Omega run and restart. Compare the experiment IDs before and after the interruption.
4. Show the pilot’s three misses and contrast its repairs with the revised 14/14 result before follow-up. Include actual overnight evidence and live gate only when available.
