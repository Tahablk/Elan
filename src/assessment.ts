import {
  type AssessmentDraft,
  type Data,
  type Profile,
  type CheckResult,
  week,
  key,
} from "./data.js";
import type { Exercise } from "./library.js";
import type { Region } from "./more.js";

// One repeatable movement per region. These are working sets and mobility
// checks. An isolated muscle's force cannot be measured from a camera.
const movements: Record<Region, string[]> = {
  chest: ["floorpress", "wall"],
  quads: ["squat", "chair", "leg"],
  back: ["row", "seatedrow", "pullapart"],
  glutes: ["bridge", "glute"],
  shoulders: ["press", "raise", "frontlift"],
  hams: ["hamstring", "hinge"],
  biceps: ["curl", "band"],
  calves: ["calf", "sitcalf"],
  triceps: ["triceps", "closepress"],
  hips: ["sideleg", "sitmarch", "knee"],
  grip: ["wrist", "hammer"],
  inner: ["wide"],
  traps: ["shrug", "scapula"],
  abs: ["deadbug", "sitmarch"],
  sides: ["twist"],
  lumbar: ["hinge"],
};
export function testGroups(allowed: Exercise[]) {
  const groups = Object.entries(movements).map(([region, ids]) => ({
    region: region as Region,
    choices: ids.flatMap((id) => allowed.filter((e) => e.id === id)),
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
// A seated march, for example, can be the only available check for both
// hips and abdominals. Record the movement once and respect explicit skips.
export function updateDraft(
  groups: ReturnType<typeof testGroups>,
  answers: AssessmentDraft,
  region: Region,
  answer: CheckResult | null,
) {
  const draft = { ...answers, [region]: answer };
  if (answer) {
    for (const other of groups) {
      const current = draft[other.region];
      if (
        current?.exercise === answer.exercise ||
        (current === undefined &&
          other.choices.length === 1 &&
          other.choices[0].id === answer.exercise)
      )
        draft[other.region] = answer;
    }
  }
  return draft;
}
export function buildProgram(
  data: Data,
  answers: AssessmentDraft,
  days: number[],
): Data {
  const results = Object.values(answers).filter((v): v is CheckResult => !!v);
  const ids = [...new Set(results.map((x) => x.exercise))];
  const checks = [...(data.checks ?? [])];
  for (const c of results) {
    const previous = checks.findIndex(
      (old) => old.exercise === c.exercise && old.date === c.date,
    );
    if (previous !== -1) checks.splice(previous, 1);
    checks.push(c);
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
    .filter((day) => p.days.includes(day));
  const index = days.indexOf(date.getDay());
  const available = (id: string) => allowed.some((e) => e.id === id);
  if (index < 0) return ["walk", "open"].filter(available);
  const tests = (p.testedExercises ?? []).flatMap((id) =>
    allowed.filter((e) => e.id === id && !e.hard && !e.timed && !e.manualOnly),
  );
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
  const intro = warm[index % 2] ?? warm[0];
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
    ex.optionalWeights &&
    p.gear.includes("dumbbell") &&
    !p.limits.includes("arm")
  );
}
