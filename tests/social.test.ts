import { test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "../server/database";
import { initial, key, week, schema, type Workout } from "../src/data";
import { catalog, plan, prescription, workingLoad } from "../src/library";
import { demoSteps } from "../src/demoSteps";

test("verified coach sees roster, trainers control sharing, friends share both ways and revoke together", async () => {
  const db = await connect(undefined, "memory://");
  try {
    const admin = "owner@example.com";
    async function approve(sub: string, email: string) {
      const request = (await db.requestLogin(sub, email, admin))!;
      await db.reviewLogin(request.review, admin, true);
      const session = await db.checkLogin(request.browser, admin, 1);
      return (await db.owner(session.token!))!;
    }
    const coach = await approve("coach", admin),
      a = await approve("person", "a@example.com"),
      b = await approve("friend", "b@example.com");
    const data = initial(1);
    data.profile.name = "Nadia";
    data.profile.weight = 78;
    data.measurements = [{ date: "2027-01-02", weight: 78 }];
    data.workouts.push({
      id: "walk1",
      date: "2027-01-02",
      sets: [{ exercise: "walk", seconds: 1800, reps: 0 }],
      observations: ["private"],
      difficulty: "ok",
      pain: false,
      tired: false,
      seconds: 1800,
    });
    await db.save(a, 0, data);
    assert.equal((await db.family(coach, admin)).roster?.length, 2);
    assert.equal(
      (await db.family(coach, "other@example.com")).roster,
      undefined,
    );
    assert.equal((await db.family(b, admin)).roster, undefined);
    assert.equal((await db.family(coach, admin)).following.length, 0);
    assert.ok(await db.shareMonitor(a, admin, "Nadia"));
    const consent = await db.family(coach, admin);
    assert.equal(consent.following[0].workouts[0].sets[0].seconds, 1800);
    assert.ok(
      !/weight|private|measurements|profile|pain/.test(JSON.stringify(consent)),
    );
    const { code } = await db.issueCode(a, "Nadia", true);
    assert.equal((await db.previewCode(b, code)).friend, true);
    assert.equal(await db.share(b, code, "Friend"), false);
    assert.equal(await db.share(b, code, "Friend", true), true);
    assert.equal(await db.share(b, code, "Friend", true), false);
    const pair = await db.family(b, admin);
    assert.equal(pair.following[0].friend, true);
    assert.equal((await db.family(a, admin)).following[0].name, "Friend");
    await db.revoke(coach, pair.following[0].id);
    assert.equal((await db.family(b, admin)).following.length, 1);
    await db.revoke(a, pair.following[0].id);
    assert.equal((await db.family(a, admin)).following.length, 0);
    assert.equal((await db.family(b, admin)).following.length, 0);
    await db.revoke(a, consent.following[0].id);
    assert.equal((await db.family(coach, admin)).following.length, 0);
  } finally {
    await db.close();
  }
});
test("four strength days, three walks, date overrides and seated profile", () => {
  const d = initial(1),
    days = week(new Date(2027, 0, 1));
  d.profile.routine = "fourThree";
  d.profile.minutes = 30;
  d.profile.gear.push("band");
  const sessions = days.map((day) => plan(d, day));
  assert.deepEqual(
    sessions.map((s) => s.includes("walk")),
    [false, true, false, true, false, true, false],
  );
  assert.equal(
    sessions.filter((s) =>
      s.some((id) =>
        catalog.some(
          (e) => e.id === id && ["lower", "upper"].includes(e.kind!),
        ),
      ),
    ).length,
    4,
  );
  assert.ok(sessions[0].includes("band"));
  assert.equal(prescription(d, "walk").reps, 1800);
  d.plans[key(days[0])] = [];
  assert.deepEqual(plan(d, days[0]), []);
  d.profile.limits = ["seated"];
  assert.ok(days.every((day) => !plan(d, day).includes("walk")));
  assert.equal(catalog.length, new Set(catalog.map((e) => e.id)).size);
  for (const e of catalog) {
    assert.ok(e.regions?.length);
    assert.ok(
      demoSteps(e.id).every(
        (x) => x.split("|").length === 3 && !x.includes("undefined"),
      ),
    );
  }
});
test("increment suggestions use inventory, distinct weeks and feedback, checks influence targets", () => {
  const d = initial(1);
  d.profile.weights = [2, 5, 5.5, 10, 20];
  d.checks = [
    { date: "2026-12-01", exercise: "row", load: 5, reps: 6, effort: "ok" },
  ];
  assert.equal(prescription(d, "row").reps, 6);
  assert.equal(workingLoad(d, "row")?.last, 5);
  const w: Workout = {
    id: "one",
    date: "2027-01-01",
    sets: [{ exercise: "row", load: 5, reps: 10 }],
    difficulty: "easy",
    seconds: 60,
    pain: false,
    tired: false,
    observations: [],
  };
  d.workouts = [w, { ...w, id: "two" }];
  assert.ok(!workingLoad(d, "row")?.next);
  d.workouts[1].date = "2027-01-08";
  assert.equal(workingLoad(d, "row")?.next, 5.5);
  d.profile.weights = [2, 5, 10];
  assert.ok(!workingLoad(d, "row")?.next);
  assert.equal(prescription(d, "row").reps, 11);
  d.workouts[1].tired = true;
  assert.equal(workingLoad(d, "row")?.next, 2);
  d.workouts[1].pain = true;
  assert.equal(workingLoad(d, "row")?.next, undefined);
  assert.ok(schema.safeParse(d).success);
});
