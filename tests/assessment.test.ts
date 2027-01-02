import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  week,
  schema,
  key,
  type AssessmentDraft,
} from "../src/data.js";
import { eligible, plan, prescription, workingLoad } from "../src/library.js";
import {
  applicableDraft,
  buildProgram,
  recordCheck,
  testGroups,
  saveAnswer,
} from "../src/assessment.js";
import { muscles } from "../src/more.js";

const days = [1, 3, 5, 0];
const dates = week(new Date(2027, 0, 1));

test("the full assessment covers 16 areas across four strength days and three walks", () => {
  const data = initial(1);
  const groups = testGroups(eligible(data.profile));
  assert.equal(groups.length, Object.keys(muscles).length);
  const answers: AssessmentDraft = {};
  for (const { region, choices } of groups) {
    for (const e of choices)
      assert.ok(e.regions?.includes(region), region + " " + e.id);
    answers[region] = recordCheck(data, choices[0].id, 0, 6, "ok");
  }
  const proposed = schema.parse(buildProgram(data, answers, days));
  assert.equal(data.profile.routine, undefined);
  assert.equal(proposed.checks?.length, 16);
  assert.equal(proposed.workouts.length, 0);
  const scheduled = dates.map((d) => plan(proposed, d));
  assert.deepEqual(
    scheduled.map((ids) => ids.includes("walk")),
    [false, true, false, true, false, true, false],
  );
  const tested = proposed.profile.testedExercises!;
  assert.deepEqual(
    scheduled
      .flat()
      .filter((id) => tested.includes(id))
      .sort(),
    [...tested].sort(),
  );
  proposed.profile.minutes = 5;
  const seen = new Set<string>();
  for (let i = 0; i < 5; i++) {
    for (const d of dates) {
      const day = new Date(d);
      day.setDate(day.getDate() + 7 * i);
      const items = plan(proposed, day).filter((id) => tested.includes(id));
      assert.ok(items.length <= 1);
      items.forEach((item) => seen.add(item));
    }
  }
  assert.equal(seen.size, 16);
});

test("incompatible results drop out, skips persist and edited dates take priority", () => {
  const data = initial(1);
  data.profile.limits = ["seated"];
  data.profile.avoid = ["press"];
  const allowed = eligible(data.profile);
  const draft = applicableDraft(allowed, {
    chest: recordCheck(data, "floorpress", 0, 5, "ok"),
    quads: recordCheck(data, "squat", 0, 5, "ok"),
    shoulders: recordCheck(data, "press", 0, 5, "ok"),
    biceps: recordCheck(data, "curl", 2.7, 5, "ok"),
    grip: null,
  });
  assert.deepEqual(Object.keys(draft).sort(), ["biceps", "grip"]);
  const proposed = buildProgram(data, draft, days);
  assert.deepEqual(proposed.profile.testedExercises, ["curl"]);
  assert.equal(
    dates.flatMap((day) => plan(proposed, day)).includes("walk"),
    false,
  );
  assert.deepEqual(plan(proposed, dates[2]), []);
  proposed.plans[key(dates[0])] = ["leg", "squat"];
  assert.deepEqual(plan(proposed, dates[0]), ["leg"]);
});

test("effort, reps and load adapt, with workouts and retests ordered within one day", () => {
  const data = initial(1);
  data.profile.weights = [2, 5, 7];
  const answer = recordCheck(data, "curl", 5, 8, "easy");
  let d = buildProgram(data, { biceps: answer }, days);
  assert.deepEqual(prescription(d, "curl"), { sets: 2, reps: 8, rest: 45 });
  assert.equal(workingLoad(d, "curl")?.last, 5);
  d.workouts.push({
    date: answer.date,
    id: "today",
    seconds: 30,
    sets: [{ exercise: "curl", load: 2, reps: 4 }],
    difficulty: "easy",
    pain: false,
    tired: false,
    observations: [],
  });
  assert.equal(prescription(d, "curl").reps, 5);
  assert.equal(workingLoad(d, "curl")?.last, 2);
  d = buildProgram(d, { biceps: recordCheck(d, "curl", 5, 6, "hard") }, days);
  assert.equal(d.checks?.length, 1);
  assert.deepEqual(prescription(d, "curl"), { sets: 1, reps: 4, rest: 75 });
  assert.equal(workingLoad(d, "curl")?.next, 2);
});

test("a stand-alone check covers only the chosen region and also feeds the plan", () => {
  const d = initial(1);
  const a = recordCheck(d, "sitmarch", 0, 6, "ok");
  const one = saveAnswer(d, "hips", a);
  assert.equal(one.checks?.length, 1);
  assert.equal(one.assessmentDraft?.abs, undefined);
  assert.equal(one.workouts.length, 0);
  const both = saveAnswer(one, "abs", a);
  assert.equal(both.checks?.length, 2);
  const plan = buildProgram(both, both.assessmentDraft!, days);
  assert.deepEqual(plan.profile.testedExercises, ["sitmarch"]);
  assert.equal(plan.checks?.length, 2);
  const retest = saveAnswer(plan, "abs", { ...a, reps: 9 });
  assert.equal(retest.checks?.length, 2);
  assert.equal(retest.checks?.at(-1)?.reps, 9);
});
test("each standard home region offers a choice and a camera test", () => {
  for (const g of testGroups(eligible(initial(1).profile))) {
    assert.ok(g.choices.length >= 2, g.region);
    assert.ok(
      g.choices.some((e) => e.tracking),
      g.region,
    );
  }
});
