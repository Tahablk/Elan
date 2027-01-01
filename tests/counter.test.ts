import { test } from "node:test";
import assert from "node:assert/strict";
import { Counter, curl } from "../src/movement";
function trial(seq: number[], range = 1) {
  const counter = new Counter(curl, range);
  let count = 0,
    t = 0;
  for (const a of seq)
    for (let frame = 0; frame < 12; frame++) {
      const points = Array.from({ length: 33 }, () => ({
        x: 0.5,
        y: 0.5,
        visibility: 0,
      }));
      points[11] = { x: 0.5, y: 0.3, visibility: 1 };
      points[13] = { x: 0.5, y: 0.5, visibility: 1 };
      points[15] = {
        x: 0.5 + 0.2 * Math.sin((a * Math.PI) / 180),
        y: 0.5 - 0.2 * Math.cos((a * Math.PI) / 180),
        visibility: a < 0 ? 0.3 : 1,
      };
      if (counter.update(points, (t += 70)).count) count++;
    }
  return count;
}
test("cycles require extension, flexion and return", () => {
  assert.equal(trial([170, 65, 170, 65, 170]), 2);
  assert.equal(trial([65, 170, 115, 170]), 0);
});
test("no bridging invisible frames or oscillation", () => {
  assert.equal(trial([170, 65, -1, 170]), 0);
  assert.equal(trial([170, 95, 96, 98, 165]), 0);
});
test("adjustable travel", () => assert.equal(trial([170, 110, 170], 0.65), 1));

import { exercise } from "../src/library";
import type { Point } from "../src/movement";
type Pose = [number, number][];
function landmarks(id: string, pose: Pose) {
  const points: Array<Point> = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0,
  }));
  exercise(id).tracking!.joints.forEach((j, i) => {
    const [x, y] = pose[i];
    points[j] = { x, y, visibility: 0.99 };
  });
  return points;
}
const bent: Pose = [
  [0.35, 0.53],
  [0.55, 0.53],
  [0.55, 0.77],
];
const straight: Pose = [
  [0.55, 0.33],
  [0.55, 0.55],
  [0.55, 0.77],
];
const extended: Pose = [
  [0.35, 0.53],
  [0.55, 0.53],
  [0.78, 0.53],
];
const down: Pose = [
  [0.42, 0.25],
  [0.42, 0.45],
  [0.42, 0.65],
];
const up: Pose = [
  [0.42, 0.25],
  [0.42, 0.45],
  [0.54, 0.29],
];
const cases: [string, Pose, Pose][] = [
  ["curl", down, up],
  ["pushup", down, up],
  ["row", down, up],
  ["hamstring", straight, bent],
  ["hinge", straight, bent],
  ["triceps", bent, extended],
  ["press", bent, extended],
  ["bridge", bent, extended],
  ["band", down, up],
  [
    "wall",
    [
      [0.3, 0.3],
      [0.5, 0.3],
      [0.7, 0.3],
    ],
    [
      [0.5, 0.3],
      [0.5, 0.5],
      [0.7, 0.3],
    ],
  ],
  ["leg", bent, extended],
  ["chair", bent, straight],
  ["squat", straight, bent],
  [
    "raise",
    [
      [0.5, 0.55],
      [0.5, 0.33],
      [0.55, 0.55],
    ],
    [
      [0.5, 0.55],
      [0.5, 0.33],
      [0.73, 0.33],
    ],
  ],
  [
    "knee",
    [
      [0.5, 0.2],
      [0.5, 0.45],
      [0.5, 0.65],
    ],
    [
      [0.5, 0.2],
      [0.5, 0.45],
      [0.7, 0.45],
    ],
  ],
];
function sequence(id: string, sequence: Pose[]) {
  const counter = new Counter(exercise(id).tracking!);
  let reps = 0,
    t = 0;
  for (const pose of sequence) {
    for (let f = 0; f < 15; f++)
      if (counter.update(landmarks(id, pose), (t += 70)).count) reps++;
  }
  return reps;
}
for (const [id, start, end] of cases) {
  test(id + " completes only on return", () => {
    assert.equal(sequence(id, [start, end, start, end]), 1);
    assert.equal(sequence(id, [start, start, start]), 0);
  });
}
test("distinguish rising from a chair and extending a leg", () => {
  assert.equal(sequence("leg", [bent, straight, bent]), 0);
  assert.equal(sequence("chair", [bent, extended, bent]), 0);
});
test("frontal curls tolerate projected wrist-elbow overlap and reject interrupted cycles", () => {
  const counter = new Counter(curl);
  let t = 0,
    reps = 0;
  function hold(y: number, frames = 12) {
    const points = landmarks("curl", [
      [0.4, 0.25],
      [0.4, 0.45],
      [0.4, y],
    ]);
    points[12] = { x: 0.63, y: 0.25, visibility: 1 };
    for (let i = 0; i < frames; i++)
      if (counter.analyze([points], (t += 80), 1).count) reps++;
  }
  hold(0.65);
  hold(0.45, 3);
  hold(0.27);
  hold(0.45, 3);
  hold(0.65);
  assert.equal(reps, 1);
  hold(0.27);
  assert.equal(counter.analyze([[], []], (t += 70), 1).cue, "alone");
  hold(0.65);
  hold(0.27);
  t += 800;
  hold(0.65);
  assert.equal(reps, 1);
});
test("out-of-frame, wrong view and invalid landmarks never trigger a count", () => {
  const counter = new Counter(exercise("leg").tracking!);
  const p = Array.from({ length: 33 }, (_, i) => ({
    x: i % 2 ? 0.4 : 0.6,
    y: i < 23 ? 0.32 : 0.62,
    visibility: 0.99,
  }));
  assert.equal(counter.analyze([p], 100, 1).cue, "side");
  p[11].visibility = NaN;
  assert.equal(counter.analyze([p], 200, 1).cue, "bodyVisible");
  assert.equal(counter.analyze([], 300, 1).calibrated, false);
});

