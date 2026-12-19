# Evidence notes

The first local pilot in pilot.json only included bookings and settlements. It caught six of nine seeded holdouts, compared to eight for the first-six control. The subsequent selector added value relationships, outcome coverage and a smaller-input tie break. Those first two examples are development data. A separate shipping example was frozen before its first evaluation. It caught three of five holdouts under ALIBI and five of five under the ordered control. The tiny sample does not establish superiority.

Tirion 0.5.0.983 ran locally through Ollama and Qwen3 1.7B. The reporting helper in src/metrics.ts includes a manually corrected nonfinite-value check. Tirion's initial random-rate formula returned zero when the sole test detected the sole fault. After an explicit correction prompt Tirion produced src/random.ts. The exhaustive subset check in test/random.test.ts independently verifies this implementation. An unsafe draft of the renderer was rejected. ALIBI emits executable assertions from a fixed serializer and independently calculated answers.

The executable report, worker logs, patches and replays are stored separately from source. No model or registry credentials are bundled. Coverage of repeated and interrupted work is tested locally. No external account operation was performed.

## Fixed-budget selector revision

Tirion CLI with local Ollama generated the TypeScript drafts for ranking, integer neighbors, valid-only batching, field comparisons and tests. After an unsuccessful 1.7B draft, development used Qwen3 4B in Freehand mode. The coding prompts described generic functions without the three example projects or their fault lists. Codex reviewed and integrated the drafts, correcting baseline coverage, recursive rebuilding, comparison precedence, response alignment and test expectations. [The session record](tirion-selection.json) includes rejected attempts. Development sessions and runtime test proposals are separate.

The selector first maximizes uncovered discovery failures. For ties, each unseen behavior contributes one vote shared among all its witnesses. These behaviors include joint comparisons across matching fields, output signs, Boolean flags, discovery failure sets and the response to small changes in integer inputs. Only contract-valid neighbors go to the reference function. The six-test budget counts final assertions. The extra validation and reference calls are selection work.

| Project | Existing | First six | Frozen patch |
|---|---:|---:|---:|
| Settlements | 0/5 | 4/5 | 5/5 |
| Bookings | 0/4 | 4/4 | 4/4 |
| Shipping | 0/5 | 5/5 | 5/5 |

The original results guided the design, so these are development scores. The evaluation edits, discovery generator, reference functions and scoring rules stayed unchanged. The run identity includes a digest of the fault file for caching. Selection receives no evaluation edits. Replacing all three fault lists with empty arrays in scratch copies gave byte-identical patches. Every replay on the originals passed. All fourteen altered copies failed an assertion, before any follow-up.

CI repeats selection with anonymous names and every cyclic ordering of each project's candidate list. All 105 rotations preserved detection on the measured failure matrix. This reuses observations from the same run and does not represent 105 independent benchmarks.

The retry scheduler in `test/fixtures/retry.json` is a separate check. Its test stages freeze a patch while the fault file is empty and supply the edits only for evaluation. Replay caught four of five changes. Treating a cap of zero as unlimited survived. The ordered control caught one and random sampling expected 3.94. The retry results have been kept separate from the original benchmark.

The [live run](../evidence/tirion/) used one planner and one builder call per project through Omega and Tirion with Qwen3 4B. Only the shipping suggestion passed validation. Neither that input nor its variants entered the selected suite. Its patch files and replay results matched the local control byte for byte. The six model calls demonstrate the integration. They added no detections on these examples.
