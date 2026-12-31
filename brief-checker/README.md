# Board brief checker

An AI tool that checks every number in a brief against its sources. [See the saved results](https://pg19-stack.github.io/ai-work-samples/brief-checker/).

| 71 numbers, 5 briefs | Plain search | This checker, 3 runs |
|---|---|---|
| Planted errors caught, of 28 | 11 | 27, 27, 27 |
| Correct numbers approved, of 43 | 39 | 42, 42, 41 |

## How it works
1. Code finds every number in the brief.
2. Claude gives each number a verdict and must copy its proof from the source.
3. Code checks the proof. The quote must be in the source word for word, the number and unit must match, and any calculation is run again.
4. If the proof fails, the number is marked "Needs a person". It is never approved.

## How the test went
1. The page could not read Claude's first reply, so the reader was made less strict.
2. The first full run, on 4 briefs, caught 20 of 20 errors and approved 30 of 34 correct numbers. Three of the four misses were a calculator bug, which was fixed.
3. The next two runs were perfect. That looked too easy, so a harder fifth brief was added. The instructions to Claude did not change.
4. Three runs on all 5 briefs gave the scores above.

## What it still gets wrong
- It approved "nearly 99 percent" in all three runs. The source says "over 99 percent".
- It sometimes flags a correct number while its own explanation says the number is fine.

## Limits
- The test is small and the errors were planted. Claude helped write the briefs and the answer key.
- It can't tell you whether a source is right.
- It reads text only: no charts, scans or PDF files.

## Files
- `checker.js`: the engine, with the full instructions given to Claude
- `cases.js`: the briefs, sources and answer key
- `recorded.js`: the saved run that the page shows
- `test_set/`: source excerpts, the five runs after the calculator fix, and 19 engine tests. Run them with `node test_set/test_engine.js`.

The live check runs only inside claude.ai. The public page shows saved results. Built with Claude.
