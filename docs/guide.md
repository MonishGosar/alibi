# Running ALIBI

Use Linux, Git and Node.js 24. Run commands from the repository root.

## Reproduce the refund example

Run `npm run refund` with `unzip` installed. The [replay script](../scripts/refund.mjs) takes the function and the deadline edit from the [overnight evidence](../evidence/night-shift/evidence.zip). It runs the [two original assertions](../runs/night-20261219/inputs/chargeback-mixed/baseline.json) and the [saved test patch](../runs/night-20261219/work/chargeback-mixed/live/chargeback-mixed/tests.patch) on both versions. Everything runs locally in a temporary directory. No model is called.

The original tests pass twice. The new test for the last eligible day fails on the edited copy. A successful replay exits with code zero. To inspect the raw Node assertion by hand, run the commands below. The final command deliberately exits with a failure.

```sh
run="$PWD/runs/night-20261219"
work=$(mktemp -d)
unzip -p evidence/night-shift/evidence.zip runs/night-20261219/inputs/chargeback-mixed/subject.mjs > "$work/subject.mjs"
(cd "$work" && git apply "$run/work/chargeback-mixed/live/chargeback-mixed/tests.patch")
node --test "$work/alibi.test.mjs"
sed -i 's/120:60/120:59/' "$work/subject.mjs"
node --test "$work/alibi.test.mjs"
```

