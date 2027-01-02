import {
  type AssessmentDraft,
  type Data,
  type Profile,
  type CheckResult,
  trainingDays,
  older,
  week,
  key,
} from "./data.js";
import type { Exercise } from "./library.js";
import type { Region } from "./more.js";

// One repeatable movement per region. These are working sets and mobility
// checks. An isolated muscle's force cannot be measured from a camera.
const movements: Record<Region, string[]> = {
  chest: ["floorpress", "wall", "closepress", "pushup"],
  quads: ["squat", "chair", "leg", "wide", "split"],
  back: [
    "row",
    "seatedrow",
    "pullapart",
    "scapula",
    "latband",
    "barrow",
    "pullup",
    "chinup",
    "assisted",
  ],
  glutes: ["bridge", "glute", "squat", "chair", "sideleg", "hinge"],
  shoulders: ["press", "raise", "frontlift", "fly"],
  hams: ["hamstring", "hinge", "bridge", "glute", "barrdl"],
  biceps: ["curl", "band", "hammer", "chinup"],
  calves: ["calf", "sitcalf"],
  triceps: ["triceps", "closepress", "wall", "pushup", "press"],
  hips: ["sideleg", "sitmarch", "knee", "deadbug"],
  grip: ["wrist", "hammer", "shrug"],
  inner: ["wide", "kneesin"],
  traps: ["shrug", "scapula", "row", "pullapart"],
  abs: ["deadbug", "sitmarch", "knee"],
  sides: ["sidelean", "twist"],
  lumbar: ["hinge", "sithinge", "barrdl", "barrow"],
};
const alternatives: Partial<Record<Region, string[]>> = {
  chest: ["chestmachine", "dbbench", "cablepress", "barbench"],
  quads: ["legpress", "legextension"],
  back: ["rowmachine", "pulldown"],
  shoulders: ["shouldermachine"],
  hams: ["legcurl"],
  hips: ["abductor"],
  inner: ["adductor"],
  biceps: ["cablecurl"],
  triceps: ["pushdown"],
};
export function testGroups(allowed: Exercise[]) {
  const groups = Object.entries(movements).map(([region, ids]) => ({
    region: region as Region,
    choices: [...(alternatives[region as Region] ?? []), ...ids].flatMap((id) =>
      allowed.filter((e) => e.id === id),
    ),
  }));
  return groups.filter((group) => group.choices.length);
}
export function applicableDraft(
  allowed: Exercise[],
  draft: AssessmentDraft = {},
) {
  const valid: AssessmentDraft = {};
  for (const { region, choices } of testGroups(allowed)) {
    const entry = draft[region];
    if (
      entry === null ||
      (entry && choices.some((e) => e.id === entry.exercise))
    )
      valid[region] = entry;
  }
  return valid;
}
// Checks saved before per-region selection are assigned to a single primary
// target. A compound lift must not silently complete every secondary muscle.
export function checkRegion(c: CheckResult): Region | undefined {
  if (c.region && Object.hasOwn(movements, c.region)) return c.region as Region;
  return (
    (Object.keys(movements) as Region[]).find(
      (r) => movements[r][0] === c.exercise,
    ) ??
    (Object.keys(movements) as Region[]).find(
      (r) =>
        movements[r].includes(c.exercise) ||
        alternatives[r]?.includes(c.exercise),
    )
  );
}
function storeCheck(checks: CheckResult[], c: CheckResult) {
  const idx = checks.findIndex(
    (old) =>
      old.exercise === c.exercise &&
      old.date === c.date &&
      checkRegion(old) === checkRegion(c),
  );
  if (idx >= 0) checks.splice(idx, 1);
  checks.push(c);
}
export function saveAnswer(
  data: Data,
  region: Region,
  answer: CheckResult | null,
): Data {
  const checks = [...(data.checks ?? [])];
  const draft = { ...data.assessmentDraft };
  const item = answer && { ...answer, region };
  if (item) storeCheck(checks, item);
  draft[region] = item;
  return { ...data, checks, assessmentDraft: draft };
}
export function buildProgram(
  data: Data,
  answers: AssessmentDraft,
  days: number[],
): Data {
  const results = Object.entries(answers).flatMap(([region, c]) =>
    c ? [{ ...c, region }] : [],
  );
  const ids = [...new Set(results.map((x) => x.exercise))];
  const checks = [...(data.checks ?? [])];
  for (const c of results) {
    if (
      !checks.some(
        (old) =>
          old.exercise === c.exercise &&
          old.date === c.date &&
          old.region === c.region &&
          old.reps === c.reps &&
          old.load === c.load &&
          old.effort === c.effort,
      )
    )
      storeCheck(checks, c);
  }
  return {
    ...data,
    profile: {
      ...data.profile,
      routine: "assessed",
      testedExercises: ids,
      days: [...new Set(days)],
    },
    checks,
    assessmentDraft: null,
  };
}
export function assessedDay(data: Data, date: Date, allowed: Exercise[]) {
  const p = data.profile;
  const days = week(date)
    .map((d) => d.getDay())
    .filter((day) => trainingDays(p).includes(day));
  const index = days.indexOf(date.getDay());
  const available = (id: string) => allowed.some((e) => e.id === id);
  if (index < 0) return ["walk", "open"].filter(available);
  const groups = testGroups(allowed);
  const tests = [
    ...new Set(
      (p.testedExercises ?? []).flatMap((id) => {
        const exact = allowed.find((e) => e.id === id && !e.timed);
        if (exact) return [exact];
        const region = (Object.keys(alternatives) as Region[]).find((r) =>
          alternatives[r]?.includes(id),
        );
        const substitute = groups.find((g) => g.region === region)?.choices[0];
        return substitute ? [substitute] : [];
      }),
    ),
  ];
  if (!tests.length) return [];
  // Distribute upper and lower body across alternating days. With a
  // short session, rotate the remaining exercises into the next week.
  const slots = days.map(() => [] as string[]);
  const lower = (e: Exercise) =>
    e.kind === "lower" ||
    e.kind === "core" ||
    e.kind === "balance" ||
    e.id === "twist";
  for (const half of [0, 1]) {
    const group = tests.filter((e) => Number(lower(e)) === half);
    const target = slots.filter((_, i) => i % 2 === half);
    const buckets = target.length ? target : slots;
    group.forEach((e, i) => buckets[i % buckets.length].push(e.id));
  }
  if (days.length === 3 && tests.length >= 6) {
    // Share tested push, pull and leg movements across the three days.
    for (const regions of [
      ["chest", "shoulders"],
      ["back"],
      ["quads"],
      ["hams", "glutes"],
    ]) {
      const move = tests.find((e) => regions.includes(e.regions?.[0] ?? ""));
      if (!move) continue;
      const bucket = slots
        .filter((slot) => !slot.includes(move.id))
        .sort((a, b) => a.length - b.length)[0];
      bucket?.push(move.id);
    }
  }
  // A partial assessment may have results for only one half of the body.
  // Spread those movements out without adding an untested exercise.
  for (const empty of slots.filter((slot) => !slot.length)) {
    const largest = slots.reduce((a, b) => (a.length >= b.length ? a : b));
    if (largest.length > 1) empty.push(largest.pop()!);
  }
  const warm = ["roll", "warm", "ankle"].filter(available);
  const items = slots[index];
  if (!items.length) return [];
  const limit = Math.max(1, Math.floor(p.minutes / 3));
  const monday = week(date)[0];
  const weekIndex = Math.floor(
    Date.UTC(monday.getFullYear(), monday.getMonth(), monday.getDate()) /
      604800000,
  );
  const offset = items.length > limit ? (weekIndex * limit) % items.length : 0;
  const exerciseIds = items
    .concat(items)
    .slice(offset, offset + Math.min(items.length, limit));
  const intro =
    older(p) && available("balance") && index % 2 === 1
      ? "balance"
      : (warm[index % 2] ?? warm[0]);
  return intro ? [intro, ...exerciseIds] : exerciseIds;
}
export function checkStillApplies(
  check: CheckResult,
  session?: Data["workouts"][number],
) {
  if (!session || session.date < check.date) return true;
  return session.date === check.date && check.afterWorkout === session.id;
}
export function recordCheck(
  data: Data,
  id: string,
  load: number,
  reps: number,
  effort: CheckResult["effort"],
): CheckResult {
  const afterWorkout =
    data.workouts.filter((w) => w.sets.some((s) => s.exercise === id)).at(-1)
      ?.id ?? null;
  return {
    exercise: id,
    date: key(new Date()),
    load,
    reps,
    effort,
    afterWorkout,
  };
}
export function canLoad(p: Profile, ex: Exercise) {
  return (
    ex.totalLoad ||
    (ex.optionalWeights &&
      p.gear.includes("dumbbell") &&
      !p.limits.includes("arm"))
  );
}
