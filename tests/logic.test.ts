import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, schema, week, key, type Workout } from "../src/data";
import { eligible, plan, prescription } from "../src/library";
import { framed } from "../src/movement";
const date = new Date(2026, 11, 31);
test("restrictions and equipment apply to overrides, including custom inventory", () => {
  const d = initial(date.getDay());
  d.plans[key(date)] = ["chair", "curl", "band", "leg", "squat", "ankle"];
  d.profile.limits = ["knee"];
  d.profile.gear = ["chair", "band", "bike"];
  assert.deepEqual(plan(d, date), ["curl", "band", "ankle"]);
  d.profile.avoid = ["band"];
  assert.deepEqual(plan(d, date), ["curl", "ankle"]);
  assert.equal(week(date).at(-1)?.getFullYear(), 2027);
  assert.ok(!eligible(d.profile).some((e) => e.hard));
});
test("difficulty, pain, fatigue and uncertainty override prior easy performance", () => {
  const d = initial(1);
  const w: Workout = {
    id: "a",
    date: key(date),
    seconds: 90,
    sets: [{ exercise: "curl", reps: 8 }],
    difficulty: "easy",
    tired: false,
    pain: false,
    observations: [],
  };
  d.workouts = [w, w];
  assert.equal(prescription(d, "curl").reps, 10);
  for (const state of [
    { tired: true },
    { pain: true },
    { difficulty: "unsure" as const },
    { difficulty: "hard" as const },
  ]) {
    d.workouts = [w, w, { ...w, ...state }];
    assert.equal(prescription(d, "curl").reps, 5);
  }
});
test("framing, body scale and view", () => {
  const points = Array.from({ length: 33 }, (_, i) => ({
    x: i % 2 ? 0.4 : 0.6,
    y: i < 23 ? 0.32 : 0.62,
    visibility: 0.99,
  }));
  assert.ok(framed(points, 1, "front"));
  assert.ok(!framed(points, 1, "side"));
  points[11].visibility = 0.3;
  assert.ok(!framed(points, 1, "front"));
});
test("new profiles, seated-only exercise selection and saved overrides", () => {
  const d = initial(date.getDay());
  assert.equal(d.profile.age, null);
  for (const age of [40, 68, 90])
    assert.ok(
      schema.safeParse({ ...d, profile: { ...d.profile, age } }).success,
    );
  d.profile.limits = ["seated"];
  d.profile.experience = true;
  d.plans[key(date)] = [
    "chair",
    "leg",
    "squat",
    "curl",
    "wall",
    "knee",
    "roll",
    "ankle",
  ];
  assert.deepEqual(plan(d, date), ["leg", "curl", "roll", "ankle"]);
  d.profile.limits.push("arm");
  assert.deepEqual(plan(d, date), ["leg", "ankle"]);
  d.profile.gear = [];
  assert.deepEqual(plan(d, date), []);
});

test("older profiles retain the default home photo and gender does not change planning", () => {
  const d = initial(date.getDay());
  const legacy = { ...d, profile: { ...d.profile, gender: undefined } };
  assert.equal(schema.parse(legacy).profile.gender, null);
  for (const gender of ["woman", "man"] as const) {
    const value = schema.parse({ ...d, profile: { ...d.profile, gender } });
    assert.equal(value.profile.gender, gender);
    assert.deepEqual(plan(value, date), plan(d, date));
  }
});

import { switchVenue } from "../src/library";
test("venue inventory, age and movement preferences affect recommendations", () => {
  const d = initial(date.getDay());
  d.profile.age = 16;
  d.profile.days = [date.getDay()];
  d.profile.experience = true;
  const gear = d.profile.gear;
  d.profile = switchVenue(d.profile, "gym");
  assert.ok(schema.safeParse(d).success);
  assert.ok(plan(d, date).includes("legpress"));
  assert.ok(
    !eligible(d.profile).some((e) => e.hard || e.gear.includes("barbell")),
  );
  d.profile.gear = d.profile.gear.filter((g) => g !== "legpress");
  d.profile = switchVenue(d.profile, "home");
  assert.deepEqual(d.profile.gear, gear);
  d.profile = switchVenue(d.profile, "gym");
  assert.ok(!plan(d, date).includes("legpress"));
  d.profile.limits = ["knee"];
  assert.ok(!plan(d, date).includes("legextension"));
  d.profile = switchVenue(d.profile, "home");
  d.profile.limits = [];
  d.profile.age = 72;
  d.profile.experience = false;
  assert.ok(plan(d, date).includes("balance"));
  assert.equal(prescription(d, "curl").sets, 1);
  d.profile.age = 15;
  assert.ok(!schema.safeParse(d).success);
});

import { muscleLevels } from "../src/muscleLevels";
import { recordCheck, saveAnswer, testGroups } from "../src/assessment";

test("muscle tiers use four seven-day windows without rewarding repeat sets on the same day", () => {
  const d = initial(1);
  const day = (offset: number) => key(new Date(2026, 11, 31 - offset));
  const check = { ...recordCheck(d, "wall", 0, 5, "ok"), date: day(0) };
  const state = saveAnswer(d, "chest", check);
  const score = () => muscleLevels(state, date);
  assert.equal(score().chest, 1);
  assert.equal(score().triceps, 0);
  for (const [offset, expected] of [
    [0, 1],
    [6, 1],
    [7, 2],
    [13, 2],
    [14, 3],
    [27, 4],
    [28, 4],
  ]) {
    state.workouts.push({
      date: day(offset),
      id: String(offset),
      sets: [
        { exercise: "barbench", reps: 5, load: 20 },
        { exercise: "curl", reps: 0 },
      ],
      seconds: 60,
      difficulty: "ok",
      pain: false,
      tired: false,
      observations: [],
    });
    assert.equal(score().chest, expected);
    assert.equal(score().triceps, expected);
    assert.equal(score().back, 0);
    assert.equal(score().biceps, 0);
  }
  assert.equal(muscleLevels(state, new Date(2027, 0, 28)).chest, 0);
});
test("chest checks include the three presses only for compatible inventories and profiles", () => {
  const profile = switchVenue(initial(1).profile, "gym");
  const choices = () =>
    testGroups(eligible(profile)).find((g) => g.region === "chest")!.choices;
  assert.equal(
    choices().some((e) => e.id === "barbench"),
    false,
  );
  profile.experience = true;
  assert.equal(choices().find((e) => e.id === "barbench")?.totalLoad, true);
  assert.equal(choices().find((e) => e.id === "cablepress")?.totalLoad, true);
  assert.equal(
    choices().find((e) => e.id === "dbbench")?.optionalWeights,
    true,
  );
  profile.age = 17;
  assert.equal(
    choices().some((e) => e.id === "barbench"),
    false,
  );
  profile.gear = profile.gear.filter(
    (g) => g !== "bench" && g !== "chestcable",
  );
  assert.equal(
    choices().some((e) => ["cablepress", "dbbench", "barbench"].includes(e.id)),
    false,
  );
});
