export type Point = { x: number; y: number; z?: number; visibility?: number };
export type StartPose =
  | "barbench"
  | "cablepress"
  | "curl"
  | "band"
  | "squat"
  | "chair"
  | "leg"
  | "knee"
  | "raise"
  | "press"
  | "row"
  | "triceps"
  | "pushup"
  | "wall"
  | "hang"
  | "bridge"
  | "hinge"
  | "sithinge"
  | "calf"
  | "sitcalf"
  | "sidelean"
  | "hamstring";
export type Tracking = {
  pose: StartPose;
  seated?: boolean;
  joints: [number, number, number];
  start: number;
  travel: number;
  view: "side" | "front" | "arms";
  measure?: "curl" | "squat" | "stand" | "extend" | "hold" | "heel" | "lean";
};
export const curl: Tracking = {
  pose: "curl",
  joints: [11, 13, 15],
  start: 145,
  travel: -82,
  view: "arms",
  measure: "curl",
};
export function angle([a, b, c]: Point[]) {
  const v = Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x);
  return (Math.acos(Math.cos(v)) * 180) / Math.PI;
}
type Framing =
  | "frame"
  | "alone"
  | "nearer"
  | "farther"
  | "side"
  | "front"
  | "armVisible"
  | "legVisible"
  | "bodyVisible";
export type Cue =
  | Framing
  | "position"
  | "ready"
  | "return"
  | "move"
  | "slow"
  | "partial"
  | "rep"
  | "lower";
export type Observation = {
  cue: Cue;
  confidence: number;
  joints: Point[];
  count: boolean;
  calibrated: boolean;
  atStart: boolean;
  landmarks?: Point[];
  progress: number;
  side: number;
};
function score(p: Point | undefined) {
  if (
    !p ||
    !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98) ||
    !Number.isFinite(p.visibility)
  )
    return 0;
  return Math.max(0, Math.min(1, p.visibility!));
}
function distance(a: Point, b: Point, ratio: number) {
  return Math.hypot((a.x - b.x) * ratio, a.y - b.y);
}
// A torso estimate only applies to exercises for which the view matters.
// A desk camera can see a curl clearly even if the user's hips are cropped.
function framing(
  points: Point[],
  ratio: number,
  view: Tracking["view"],
): Framing | undefined {
  if (!points.length) return "frame";
  if (view === "arms") return;
  const [a, b, h, k] = [11, 12, 23, 24].map((i) => points[i]);
  if (![a, b, h, k].every((p) => score(p) > 0.47)) {
    // At a true side angle the far shoulder and hip can be occluded.
    if (
      view === "side" &&
      [a, b, h, k].every((p) => Number.isFinite(p?.visibility))
    ) {
      const visible = [
        [a, h],
        [b, k],
      ].filter((pair) => pair.every((p) => score(p) > 0.6));
      if (
        visible.length === 1 &&
        distance(visible[0][0], visible[0][1], ratio) > 0.11
      )
        return;
    }
    return "bodyVisible";
  }
  const torso = (distance(a, h, ratio) + distance(b, k, ratio)) / 2;
  if (torso < 0.11) return "nearer";
  if (torso > 0.86) return "farther";
  const spread = (Math.abs(a.x - b.x) * ratio) / torso;
  if (view === "side" && spread > 0.65) return "side";
  if (view === "front" && spread < 0.46) return "front";
}
export const framed = (
  points: Point[],
  ratio: number,
  view: Tracking["view"],
) => !framing(points, ratio, view);
// A straight elbow alone looks the same in a row, a wall press and a
// push-up. Check the direction of the limb and torso in image space too.
function matchesStart(
  pose: StartPose,
  points: Point[],
  side: number,
  ratio: number,
) {
  const [s, e, w, h, k, f] = [11, 13, 15, 23, 25, 27].map(
    (j) => points[j + side],
  );
  const down = (a: Point, b: Point, min = 0.55) =>
    b.y - a.y > distance(a, b, ratio) * min;
  const horizontal = (a: Point, b: Point, min = 0.7) =>
    Math.abs(a.x - b.x) * ratio > distance(a, b, ratio) * min;
  switch (pose) {
    case "curl":
    case "band":
      return down(s, e, 0.42) && down(e, w, 0.35);
    case "raise":
      return down(s, e) && down(s, h);
    case "press":
      return (
        down(w, e, 0.35) &&
        w.y <
          s.y +
            0.12 *
              (score(h) > 0.47 ? distance(s, h, ratio) : distance(s, e, ratio))
      );
    case "barbench":
      return horizontal(s, h) && down(w, s, 0.65);
    case "cablepress":
      return down(s, h) && horizontal(e, w, 0.5) && w.y < h.y;
    case "wall":
      return horizontal(s, w) && down(s, h);
    case "pushup":
      return horizontal(s, h) && down(s, w);
    case "row":
      return horizontal(s, h, 0.32) && down(s, w);
    case "triceps":
      return horizontal(s, h, 0.32) && down(e, w, 0.23);
    case "bridge":
      return horizontal(s, h) && k.y < h.y;
    case "sidelean":
      return down(s, h, 0.94) && down(s, e);
    case "calf":
      return down(h, k) && down(k, f) && down(s, h);
    case "sitcalf":
    case "sithinge":
    case "leg":
    case "chair":
      return horizontal(h, k, 0.68) && down(k, f) && down(s, h);
    case "squat":
    case "hamstring":
      return down(h, k) && down(k, f) && down(s, h);
    case "hinge":
    case "knee":
      return down(s, h) && down(h, k);
    case "hang":
      return true; // Both arms are checked together below.
  }
}

