# Morning report · 19 December 2026

**Review the warehouse rule first.** A priority delivery can appear to fit even when every bay is shut. Try four pallets, one bay, one closure. The faulty version leaves **zero** waiting. The correct answer is **four**.

![Six gaps need review after the overnight run. Four extra tests increased detection from 69 to 74 out of 80.](morning.png)

## What changed

- **32 gaps exposed.** The original tests caught 37 of 80 planted faults. The first live suite caught 69, including three the no-model control missed. [Inspect the comparison](paired.json).
- **Five more caught after disclosure.** Four follow-up tests covered five additional faults. Review the [meter](../../runs/night-20261219/work/meter-mixed/live/followup/meter-mixed/tests.patch), [expiry](../../runs/night-20261219/work/expiry-mixed/live/followup/expiry-mixed/tests.patch), [payments](../../runs/night-20261219/work/shortfall-mixed/live/followup/shortfall-mixed/tests.patch) and [queue](../../runs/night-20261219/work/queue-age-mixed/live/followup/queue-age-mixed/tests.patch) replacement patches.
- **Nothing merged.** All 144 first-pass tests passed on the originals. The [automatic gate lookup failed](../../runs/night-20261219/night-shift.jsonl) after the queue closed. The [separate retry](sonar-retry.json) confirmed SonarQube passed.

## Six checks for the next review

These examples were reproduced after the run using the disclosed faults. They do not change the benchmark. [Exact inputs and outputs](post-run.json) are available for each row.

| Area | Test next | Expected | Faulty |
|---|---|---:|---:|
| [Warehouse](../../runs/night-20261219/work/dock-mixed/live/followup/replay.json) | Four priority pallets, all bays closed | 4 waiting | 0 |
| [Claims](../../runs/night-20261219/work/chargeback-mixed/live/followup/replay.json) | Extended claim for 100 on day 121 | 0 paid | 100 |
| [Quota](../../runs/night-20261219/work/quota-mixed/live/followup/replay.json) | Request an empty batch | 0 admitted | 1 |
| [Urgent quota](../../runs/night-20261219/work/quota-mixed/live/followup/replay.json) | Request ten urgent jobs with only five reserve slots | 5 admitted | 10 |
| [Queue](../../runs/night-20261219/work/queue-age-mixed/live/followup/replay.json) | Wait 11 minutes against a 10-minute limit | 1 breach | 0 |
| [Rebates](../../runs/night-20261219/work/rebate-mixed/live/followup/replay.json) | Buy 23 units just below the 24-unit discount | 0 cents | 92 |

## Run receipts

The [original automatic handover and full reports](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/evidence.zip) include all 24 pools. The four additional pools used new inputs against repeated policies. They account for the difference between 85/96 evaluations in the automatic report and 69/80 distinct edits here.

| Record | Evidence |
|---|---|
| 11:22:32 to 17:26:08 UTC | [2,840 timestamped events](https://raw.githubusercontent.com/MonishGosar/alibi/main/runs/night-20261219/night-shift.jsonl) · [Clock samples](../../runs/night-20261219/proof/activity.jsonl) |
| 384 model calls | [Tirion sessions](../../runs/night-20261219/calls.jsonl) · [Review](review.json) |
| Frozen inputs and scoring | [Manifest](../../runs/night-20261219/proof/seal.json) · [Results](../../runs/night-20261219/results.json) · [Test output](test-proof.json) |
| Recovery after the run | [SIGKILL and restart log](recovery.txt) · [16 unique completions](recovery.json) |
| Demo | [Narrated video](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/demo.mp4) · [Captions](captions.srt) |

To audit the evidence, extract `evidence.zip` into a new directory. From that directory run `sha256sum -c --quiet SHA256SUMS` and `node verify.mjs runs/night-20261219` with Node 24. The verifier checks data consistency and continuity. The timestamps come from the runner's clocks.
