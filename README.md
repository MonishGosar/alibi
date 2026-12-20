# ALIBI

ALIBI writes regression tests for changes your JavaScript test suite would let through.

[Demo · 88 seconds](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/demo.mp4) · [Morning report](evidence/night-shift/README.md) · [Run log](https://raw.githubusercontent.com/MonishGosar/alibi/main/runs/night-20261219/night-shift.jsonl) · [Evidence ZIP](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/evidence.zip)

## The missing refund

We shortened the standard refund window by one day. The [two existing tests](runs/night-20261219/inputs/chargeback-mixed/baseline.json) still passed because both customers had extensions.

```diff
- days > (extended ? 120 : 60)
+ days > (extended ? 120 : 59)
```

Tirion suggested a standard claim on [day 60](runs/night-20261219/inputs/chargeback-mixed/contract.md). The customer was still owed 50. The edited function returned zero.

## Try it

Replay the [saved patch](runs/night-20261219/work/chargeback-mixed/live/chargeback-mixed/tests.patch#L10-L14) with Node.js 24, Git and `unzip` on Linux. No API key or `npm install` required.

```sh
git clone https://github.com/MonishGosar/alibi.git
cd alibi
npm run refund
```

```text
                  Original tests    ALIBI tests
60-day window        2/2               6/6
59-day window        2/2               5/6

Day 60 refund — expected 50, got 0
```

The replay runs on temporary copies and succeeds when it catches the missing refund.

To generate new tests, [run locally](docs/guide.md#generate-fresh-tests-locally) or [start Tirion and Omega](docs/guide.md#run-with-tirion-and-omega).

## What did the agents add?

Two Omega agents ran [unattended for 6h 03m 35s](evidence/night-shift/review.json). They used Tirion to propose edge cases and turn them into inputs. An independent reference function supplied the expected answers.

We froze six tests per function before scoring them against 80 hidden edits across 20 synthetic functions.

| Tests | Faults caught |
|---|---:|
| Original | 37/80 |
| Original + ALIBI without a model | 66/80 |
| Original + ALIBI with Tirion | **69/80** |

Tirion caught three extra faults. One was the refund deadline. The other two surfaced when a customer [paid 200 twice on a balance of 600](runs/night-20261219/work/shortfall-mixed/live/shortfall-mixed/tests.patch#L10-L14). The balance should have been 200. One version returned 0 and the other returned 400.

After disclosure, four more tests raised the score to 74/80. The [morning report](evidence/night-shift/README.md#six-checks-for-the-next-review) reproduces all six misses.

[Test your own function](docs/guide.md#test-your-own-function) · [Restart after a crash](docs/guide.md#resume-after-interruption) · [SonarQube](https://sonarcloud.io/dashboard?id=MonishGosar_alibi&branch=main) · [CI](https://github.com/MonishGosar/alibi/actions/workflows/ci.yml)

<details>
<summary>Development tools</summary>

We used Tirion as the primary coding tool for the [selector revision](research/tirion-selection.json). It also contributed [recording and reporting code](runs/night-20261219/proof/recorder-development.json). We used Codex for the prototype, fixtures, refund replay, integration, testing and documentation. Kokoro narrated the demo.

</details>
