import assert from "node:assert/strict";
const base = (process.env.TEST_URL || "http://127.0.0.1:5173") + "/api/";
async function guest() {
  const r = await fetch(base + "state");
  const cookie = r.headers.get("set-cookie").split(";")[0];
  assert.match(r.headers.get("set-cookie"), /HttpOnly/);
  const state = await r.json();
  const request = (endpoint, method = "GET", body, origin) =>
    fetch(base + endpoint, {
      method,
      headers: {
        cookie,
        "content-type": "application/json",
        ...(origin ? { origin } : {}),
      },
      body: JSON.stringify(body),
    });
  return { state, request };
}
const a = await guest(),
  b = await guest();
try {
  assert.notEqual(a.state.id, b.state.id);
  a.state.data.profile.name = "test";
  assert.equal(
    (await a.request("state", "PUT", a.state, "https://different.invalid"))
      .status,
    403,
  );
  assert.equal((await a.request("state", "PUT", a.state)).status, 200);
  assert.equal((await a.request("state", "PUT", a.state)).status, 409);
  assert.equal((await b.request("state", "PUT", a.state)).status, 403);
  assert.equal((await b.request("account", "DELETE", a.state)).status, 403);
  assert.equal(
    (await b.request("family", "POST", { id: b.state.id })).status,
    403,
  );
  assert.equal((await (await b.request("state")).json()).data.profile.name, "");
  assert.equal(
    (await (await a.request("state")).json()).data.profile.name,
    "test",
  );
  assert.equal(
    (await b.request("state", "PUT", { ...b.state, data: {} })).status,
    400,
  );
  console.log(
    "API authorization, session separation, validation and revision checks passed",
  );
} finally {
  for (const { state, request } of [a, b])
    assert.equal(
      (await request("account", "DELETE", { id: state.id })).status,
      204,
    );
}
