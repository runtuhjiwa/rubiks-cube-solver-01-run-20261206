# rubiks-cube-solver-01-run-20261206

[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/runtuhjiwa/rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/runtuhjiwa/rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

A Rubik's Cube solver for make.fun's "Build the best Rubik's Cube solver, 6 December 2026" bounty, $150 in USDC. One program, `main.ts`, answers a set of 10 scrambled cubes with the shortest move strings it can find.

## How it works

Herbert Kociemba's two-phase algorithm (cubejs 1.3.2, MIT — `cube.mjs` and `twophase.mjs`, see NOTICE), driven harder than the house baseline. The baseline takes the first solution of at most 22 moves; this driver instead:

- searches each cube from **three whole-cube orientations** (identity, and the two other U/D axes — the phase-1 subgroup changes with the axis, so different orientations find different short solutions),
- spends a **fixed node budget per orientation** (15,000,000 nodes) looking for shorter solutions after the first, and keeps the shortest,
- falls back to the baseline's first solution if a budgeted search finds nothing, so every cube is always answered.

Deterministic: the search counts nodes, never the clock — the same input always produces the same output bytes.

## Practice-set result

On the kit's practice set (10 cubes, par 14–16): **692,470 of 1,000,000** — solutions of 18–21 moves, all 10 answered. The house baseline scores 585,405 on the same set (mostly 22-move solutions).

## Run it

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Reads `/input/<id>/cube.txt`, writes `/output/<id>/solution.txt` for each instance. Node 22, no dependencies, no network, no clock reads.
