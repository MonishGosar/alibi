# Evidence notes

The first local pilot in pilot.json only included bookings and settlements. It caught six of nine seeded holdouts, compared to eight for the first-six control. The subsequent selector added value relationships, outcome coverage and a smaller-input tie break. Those first two examples are development data. A separate shipping example was frozen before its first evaluation. It caught three of five holdouts under ALIBI and five of five under the ordered control. The tiny sample does not establish superiority.

Tirion 0.5.0.983 ran locally through Ollama and Qwen3 1.7B. The reporting helper in src/metrics.ts includes a manually corrected nonfinite-value check. Tirion's initial random-rate formula returned zero when the sole test detected the sole fault. After an explicit correction prompt Tirion produced src/random.ts. The exhaustive subset check in test/random.test.ts independently verifies this implementation. An unsafe draft of the renderer was rejected. ALIBI emits executable assertions from a fixed serializer and independently calculated answers.

The executable report, worker logs, patches and replays are stored separately from source. No model or registry credentials are bundled. Coverage of repeated and interrupted work is tested locally. No external account operation was performed.
