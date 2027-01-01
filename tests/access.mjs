import { launch } from "./browser.mjs";
import { createApi } from "../server/app.ts";
import { connect } from "../server/database.ts";
import { once } from "node:events";
import { OAuth2Client } from "google-auth-library";
import express from "express";
import assert from "node:assert/strict";
const db = await connect(undefined, "memory://");
const app = express();
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const inbox = [];
let deliver = true;
let googleUser = "parent";
const http = global.fetch;
global.fetch = async (u, opts) => {
  if (u !== "https://api.resend.com/emails") return http(u, opts);
  if (!deliver) return new Response("", { status: 403 });
  inbox.push(JSON.parse(opts.body));
  return new Response("{}");
};
Object.assign(process.env, {
  GOOGLE_CLIENT_ID: "test",
  GOOGLE_CLIENT_SECRET: "test",
  GOOGLE_ALLOWED_EMAILS: "",
  APPROVAL_EMAIL: "owner@example.org",
  RESEND_API_KEY: "test",
});
OAuth2Client.prototype.getToken = async () => ({
  tokens: { id_token: "test" },
});
OAuth2Client.prototype.verifyIdToken = async () => ({
  getPayload: () => ({
    sub: googleUser,
    email: googleUser + "@example.org",
    email_verified: true,
  }),
});
app.use(createApi(db, url, true), express.static("dist"));
const browser = await launch(),
  reviewer = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const owner = await reviewer.newPage({
    viewport: { width: 320, height: 568 },
  });
  for (const p of [page, owner]) p.setDefaultTimeout(9000);
  const post = (path, data) =>
    page.request.post(url + "/api/" + path, { data });
  const state = () => page.request.get(url + "/api/state");
  assert.equal((await state()).status(), 401);
  assert.equal((await page.context().cookies()).length, 0);
  const guest = await db.open(1);
  await page.context().addCookies([{ name: "session", url, value: guest }]);
  assert.equal((await state()).status(), 401);
  const login = async () => {
    const r = await page.request.get(url + "/api/login", { maxRedirects: 0 });
    const nonce = new URL(r.headers().location).searchParams.get("state");
    await page.goto(url + "/api/callback?state=" + nonce + "&code=test");
  };
  await page.goto(url);
  await page.getByText("Continuer avec Google").waitFor();
  await page.screenshot({ path: "/tmp/elan-login.png" });
  await login();
  await page.locator(".familyCode").waitFor();
  await page.screenshot({ path: "/tmp/elan-pending.png" });
  assert.equal((await state()).status(), 401);
  assert.equal((await post("family", { action: "list" })).status(), 401);
  assert.deepEqual(inbox[0].to, ["owner@example.org"]);
  const link = () => inbox.at(-1).text.match(/http[^\s]+/)[0];
  const token = link().split("=")[1];
  assert.equal(
    (await post("review", { review: "0".repeat(64), answer: true })).status(),
    410,
  );
  assert.equal(
    (
      await post("review", {
        review: (await page.context().cookies()).find(
          (c) => c.name === "pending",
        ).value,
        answer: true,
      })
    ).status(),
    410,
  );
  await owner.goto(link());
  await owner.getByText("parent@example.org").waitFor();
  await owner.getByText("Nouveau compte").waitFor();
  assert.equal(
    await owner.locator(".familyCode").innerText(),
    await page.locator(".familyCode").innerText(),
  );
  await owner.screenshot({ path: "/tmp/elan-review.png" });
  assert.equal((await state()).status(), 401);
  assert.equal(
    (
      await owner.request.post(url + "/api/access", { data: { day: 1 } })
    ).status(),
    200,
  );
  assert.equal((await owner.request.get(url + "/api/state")).status(), 401);
  await owner.getByText("Autoriser", { exact: true }).click();
  await owner.getByText(/Demande approuvée/).waitFor();
  assert.equal(
    (await post("review", { review: token, answer: false })).status(),
    410,
  );
  await page.locator("nav").waitFor();
  const id = (await (await state()).json()).id;
  assert.ok(id);
  assert.equal(await db.owner(guest), undefined);
  assert.equal((await post("logout", {})).status(), 204);
  await login();
  await page.locator("nav").waitFor();
  assert.equal((await (await state()).json()).id, id);
  assert.equal(inbox.length, 2);
  assert.match(inbox.at(-1).subject, /Connexion/);
  assert.doesNotMatch(inbox.at(-1).text, /#review=/);
  await post("logout", {});
  deliver = false;
  await login();
  await page.locator("nav").waitFor();
  assert.equal((await (await state()).json()).id, id);
  assert.equal(inbox.length, 2);
  deliver = true;
  await post("logout", {});
  googleUser = "newparent";
  await login();
  assert.equal((await state()).status(), 401);
  await owner.goto(link());
  await owner.getByText("Nouveau compte").waitFor();
  await owner.getByText("Autoriser", { exact: true }).click();
  await page.locator("nav").waitFor();
  assert.notEqual((await (await state()).json()).id, id);
  await post("logout", {});
  deliver = false;
  googleUser = "thirdparent";
  await login();
  await page.getByText(/Envoi impossible/).waitFor();
  assert.equal((await state()).status(), 401);
  assert.equal(inbox.length, 3);
  assert.equal((await state()).status(), 401);
  console.log(
    "First approval, returning login notices, mail failure fallback and new account approval passed with simulated Google and mail.",
  );
} finally {
  await reviewer.close();
  await browser.close();
  server.close();
  await db.close();
}