export class Counter {
  private side = -1;
  private smooth: Point[] = [];
  private since = 0;
  private last = -Infinity;
  private base = 0;
  private peak = 0;
  private began = 0;
  private phase: "setup" | "out" | "moving" | "back" = "setup";
  private endSince = 0;
  private stable = 0;
  private anchor = 0;
  private origin: Point[] = [];
  private frontal = false;
  private wristHidden = false;
  constructor(
    public config: Tracking,
    private range = 1,
    private preferred?: number,
  ) {}
  reset() {
    this.side = -1;
    this.smooth = [];
    this.origin = [];
    this.phase = "setup";
    this.frontal = false;
    this.wristHidden = false;
    this.anchor = this.stable = this.peak = this.endSince = 0;
  }
  lost(cue: Framing = "frame"): Observation {
    this.reset();
    return {
      cue,
      confidence: 0,
      joints: [],
      count: false,
      calibrated: false,
      atStart: false,
      progress: 0,
      side: -1,
    };
  }
  analyze(people: Point[][], t: number, ratio: number): Observation {
    if (people.length !== 1)
      return this.lost(people.length ? "alone" : "frame");
    const points = people[0],
      issue =
        this.config.pose === "press" &&
        [11, 12].every((i) => score(points[i]) > 0.6) &&
        Math.abs(points[11].x - points[12].x) * ratio > 0.16 &&
        [23, 24].some((i) => score(points[i]) < 0.47)
          ? undefined
          : framing(points, ratio, this.config.view);
    if (issue) return { ...this.lost(issue), landmarks: points };
    // At elbow height a frontal curl can hide the wrist for a frame.
    // Pause only after reaching the target, with the upper arm in view.
    if (this.wristHidden && t - this.last > 250) this.reset();
    this.wristHidden = false;
    if (
      this.frontal &&
      this.phase === "back" &&
      t > this.last &&
      t - this.last <= 250 &&
      score(points[11 + this.side]) >= 0.6 &&
      score(points[13 + this.side]) >= 0.6 &&
      score(points[15 + this.side]) < 0.6
    ) {
      this.wristHidden = true;
      return {
        cue: "armVisible",
        count: false,
        atStart: false,
        calibrated: true,
        landmarks: points,
        joints: [],
        side: this.side,
        confidence: 0,
        progress: 0,
      };
    }
    const setup =
      this.phase === "setup" || t - this.last > 550 || t <= this.last;
    const r = this.update(points, t, ratio);
    if (r.side < 0) return { ...r, landmarks: points };
    r.landmarks = points;
    // Render the observed limb on the same frame as the rest of the body.
    // The filtered angles are only used by the counter.
    r.joints = this.config.joints.map((i) => points[i + r.side]);
    if (setup || r.atStart) {
      const match = matchesStart(this.config.pose, points, r.side, ratio);
      if (!match) {
        r.atStart = false;
        if (setup) {
          this.reset();
          r.calibrated = false;
          r.cue = "position";
        }
      }
    }
    return r;
  }
  update(points: Point[], t: number, ratio = 1): Observation {
    const { joints, start, travel, measure } = this.config;
    if (!(ratio > 0 && Number.isFinite(ratio)) || !Number.isFinite(t))
      return this.lost();
    if (measure === "hold") {
      const arm = [11, 13, 15].map((i) => points[i]);
      const other = [12, 14, 16].map((i) => points[i]);
      if (![...arm, ...other].every((p) => score(p) > 0.7))
        return this.lost("armVisible");
      const overhead = [arm, other].every(
        ([s, e, w]) =>
          w.y < e.y &&
          e.y < s.y &&
          angle([s, e, w].map((p) => ({ ...p, x: p.x * ratio }))) > 140,
      );
      if (!overhead)
        return { ...this.lost(), cue: "position", landmarks: points };
      return {
        cue: "move",
        confidence: Math.min(...[...arm, ...other].map(score)),
        joints: arm,
        count: false,
        calibrated: true,
        atStart: true,
        progress: 0,
        side: 0,
      };
    }
    const dt = t - this.last;
    this.last = t;
    if (dt > 550 || dt <= 0) this.reset();
    const get = (side: number) => joints.map((i) => points[i + side]);
    const quality = (input: Point[]) => Math.min(...input.map(score));
    const sides = [get(0), get(1)];
    const strengths = sides.map(quality);
    // Prefer the near limb when both are visible, then lock it through the cycle.
    let side = this.preferred ?? this.side;
    if (side < 0) {
      side = Number(strengths[1] > strengths[0]);
      if (Math.min(...strengths) > 0.78) {
        const dz = (sides[0][1].z ?? 0) - (sides[1][1].z ?? 0);
        if (Math.abs(dz) > 0.08) side = Number(dz > 0);
      }
    }
    const input = sides[side],
      confidence = strengths[side];
    if (confidence < 0.6)
      return this.lost(joints.includes(25) ? "legVisible" : "armVisible");
    const upper = distance(input[0], input[1], ratio);
    if (upper < 0.055) return this.lost("nearer");
    if (this.side < 0 && measure === "curl") {
      const shoulders = [points[11], points[12]];
      this.frontal =
        shoulders.every((s) => score(s) > 0.65) &&
        Math.abs(shoulders[0].x - shoulders[1].x) * ratio > upper * 0.87;
    }
    // A wrist passes the elbow in projection during a front-facing curl.
    if (!this.frontal && distance(input[1], input[2], ratio) < 0.045)
      return this.lost(joints.includes(25) ? "legVisible" : "armVisible");
    this.side = side;
    const k = 1 - Math.exp(-dt / 75);
    this.smooth = input.map(({ x, y }, i) => {
      const a = this.smooth[i];
      return a ? { x: a.x + k * (x - a.x), y: a.y + k * (y - a.y) } : { x, y };
    });
    const [a, b, c] = this.smooth;
    // A heel lift rotates the foot around the toe. For lateral leans
    // use trunk tilt, independent of how the user holds the arms.
    const value =
      measure === "heel"
        ? (Math.atan2(c.y - b.y, Math.abs((c.x - b.x) * ratio)) * 180) / Math.PI
        : measure === "lean"
          ? (Math.atan2((b.x - c.x) * ratio, c.y - b.y) * 180) / Math.PI
          : angle(this.smooth.map((p) => ({ ...p, x: p.x * ratio })));
    const sign = Math.sign(travel);
    let progress = 0;
    const result = (cue: Cue, count = false): Observation => ({
      cue,
      confidence,
      joints: this.smooth,
      count,
      calibrated: this.phase !== "setup",
      atStart:
        this.phase === "out" &&
        Math.abs(progress) <= 0.25 &&
        (value - start) * sign <= 12 &&
        Math.abs(this.base - value) <= 19,
      progress: Math.max(0, Math.min(1, progress)),
      side,
    });
    if (this.phase === "setup") {
      const relaxed = measure === "curl" && c.y - b.y < upper * 0.42;
      if (
        (measure === "lean" && Math.abs(value) > 12) ||
        (measure === "heel" && (value < -7 || value > 40))
      ) {
        this.stable = 0;
        return result("position");
      }
      if (
        relaxed ||
        (value - start) * sign > 9 ||
        Math.abs(this.anchor - value) > 11
      ) {
        this.anchor = value;
        this.stable = 0;
        return result(
          relaxed ? "lower" : (value - start) * sign > 9 ? "position" : "ready",
        );
      }
      if (!this.stable) this.stable = t;
      if (t - this.stable < 350) return result("ready");
      this.base = value;
      this.origin = this.smooth;
      this.phase = "out";
    }
    const [a0, b0, c0] = this.origin;
    const scale = distance(a0, b0, ratio);
    const angleProgress =
      ((value - this.base) * sign) / (Math.abs(travel) * this.range);
    progress = angleProgress;
    if (measure === "lean") progress = Math.abs(angleProgress);
    if (measure === "heel") {
      const foot = distance(b0, c0, ratio);
      if (
        distance(c, c0, ratio) > foot * 0.36 ||
        Math.abs(c.y - c0.y) > foot * 0.19
      )
        return this.lost("legVisible");
      progress = Math.min(
        angleProgress,
        (b0.y - b.y) / (foot * 0.24 * this.range),
      );
    }
    if (this.frontal) {
      // Measure wrist travel relative to the elbow, in calibrated upper-arm lengths.
      // The projected elbow angle is ambiguous as the forearm points at the lens.
      if (b.y - a.y < scale * 0.45) return this.lost("armVisible");
      const span = c0.y - b0.y - (c.y - b.y);
      progress =
        span / (Math.max(0.5 * scale, c0.y - b0.y) * 1.48 * this.range);
    }
    if (measure === "squat") {
      // Oblique views understate flexion. Require both a bend and a drop in hip
      // height relative to the ankle. A knee lift alone must not count as a squat.
      const height = c0.y - a0.y;
      if (height < 0.1 || Math.abs(c.y - c0.y) > height * 0.2)
        return this.lost("legVisible");
      const drop = (height - (c.y - a.y)) / (height * 0.245 * this.range);
      const bend = (this.base - value) / (25 * this.range);
      progress =
        this.phase === "back"
          ? Math.max(drop, angleProgress)
          : Math.min(drop, bend);
    }
    if (measure === "stand" || measure === "extend") {
      // A chair stand raises the hip. A seated extension raises the ankle.
      const rise = measure === "stand" ? a0.y - a.y : c0.y - c.y;
      const lift = rise / (0.5 * scale * this.range);
      progress =
        this.phase === "back"
          ? Math.max(lift, angleProgress)
          : Math.min(lift, angleProgress);
    }
    if (this.phase === "out") {
      if (progress < 0.25) return result("move");
      this.began = t;
      this.phase = "moving";
    }
    if (this.phase === "moving") {
      this.peak = Math.max(this.peak, progress);
      if (progress >= 1) {
        if (!this.endSince) this.endSince = t;
        if (t - this.endSince >= 110 && t - this.began >= 240) {
          this.phase = "back";
          this.since = t;
        }
      } else if (progress < 0.9) this.endSince = 0;
      if (progress < 0.16) {
        const partial = this.peak > 0.55;
        this.peak = this.endSince = 0;
        this.phase = "out";
        return result(partial ? "partial" : "move");
      }
    }
    if (this.phase === "back") {
      if (progress <= 0.19 && t - this.since >= 240) {
        this.phase = "out";
        this.peak = this.endSince = 0;
        return result(t - this.began < 1050 ? "slow" : "rep", true);
      }
      return result("return");
    }
    return result("move");
  }
}