test("supported hang requires both visible overhead arms and never counts repetitions", () => {
  const counter = new Counter(exercise("hang").tracking!);
  const points = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    visibility: 1,
  }));
  for (const [j, x, y] of [
    [11, 0.4, 0.4],
    [12, 0.6, 0.4],
    [13, 0.4, 0.25],
    [14, 0.6, 0.25],
    [15, 0.4, 0.1],
    [16, 0.6, 0.1],
    [23, 0.4, 0.7],
    [24, 0.6, 0.7],
  ])
    points[j] = { x, y, visibility: 1 };
  let r = counter.analyze([points], 100, 1);
  assert.equal(r.calibrated, true);
  assert.equal(r.count, false);
  points[16].visibility = 0.2;
  r = counter.analyze([points], 200, 1);
  assert.equal(r.calibrated, false);
  points[16].visibility = 1;
  points[16].y = 0.6;
  assert.equal(counter.analyze([points], 300, 1).calibrated, false);
  assert.equal(counter.analyze([points, points], 400, 1).calibrated, false);
});

import { catalog } from "../src/library";
import { startHints } from "../src/PoseGuide";
import type { StartPose } from "../src/movement";

function setupPoints(pose: StartPose) {
  const points: Point[] = Array.from({ length: 33 }, () => ({
    x: 0,
    y: 0,
    visibility: 0,
  }));
  const limb = (side: number, coords: Pose) => {
    [11, 13, 15, 23, 25, 27].forEach((index, i) => {
      const [x, y] = coords[i];
      points[index + side] = { x: x / 100, y: y / 100, visibility: 0.99 };
    });
  };
  const upright: Pose = [
    [40, 22],
    [40, 36],
    [40, 50],
    [40, 50],
    [40, 70],
    [40, 90],
  ];
  let coords = upright;
  if (pose === "chair" || pose === "leg")
    coords = [...upright.slice(0, 4), [60, 50], [60, 70]];
  if (pose === "wall")
    coords = [[40, 22], [56, 22], [72, 22], ...upright.slice(3)];
  if (pose === "row")
    coords = [[59, 31], [59, 45], [59, 59], ...upright.slice(3)];
  if (pose === "triceps")
    coords = [[59, 31], [47, 40], [56, 52], ...upright.slice(3)];
  if (pose === "press")
    coords = [[40, 22], [25, 25], [25, 10], ...upright.slice(3)];
  if (pose === "hang")
    coords = [
      [40, 35],
      [40, 20],
      [40, 5],
      [40, 63],
      [40, 77],
      [40, 90],
    ];
  if (pose === "bridge")
    coords = [
      [22, 80],
      [36, 82],
      [50, 82],
      [50, 80],
      [64, 62],
      [76, 80],
    ];
  if (pose === "pushup")
    coords = [
      [22, 42],
      [22, 57],
      [22, 72],
      [50, 54],
      [66, 62],
      [82, 72],
    ];
  limb(0, coords);
  const front = exercise(pose).tracking!.view === "front";
  limb(
    1,
    coords.map(([x, y]) => [front ? 100 - x : x + 2, y]),
  );
  return points;
}
function checkStart(id: StartPose, points: Point[]) {
  const counter = new Counter(exercise(id).tracking!);
  let frame = counter.lost();
  for (let t = 100; t <= 1300; t += 100)
    frame = counter.analyze([points], t, 1);
  return frame;
}
test("every camera exercise has a matching start guide and recognizes a representative pose", () => {
  for (const item of catalog) {
    if (!item.tracking) continue;
    const { pose } = item.tracking;
    const shared: Record<string, string> = {
      hammer: "curl",
      wide: "squat",
      barrow: "row",
      barrdl: "hinge",
    };
    assert.equal(pose, shared[item.id] ?? item.id);
    assert.equal(startHints[pose].split("|").length, 3);
    assert.ok(checkStart(pose, setupPoints(pose)).atStart, pose);
  }
});
test("green requires a matching pose and clears during movement and tracking loss", () => {
  const standing = setupPoints("squat");
  for (const id of [
    "pushup",
    "row",
    "wall",
    "leg",
    "chair",
    "bridge",
    "press",
    "hang",
  ] as const) {
    const frame = checkStart(id, standing);
    assert.equal(frame.atStart, false, id);
    assert.equal(frame.calibrated, false, id);
  }
  const counter = new Counter(curl);
  const p = setupPoints("curl");
  for (let t = 100; t < 600; t += 100)
    assert.equal(counter.analyze([p], t, 1).atStart, false);
  assert.equal(counter.analyze([p], 700, 1).atStart, true);
  p[15].x = 0.52;
  p[15].y = 0.25;
  assert.equal(counter.analyze([p], 850, 1).atStart, false);
  assert.equal(counter.analyze([], 950, 1).atStart, false);
  assert.equal(counter.analyze([p, p], 1050, 1).atStart, false);
});
