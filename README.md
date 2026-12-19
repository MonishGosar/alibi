# ALIBI

[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=MonishGosar_alibi&metric=alert_status)](https://sonarcloud.io/dashboard?id=MonishGosar_alibi&branch=main)

**What could you break and still ship?** ALIBI changes a copy of your code, finds mistakes your tests would miss and writes a test patch for review.

[![Watch the 88-second demo. A refund window shrank and every existing test still passed.](evidence/night-shift/poster.png)](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/demo.mp4)

**[Watch the narrated demo · 1m 28s](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/demo.mp4)** · [Morning report](evidence/night-shift/README.md) · [Six-hour log](https://raw.githubusercontent.com/MonishGosar/alibi/main/runs/night-20261219/night-shift.jsonl) · [Full evidence ZIP](https://raw.githubusercontent.com/MonishGosar/alibi/main/evidence/night-shift/evidence.zip)

A customer can claim a refund through day 60. In a synthetic example we changed the deadline to day 59. The original tests stayed green. Tirion proposed a claim on day 60, when 50 was still owed. The edited code paid zero. [See the test that caught it](runs/night-20261219/work/chargeback-mixed/live/chargeback-mixed/tests.patch) and [its replay](runs/night-20261219/work/chargeback-mixed/live/replay.json).

## What happened overnight

On 19 December 2026, Omega ran for **6h 03m 35s without intervention**. A planner proposed edge cases and a builder turned them into inputs. Both used Tirion with local Qwen3 4B. ALIBI checked the proposals, calculated expected results independently, froze six tests per example and replayed each patch on the original and edited code.

| Approach | Seeded faults caught across 20 fresh examples |
|---|---:|
| Original assertions | 37 / 80 |
| Add the first six valid probes | 61 / 80 |
| Add six tests selected without model proposals | 66 / 80 |
| Add six tests selected with Tirion and Omega | **69 / 80** |

The live suite caught **32 additional faults** over the original tests. Three were unique to the live suite compared with the deterministic control. One shortened the refund window. Two mishandled [equal payments](runs/night-20261219/work/shortfall-mixed/live/shortfall-mixed/tests.patch). The 69 includes original assertions. The generated tests alone caught 61.

After revealing the faults, four extra tests raised detection to **74/80**. [Six gaps remain](evidence/night-shift/README.md#six-checks-for-the-next-review). These are deliberately seeded edits in developer-authored examples, with no production code or customer data.

- **Run integrity** · [384 successful calls, 192 verified handoffs and zero interruptions](evidence/night-shift/review.json). All [144 generated tests](evidence/night-shift/test-proof.json) passed on the originals across 24 input pools. Four additional pools reuse policies and are excluded from the table.
- **Recovery** · In a [separate recorded drill](evidence/night-shift/recovery.txt), the process was killed after experiment five. It resumed at six and finished all 16 once. See the demo at 0:43.
- **Quality gate** · The [engine revision](https://github.com/MonishGosar/alibi/commit/5b5df5844734d50bb526f61493558a62723d94da) passed SonarQube. The automatic closing lookup failed to connect. A [separate check](evidence/night-shift/sonar-retry.json) confirmed the same pass. No patches were merged.
- **Verify offline** · Extract the [evidence ZIP](evidence/night-shift/evidence.zip), open `index.html` and follow its README. It includes the original agent handover, per-project reports, frozen inputs, Omega journals, replays, a checksum manifest and the verifier.

<details>
<summary>Earlier experiments and the interactive settlement example</summary>

The original pilot caught 11/14 in [local](evidence/clean/) and [live](evidence/crew/) runs. The revised selector caught 14/14 in [local](evidence/selector/) and [live](evidence/tirion/) runs before follow-up. Model suggestions added no detections on these development examples. A separate [retry scheduler](test/fixtures/retry.json) scored 4/5.

Run `npm run evidence` after installation. Open `runs/recorded/selector.html` and reverse the invoice order. The total stays at $60 even when a $20 payment goes to the wrong invoice.

![Settlement example](docs/settlement.png)

[Experiment notes](research/NOTES.md) · [Execution plan](PLAN.md)

</details>

## Run locally

Use Linux, Git and Node.js 24.x. From the source directory run

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run demo
npm run replay
npm run followup
npm run verify-followup
npm run summary
```

Open `runs/demo/summary.html` offline for both passes, or `report.html` for the initial score. Expand a project to inspect selected tests. Filter the evidence by **Holdout** and **Survived** to find gaps. The separate `followup/changes.json` lists tests that repair those gaps after scoring. Patches in `followup/<project>/` replace the first proposal. Apply just one patch per project from the folder containing its original `subject.mjs` using `git apply --check /absolute/path/to/tests.patch`, then `git apply /absolute/path/to/tests.patch`. Review and run `node --test alibi.test.mjs`.

### Live Omega team with Tirion

Set up Tirion on PATH with a model you control. Run `tirion auth status` first. A local Ollama model can keep synthetic examples on the machine. The CLI runs the two Omega agents in sequence. A planner proposes a scenario. A builder converts that proposal into a test input. Both use Tirion with tools denied. The verifier checks each input and rejects malformed, duplicate or out-of-contract data. The report distinguishes accepted suggestions from selected tests. A model suggestion can be accepted without making the final patch.

```sh
npm run audit -- --out runs/live --builder tirion --rounds 1 --budget 6 examples/bookings examples/settlements examples/shipping
npm run replay -- runs/live
npm run followup -- runs/live
npm run verify-followup -- runs/live
npm run summary -- runs/live
```

The default demo is a deterministic, zero-model control using Omega tool steps. Live mode requests up to two one-turn completions per round per target. A hosted model may charge for both input and output. Check the provider, model and budget before increasing rounds. All examples are synthetic. Never send employer material, secrets or real customer data.

### Recovery

Run `npm run drill` for a real process kill after the fifth discovery experiment. The driver starts a separate process and verifies unique completion IDs across the interruption. Pass a fresh directory with `npm run drill -- runs/drill-2` to repeat. For manual recovery, stop the CLI mid-run and repeat the exact command with unchanged source and settings. An Omega journal preserves completed stages. SQLite stores each completed experiment and agent reply. An interrupted, uncommitted call can run again. The elapsed wall time includes pauses.

### What a score means

- **Baseline** counts injected changes detected by the supplied assertions. A change is caught if an assertion fails or a valid input causes an exception. Invalid modules are excluded. Some surviving edits can be behaviourally equivalent.
- **First N** adds the first N valid probes in source order. **Random** computes the exact expected number caught by drawing N distinct probes uniformly from the same pool. Neither comparison is a standalone AI coding agent.
- **ALIBI** covers discovery mutations first. Ties favor rare combinations of field relationships, failure patterns and output changes under small valid input adjustments. It examines at most 32 neighboring inputs per check. These guide selection and never become additional assertions. The test budget applies per project. The separate reference implementation supplies answers. If it disagrees with the original, the audit stops for human investigation.
- **Holdout** edits are evaluated after the selected test list is frozen. Exact source duplicates are rejected. These are public, deliberately seeded faults for evaluating test strength. They do not count as discovered production bugs. The fixtures are small and easy for hand-written probes. Avoid extrapolating to arbitrary repositories.
- **Replay** applies each patch in an empty folder and executes its real assertions against pristine and modified copies. **Follow-up** uses the revealed results to add witnesses for missed edits. Report follow-up separately from the original score.

## Targets and outputs

Each target folder supplies an import-free synchronous `subject.mjs` exporting `solve(input)`, `oracle.mjs` exporting `expected(input)`, `validate.mjs` exporting `valid(input)`, a short `contract.md`, and three JSON arrays. Follow the examples for the format.

| File | Fields per row |
| --- | --- |
| baseline.json | name, input, expected |
| cases.json | name, input |
| hidden.json | name, from, to. Each literal replacement must match once. Use an empty array if there are no held-out faults. |

Only run trusted, small, synchronous JSON functions. Each candidate runs in a time-limited Node process with a restricted filesystem and fresh QuickJS runtimes. This is not a sandbox for hostile repositories. Paths, reports and logs should be private until reviewed. The live agent receives the contract and a sample input, plus covered case names. Never run generated code supplied directly by a model.

The run folder holds the offline HTML, JSON scores, timestamped events, raw SQLite checkpoints, Omega snapshots and test patches. Keep raw state local. Use a new folder after changing inputs or the engine. Run `npm run audit -- --help` for options.

## Coverage and verification

Run `npm run coverage` on Linux with Node 24 and Git installed at `/usr/bin/git`. It runs the project tests, exercises the audit and both replays in a fresh `runs/coverage-*` directory, then executes the generated tests. Before follow-up, CI requires every seeded fault to fail an assertion in a frozen patch. It also removes candidate labels and rotates their order to check for dependence on fixture names or list position. Open `coverage/lcov-report/index.html` for local results. The command requires at least 90% line and 85% branch coverage across source, scripts and example modules. The model adapter test uses a local stand-in and requires no account.

For commands that reopen results, use paths like `runs/my-run` relative to the project root. These commands reject parent traversal and symbolic links. Summary generation can also read the checked-in `evidence/` runs. The restricted worker runs each input in a fresh QuickJS WebAssembly runtime with a 16 MiB memory limit and a 250 ms execution deadline. Generated patches are independently replayed in Node. Use portable, synchronous JavaScript that runs in both engines.

## Quality gate and submission status

[SonarQube Cloud](https://sonarcloud.io/dashboard?id=MonishGosar_alibi&branch=main) analyzes main. [GitHub Actions](https://github.com/MonishGosar/alibi/actions/workflows/ci.yml) sends `coverage/lcov.info` to SonarQube on main and waits for the quality gate. Keep Automatic Analysis off and configure the repository secret `SONAR_TOKEN`. The `sonar-report` artifact lists the analyzed commit, measures and unresolved findings. To record Sonar's result, use a clean checkout at the current main commit. The GitHub check is public and requires no credentials.

```sh
npm run demo
npm run gate -- runs/demo --github
```

Use a fresh audit directory after changing commits. The command accepts a completed result from the SonarQube Cloud app for this project and revision. Pending, neutral and stale results cannot prove a pass. After verification run `npm run summary` again if you want the gate displayed in the replay summary. For direct SonarQube Cloud access set `SONAR_PROJECT_KEY` and `SONAR_TOKEN` securely and omit `--github`. Both paths are read-only.

## Tools and authorship

Tirion was the primary coding tool for the [selector revision](research/tirion-selection.json) and supplied [recording and reporting code](runs/night-20261219/proof/recorder-development.json). The earlier prototype was Codex-led. Codex also designed the synthetic examples, reviewed and integrated generated code, and handled verification and presentation. The demo uses local Kokoro narration and excerpts from recorded sessions. See the [Night Shift checklist](docs/NIGHT-SHIFT.md) for entry requirements.
