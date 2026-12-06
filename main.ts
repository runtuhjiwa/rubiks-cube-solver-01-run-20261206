// Rubik's Cube solver for make.fun's rubiks-cube-solver-01-run-20261206.
//
// Herbert Kociemba's two-phase algorithm (cubejs 1.3.2, MIT — cube.mjs and twophase.mjs,
// see NOTICE), driven harder than the house baseline: instead of taking the first solution
// of at most 22 moves, this driver searches each cube from three whole-cube orientations
// (identity, and the two other U/D axes) with a fixed node budget per orientation and keeps
// the shortest solution it finds. Deterministic: the search counts nodes, never the clock,
// and the same input always produces the same output bytes.
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Search nodes spent per orientation per cube. 15M nodes x 3 orientations lands the practice
 * set in ~21s locally, well inside the 60s wall, and buys ~10k points over 10M. */
const NODES_PER_ORIENTATION = 15_000_000;

const FACES = 'URFDLB';

// ---------------------------------------------------------------- whole-cube rotations
// A facelet is located by its 3D position and its face normal. A rotation matrix R sends a
// facelet (pos, normal) to (R pos, R normal); the rotated cube's facelet string is
// rotated[i] = facelets[perm[i]] where perm[i] is the old facelet at (R pos_i, R normal_i).
// The rotated string's centres are not U,R,F,D,L,B, so the colours are relabelled (old
// colour -> new colour, read off the rotated string's own centres) until they are; the
// relabel is a rotation of the colour scheme, so the cube's optimal length is unchanged
// and a move on a face in the relabelled frame is the same move on the inverse-labelled
// face in the original frame.

const FACE_DEF = {
  U: { n: [0, 1, 0], up: [0, 0, -1], right: [1, 0, 0] },
  D: { n: [0, -1, 0], up: [0, 0, 1], right: [1, 0, 0] },
  F: { n: [0, 0, 1], up: [0, 1, 0], right: [1, 0, 0] },
  B: { n: [0, 0, -1], up: [0, 1, 0], right: [-1, 0, 0] },
  R: { n: [1, 0, 0], up: [0, 1, 0], right: [0, 0, -1] },
  L: { n: [-1, 0, 0], up: [0, 1, 0], right: [0, 0, 1] },
};

const vecKey = (v) => v.join(',');
const FACELETS = [];
for (const f of FACES) {
  const d = FACE_DEF[f];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      FACELETS.push({
        pos: [
          d.n[0] + d.up[0] * (1 - row) + d.right[0] * (col - 1),
          d.n[1] + d.up[1] * (1 - row) + d.right[1] * (col - 1),
          d.n[2] + d.up[2] * (1 - row) + d.right[2] * (col - 1),
        ],
        normal: d.n,
      });
    }
  }
}
const BY_POS_NORM = new Map(FACELETS.map((x, i) => [vecKey(x.pos) + '|' + vecKey(x.normal), i]));

function rotMatrix(axis, dir) {
  const R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const [a, b] = axis === 'x' ? [1, 2] : axis === 'y' ? [2, 0] : [0, 1];
  R[a][a] = 0;
  R[a][b] = -dir;
  R[b][a] = dir;
  R[b][b] = 0;
  return R;
}
function applyR(R, v) {
  return [
    R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2],
    R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2],
    R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2],
  ];
}
function permFor(R) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    perm[i] = BY_POS_NORM.get(vecKey(applyR(R, FACELETS[i].pos)) + '|' + vecKey(applyR(R, FACELETS[i].normal)));
  }
  return perm;
}

// The three orientations: identity (U/D axis), x+90 (F/B axis becomes U/D), z+90 (R/L axis
// becomes U/D). Spins about U change nothing — the phase-1 subgroup is invariant under them.
const IDENTITY = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const ORIENTATIONS = [IDENTITY, rotMatrix('x', 1), rotMatrix('z', 1)].map((R) => permFor(R));

// ---------------------------------------------------------------- the solve

/** The shortest solution of the cube (move numbers in the original frame), or null. */
function solveCube(facelets) {
  let best = null;
  for (const perm of ORIENTATIONS) {
    const rotated = perm.map((j) => facelets[j]).join('');
    const label = {};
    for (let f = 0; f < 6; f++) label[rotated[9 * f + 4]] = FACES[f];
    const relabelled = [...rotated].map((c) => label[c]).join('');
    const cube = Cube.fromFacelets(relabelled);
    if (cube === null) throw new Error('rotated cube is not a cube');
    const { moves } = solve(cube, { maxLength: 22, nodes: NODES_PER_ORIENTATION, first: false });
    if (moves === null) continue;
    if (best === null || moves.length < best.length) {
      const unlabel = {};
      for (const [k, v] of Object.entries(label)) unlabel[v] = k;
      best = moves.map((m) => FACES.indexOf(unlabel[FACES[(m / 3) | 0]]) * 3 + (m % 3));
    }
    if (best.length <= 14) break; // par is never below 14; nothing more to gain
  }
  if (best === null) {
    // The budgeted search found nothing: fall back to the baseline's first solution,
    // which always exists within 22 moves.
    const { moves } = solve(Cube.fromFacelets(facelets), { maxLength: 22, first: true });
    best = moves;
  }
  return best;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube.toFacelets());
  if (moves === null) throw new Error(`${id}: no solution found`);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map(moveName).join(' ') + '\n');
}