// Track both sides independently until one starts a rep. Keep that limb
// through the return so a simultaneous two-arm movement counts once.
export class MovementTracker {
  private counters: Counter[];
  private active = -1;
  private highlighted = -1;
  private last = -Infinity;
  private torso: Point[] = [];
  constructor(
    private config: Tracking,
    range: number,
  ) {
    // Keep the original near-side lock for movements where both sides
    // move together. Independent limbs need separate starting angles.
    const together = [
      "squat",
      "barbench",
      "cablepress",
      "chair",
      "wall",
      "pushup",
      "bridge",
      "hinge",
      "sithinge",
      "sidelean",
      "calf",
      "sitcalf",
      "hang",
    ].includes(config.pose);
    this.counters = together
      ? [new Counter(config, range)]
      : [0, 1].map((side) => new Counter(config, range, side));
  }
  reset() {
    this.counters.forEach((c) => c.reset());
    this.active = -1;
    this.torso = [];
    this.highlighted = -1;
  }
  lost(cue: Framing = "frame") {
    this.reset();
    return this.counters[0].lost(cue);
  }
  analyze(people: Point[][], t: number, ratio: number): Observation {
    if (t - this.last > 550 || t <= this.last) this.reset();
    this.last = t;
    if (!people.length) return this.lost();
    // In a gym, keep a previously acquired subject only if the torso
    // remains unambiguous. Never choose by detector array order.
    const torso = (pose: Point[]) => [11, 12, 23, 24].map((i) => pose[i]);
    const near = people.filter((p) => {
      const offsets = torso(p).flatMap((point, i) =>
        score(point) > 0.45 && score(this.torso[i]) > 0.45
          ? [distance(point, this.torso[i], ratio)]
          : [],
      );
      return (
        offsets.length >= 2 &&
        offsets.reduce((a, b) => a + b, 0) / offsets.length < 0.14
      );
    });
    if (people.length > 1 && near.length !== 1) return this.lost("alone");
    const person = near[0] ?? people[0];
    if (
      !near.length &&
      this.torso.filter((p) => score(p) > 0.45).length >= 2 &&
      torso(person).filter((p) => score(p) > 0.45).length >= 2
    )
      this.reset();
    this.torso = torso(person);
    const results = this.counters.map((c) => c.analyze([person], t, ratio));
    if (this.active >= 0) {
      const result = results[this.active];
      if (!result.calibrated || result.count || result.atStart) {
        results.forEach((_, i) => {
          if (i !== this.active && !results[i].atStart)
            this.counters[i].reset();
        });
        this.active = -1;
      }
      return result;
    }
    // Keep a steady highlight at rest despite tiny confidence fluctuations.
    // Once either side moves, progress takes priority over that preference.
    const rank = (r: Observation) =>
      Number(r.calibrated) * 4 +
      r.progress * 2 +
      r.confidence +
      (r.side >= 0 && r.side === this.highlighted && r.progress < 0.15
        ? 0.08
        : 0);
    const i =
      results.length === 2 && rank(results[1]) > rank(results[0]) ? 1 : 0;
    const result = results[i];
    this.highlighted = result.side;
    if (result.calibrated && result.progress >= 0.25) this.active = i;
    return result;
  }
}