The [original assertions](../runs/night-20261219/inputs/chargeback-mixed/baseline.json) both use the 120-day extension. The [new test](../runs/night-20261219/work/chargeback-mixed/live/chargeback-mixed/tests.patch#L10-L14) checks the standard deadline. Look for `0 !== 50`.

## Generate fresh tests locally

The offline demo uses three different examples and selects tests without a model.

```sh
npm ci --ignore-scripts
npm run demo
npm run replay
```

Open `runs/demo/report.html` and inspect `runs/demo/settlements/tests.patch`. The three examples contain 14 seeded faults. The replay checks that the patches expose each one.

## Run with Tirion and Omega

Install dependencies with `npm ci --ignore-scripts`. Put Tirion on your PATH, choose a model and run `tirion auth status`. The overnight run used Qwen3 4B locally. Hosted models may bill for up to two one-turn calls per round per target, including both input and output tokens.

```sh
npm run audit -- --out runs/live --builder tirion --rounds 1 --budget 6 examples/bookings examples/settlements examples/shipping
npm run replay -- runs/live
npm run followup -- runs/live
npm run verify-followup -- runs/live
npm run summary -- runs/live
```

Omega runs a planner and a builder in sequence. The planner suggests a scenario and the builder supplies a JSON input. Tirion receives the contract, a sample input and names of covered cases. Both agents have tools disabled. ALIBI rejects malformed, duplicate and out-of-contract inputs. A valid suggestion still has to earn a place in the six-test budget.

Keep employer data, customer records and secrets out of prompts. Keep the SQLite checkpoints, Omega snapshots and logs private until reviewed.

## Inspect and apply a patch

Open `runs/live/summary.html` for both passes or `runs/live/report.html` for the first pass. Filter by **Holdout** and **Survived** to see what slipped through. For the offline demo, replace `runs/live` with `runs/demo` in the replay, follow-up and summary commands.

Read `followup/changes.json` before choosing a patch. The version under `followup/<project>/` replaces the initial patch. Apply only one from the directory containing the original `subject.mjs`.

```sh
git apply --check /absolute/path/to/tests.patch
git apply /absolute/path/to/tests.patch
node --test alibi.test.mjs
```

## Resume after interruption

Repeat the exact audit command. Omega restores completed stages from its journal. SQLite tracks completed experiments and agent replies. A call interrupted before commit can run again. Reported elapsed time includes pauses.

Use a fresh output directory if the engine, inputs or settings change. Use relative paths under `runs/` without symlinks or parent traversal. The summary command also reads checked-in runs under `evidence/`.

To test recovery, run `npm run drill`. The driver kills a child process after experiment five and checks that each experiment finishes once after restart. [Recorded drill](../evidence/night-shift/recovery.txt). Repeat with `npm run drill -- runs/drill-2` in a fresh directory.

## Test your own function

Start with [the bookings fixture](../examples/bookings/). Each project needs seven files.

| File | What to supply |
|---|---|
| `subject.mjs` | A synchronous, import-free `solve(input)` |
| `oracle.mjs` | An independent `expected(input)` that computes the right answer |
| `validate.mjs` | A `valid(input)` predicate |
| `contract.md` | Allowed inputs and expected behaviour |
| `baseline.json` | Array of rows with `name`, `input`, `expected` |
| `cases.json` | Array of candidate rows with `name`, `input` |
| `hidden.json` | Array of edits with `name`, `from`, `to`. Each replacement must match once. Use `[]` to skip holdouts. |

```sh
npm run audit -- --out runs/my-run --budget 6 examples/bookings
npm run replay -- runs/my-run
```

Replace `examples/bookings` with your project path. See `npm run audit -- --help` for options.

Use small, trusted functions that handle JSON and run in both QuickJS and Node. Each input runs in a fresh QuickJS runtime with 16 MiB of memory and a 250 ms deadline inside a restricted Node worker. These limits cannot safely isolate hostile repositories. Replay runs the generated tests in Node.

## How scoring works

1. **Baseline.** A change counts as caught when an assertion fails or a valid input throws. Invalid modules are excluded. An edit can survive because it leaves behaviour unchanged.
2. **Selection.** ALIBI first covers edits it can see during discovery. It breaks ties using rare field relationships, failure patterns and changes in output across up to 32 nearby valid inputs. Neighbours guide selection without adding assertions. If the independent reference disagrees with the original, the audit stops for review.
3. **Holdout.** ALIBI freezes the selected tests before evaluating hidden edits. It rejects exact source duplicates. These small, deliberately seeded examples measure test strength under a fixed budget. They tell us little about defect rates in production.
4. **Replay.** ALIBI applies each patch in an empty directory and runs its assertions against the original and modified copies. The overnight comparison counts a fault once if the original tests or the patch catch it. The [patches alone](../evidence/night-shift/paired.json) caught 61 of 80.
5. **Follow-up.** After disclosure ALIBI can add tests for missed edits. Keep that score separate.

The **First N** comparison takes the first valid probes in source order. **Random** computes expected detections for a uniform draw of N distinct probes from the same pool. The no-model control runs the selector without Tirion proposals.

## Earlier experiments

The pilot caught 11/14 [locally](../evidence/clean/) and [with agents](../evidence/crew/). The revised selector caught 14/14 in both the [local](../evidence/selector/) and [live](../evidence/tirion/) runs. A separate [retry scheduler](../test/fixtures/retry.json) scored 4/5. See [experiment notes](../research/NOTES.md) and the [execution plan](../PLAN.md).

Run `npm run evidence`, open `runs/recorded/selector.html` and reverse the invoice order. The total stays at $60 even when a $20 payment goes to the wrong invoice.

![Payment allocation before and after reversing invoice order](settlement.png)

## Development and CI

Run `npm run check` for types and `npm test` for the test suite. Run `npm run coverage` with Git at `/usr/bin/git`. It exercises both replays in a fresh directory, checks the generated tests and writes `coverage/lcov-report/index.html`. The minimum is 90% lines and 85% branches. The model adapter test uses a local stand-in.

[CI](https://github.com/MonishGosar/alibi/actions/workflows/ci.yml) checks that the frozen patches catch all 14 development faults. It removes candidate labels and rotates input order to check for dependence on names or position.

On main, CI sends `coverage/lcov.info` to [SonarQube Cloud](https://sonarcloud.io/dashboard?id=MonishGosar_alibi&branch=main) and waits for the gate. For a fork, disable Automatic Analysis and set the repository secret `SONAR_TOKEN`. The `sonar-report` artifact records the commit, measures and unresolved issues.

To attach the public GitHub check to a local report, use a clean checkout of the analyzed main commit and a fresh demo directory.

```sh
npm run demo
npm run gate -- runs/demo --github
npm run summary
```

Pending, neutral and stale results cannot establish a pass. To query SonarQube directly, set `SONAR_PROJECT_KEY` and `SONAR_TOKEN` securely and omit `--github`. Both lookups are read-only.
