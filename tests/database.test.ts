import { test } from "node:test";
import assert from "node:assert/strict";
import { connect } from "../server/database.js";
test("account ownership, stale saves, guest upgrade, second device and deletion", async () => {
  const db = await connect(undefined, "memory://");
  try {
    const first = await db.open(1),
      second = await db.open(2);
    const a = (await db.owner(first))!,
      b = (await db.owner(second))!;
    const data = (await db.read(a))!.data;
    data.profile.name = "A";
    assert.equal(await db.save(a, 0, data), 1);
    assert.equal(await db.save(a, 0, data), undefined);
    assert.equal((await db.read(b))!.data.profile.name, "");
    const login = await db.open(2, "person", a);
    assert.equal(await db.owner(first), undefined);
    const phone = await db.open(4, "person");
    assert.equal(await db.owner(phone), await db.owner(login));
    assert.equal((await db.read(a))!.data.profile.name, "A");
    await db.erase(a);
    assert.equal(await db.owner(phone), undefined);
    assert.ok(await db.read(b));
  } finally {
    await db.close();
  }
});

test("chat quotas persist and failed reservations do not consume global capacity", async () => {
  const db = await connect(undefined, "memory://");
  try {
    const day = new Date("2027-01-03T12:00:00Z");
    for (let i = 0; i < 20; i++)
      assert.equal(await db.reserveChat("one", day), true);
    for (let i = 0; i < 25; i++)
      assert.equal(await db.reserveChat("one", day), false);
    for (let user = 0; user < 49; user++)
      for (let n = 0; n < 20; n++)
        assert.equal(await db.reserveChat("u" + user, day), true);
    assert.equal(await db.reserveChat("new", day), false);
    assert.equal(
      await db.reserveChat("one", new Date("2027-02-01T12:00:00Z")),
      true,
    );
  } finally {
    await db.close();
  }
});

test("shared AI allowance reserves atomically, accounts for usage, and retains failed calls", async () => {
  const db = await connect(undefined, "memory://");
  const now = new Date("2027-03-01T12:00:00Z");
  try {
    const reservations = await Promise.all(
      Array.from({ length: 60 }, () => db.reserveAI(100000, now)),
    );
    assert.equal(reservations.filter(Boolean).length, 50);
    assert.equal(await db.reserveAI(100000, now), undefined);
    await reservations[0]!({ input_tokens: 1000, output_tokens: 100 });
    // 1,750 microdollars used, 98,250 refunded. A whole new reservation still cannot fit.
    assert.equal(await db.reserveAI(100000, now), undefined);
    await reservations[1]!({ input_tokens: 1000, output_tokens: 100 });
    assert.ok(await db.reserveAI(100000, now));
    await reservations[1]!({ input_tokens: 0, output_tokens: 0 });
    assert.equal(await db.reserveAI(100000, now), undefined);
    assert.ok(await db.reserveAI(100000, new Date("2027-04-01T12:00:00Z")));
  } finally {
    await db.close();
  }
});
test("read-only sharing requires an unused code, filters private notes, and can be revoked", async () => {
  const db = await connect(undefined, "memory://");
  try {
    const account = async (name: string) =>
      (await db.owner(await db.open(1, name)))!;
    const viewer = await account("viewer"),
      a = await account("a"),
      b = await account("b"),
      stranger = await account("stranger");
    const old = await db.issueCode(viewer, "Old");
    const { code } = await db.issueCode(viewer, "Ali");
    assert.equal(await db.share(a, old.code, "Mary"), false);
    assert.equal(await db.share(viewer, code, "Self"), false);
    assert.deepEqual(await db.previewCode(a, code), {
      label: "Ali",
      friend: false,
    });
    assert.equal(await db.share(a, code, "Mary"), true);
    assert.equal(await db.share(stranger, code, "Extra"), false);
    const next = await db.issueCode(viewer, "Ali");
    assert.equal(await db.share(b, next.code, "Paul"), true);
    const data = (await db.read(a))!.data;
    data.workouts.push({
      id: "private",
      date: "2027-01-01",
      seconds: 100,
      sets: [{ exercise: "curl", reps: 0 }],
      difficulty: "hard",
      pain: true,
      tired: true,
      observations: ["private"],
    });
    await db.save(a, 0, data);
    const linked = await db.family(viewer);
    assert.deepEqual(
      linked.following.map((l) => l.name),
      ["Mary", "Paul"],
    );
    assert.deepEqual(linked.following[0].workouts, []);
    const sets = [
      { exercise: "curl", reps: 5, load: 2 },
      { exercise: "hang", reps: 0, seconds: 10 },
    ];
    data.workouts[0].sets.push(...sets);
    await db.save(a, 1, data);
    const link = linked.following[0].id;
    await db.revoke(stranger, link);
    assert.deepEqual((await db.family(viewer)).following[0], {
      id: link,
      name: "Mary",
      workouts: [{ date: "2027-01-01", seconds: 100, sets }],
    });
    assert.deepEqual(await db.family(stranger), { following: [], sharing: [] });
    assert.deepEqual(await db.family(a), {
      following: [],
      sharing: [{ name: "Ali", id: link }],
    });
    await db.revoke(a, link);
    assert.equal((await db.family(viewer)).following.length, 1);
    await db.erase(b);
    assert.equal((await db.family(viewer)).following.length, 0);
  } finally {
    await db.close();
  }
});

test("an owner decision belongs to one browser and cannot be redeemed twice", async () => {
  const db = await connect(undefined, "memory://");
  const owner = "owner@example.org";
  try {
    const req = (await db.requestLogin("one", "one@example.org", owner))!;
    assert.equal(
      await db.reviewLogin(req.review, "someone@example.org", true),
      undefined,
    );
    assert.equal((await db.checkLogin(req.review, owner, 1)).status, "expired");
    assert.equal(
      (await db.checkLogin(req.browser, owner, 1)).status,
      "pending",
    );
    await db.reviewLogin(req.review, owner, true);
    const results = await Promise.all([
      db.checkLogin(req.browser, owner, 1),
      db.checkLogin(req.browser, owner, 1),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [
      "approved",
      "expired",
    ]);
    const returning = (await db.requestLogin("one", "one@example.org", owner))!;
    assert.equal(returning.existing, true);
    await db.reviewLogin(returning.review, owner, true);
    await db.erase((await db.owner(results.find((r) => r.token)!.token!))!);
    assert.equal(
      (await db.checkLogin(returning.browser, owner, 1)).status,
      "expired",
    );
  } finally {
    await db.close();
  }
});
