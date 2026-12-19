# ALIBI

ALIBI changes a copy of a JavaScript function and runs your tests. If they still pass, it tries to write a test that catches the change.

[Watch the 88-second demo](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/demo.mp4) · [Morning report](evidence/night-shift/README.md) · [Run log](https://raw.githubusercontent.com/MonishGosar/alibi/main/runs/night-20261219/night-shift.jsonl) · [Evidence ZIP](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/evidence.zip)

## The missing day

Both [refund tests](runs/night-20261219/inputs/chargeback-mixed/baseline.json) covered customers with a 120-day extension. When we cut the standard deadline from 60 days to 59, both tests passed.

```diff
- days > (extended ? 120 : 60)
+ days > (extended ? 120 : 59)
```

Tirion suggested a standard claim on day 60. Under the [refund policy](runs/night-20261219/inputs/chargeback-mixed/contract.md), the customer was still owed **50**. The edited code paid **zero**.

ALIBI [ran the new test against both versions](runs/night-20261219/work/chargeback-mixed/live/replay.json) and saved a [test patch for review](runs/night-20261219/work/chargeback-mixed/live/chargeback-mixed/tests.patch#L10-L14).

## Try it

Run the three bundled examples on Linux with Git and Node.js 24. They work without an API key.

```sh
npm ci --ignore-scripts
npm run demo
npm run replay
```

Open `runs/demo/report.html` and inspect `runs/demo/settlements/tests.patch`. To resume an interrupted run, repeat the same command with the same files and settings.

[Reproduce the refund example](docs/guide.md#reproduce-the-refund-example) · [Run with Tirion and Omega](docs/guide.md#run-with-tirion-and-omega) · [Test your own function](docs/guide.md#test-your-own-function)

## What did Tirion add?

On 19 December 2026, Omega ran unattended for **6h 03m 35s**. Two agents used Tirion to propose scenarios and turn them into inputs. We froze six new tests per function before scoring them on 80 hidden edits across 20 synthetic functions.

| Test suite | Faults caught |
|---|---:|
| Original tests | 37/80 |
| Original + six tests selected without a model | 66/80 |
| Original + six tests selected with Tirion | **69/80** |

Tirion helped catch the refund error and two ways of mishandling [equal payments](runs/night-20261219/work/shortfall-mixed/live/shortfall-mixed/tests.patch#L10-L14). One version counted the first payment twice. The other dropped the second payment.

After disclosure, four more tests raised the score to 74/80. The [morning report](evidence/night-shift/README.md#six-checks-for-the-next-review) shows how to reproduce all six misses.

## Development

We built the prototype with Codex and used Tirion as the main coding tool for the [selector revision](research/tirion-selection.json). Tirion also wrote [parts of the recorder and report](runs/night-20261219/proof/recorder-development.json). Codex helped with fixtures, integration and testing. Kokoro narrated the demo.

[SonarQube](https://sonarcloud.io/dashboard?id=MonishGosar_alibi&branch=main) · [CI](https://github.com/MonishGosar/alibi/actions/workflows/ci.yml) · [Scoring and limitations](docs/guide.md#how-scoring-works) · [Night Shift checklist](docs/NIGHT-SHIFT.md)
