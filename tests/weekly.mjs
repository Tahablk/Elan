import { launch } from "./browser.mjs";
import { createApi } from "../server/app.ts";
import { connect } from "../server/database.ts";
import { once } from "node:events";
import express from "express";
import assert from "node:assert/strict";
const db = await connect(undefined, "memory://");
const app = express(),
  server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const admin = "coach@example.org";
process.env.APPROVAL_EMAIL = admin;
app.use(createApi(db, url, true), express.static("dist"));
const browser = await launch();
const page = await browser.newPage({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.setDefaultTimeout(7500);
const btn = (name) => page.getByRole("button", { name, exact: true });
const tap = (name) => btn(name).last().tap();
async function account(name, email) {
  const req = await db.requestLogin(name, email, admin);
  await db.reviewLogin(req.review, admin, true);
  const { token } = await db.checkLogin(req.browser, admin, 1);
  const id = await db.owner(token);
  const { data } = await db.read(id);
  data.profile.name = name;
  data.profile.volume = 0;
  await db.save(id, 0, data);
  return { token, id };
}
async function visit(person) {
  await page
    .context()
    .addCookies([
      { name: "session", url, value: person.token, httpOnly: true },
    ]);
  await page.goto(url);
  await page.locator(".todayLink").waitFor();
}
const shot = async (n) => {
  await page.screenshot({ path: "/tmp/elan-week-" + n + ".png" });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  );
};
try {
  const coach = await account("Taha", admin),
    nadia = await account("Nadia", "n@example.org"),
    friend = await account("Ali", "a@example.org");
  await visit(nadia);
  await shot("home");
  await page.locator(".todayLink").tap();
  await page.locator(".planTitle").tap();
  await shot("plan");
  await tap("Activer chaque semaine");
  await page.getByText("Activer chaque semaine").waitFor({ state: "hidden" });
  assert.equal((await db.read(nadia.id)).data.profile.routine, "fourThree");
  await tap("Exercices");
  await page.locator('input[type="search"]').fill("leg press");
  await page.getByRole("heading", { name: "Squat", exact: true }).waitFor();
  await page.locator('input[type="search"]').fill("walk");
  await page.locator(".library section button.soft").tap();
  await page
    .getByRole("slider", { name: "Minutes de marche effectuées" })
    .fill("23");
  await tap("Valider ma marche");
  await tap("Terminer la séance");
  await tap("Enregistrer la séance");
  await page.getByText("23 min", { exact: true }).first().waitFor();
  await tap("Partager cette séance");
  const preview = await page.locator("dialog").innerText();
  assert.match(preview, /Marche rapide/);
  assert.doesNotMatch(preview, /Nadia|Poids|effort/i);
  await tap("Fermer");
  await tap("Progrès");
  await tap("Pesée de la semaine");
  await page.getByRole("slider", { name: "Poids du jour" }).fill("65.4");
  await tap("Enregistrer");
  await page.getByText("Actualiser mon poids").waitFor();
  await shot("progress");
  await page
    .locator(".strength")
    .evaluate((e) => e.scrollIntoView({ block: "start" }));
  await shot("body");
  await tap("Pousser · Développé au sol");
  await tap("5 kg");
  await page.getByRole("slider", { name: "Répétitions effectuées" }).fill("7");
  await shot("check");
  await tap("Enregistrer le test");
  await page.locator("dialog").waitFor({ state: "hidden" });
  const saved = (await db.read(nadia.id)).data;
  assert.equal(saved.checks[0].reps, 7);
  assert.equal(saved.profile.weight, 65.4);
  assert.equal(saved.workouts[0].seconds, 1380);
  await tap("Famille");
  await tap("Partager avec mon coach");
  await tap("Autoriser le suivi");
  await tap("Ajouter un ami");
  await tap("Créer un code");
  const code = await page.locator(".familyCode").innerText();
  await visit(friend);
  await tap("Famille");
  await tap("Saisir un code");
  await page.getByLabel("Code reçu de votre proche").fill(code);
  await tap("Vérifier le code");
  await tap("Partager avec Nadia");
  await page.locator(".compare").waitFor();
  await shot("friend");
  await page.getByRole("button", { name: /Essayer les exercices/ }).tap();
  await page.getByText("Valider ma marche").waitFor();
  await tap("Fermer");
  await tap("Retirer cet ami");
  await page.locator(".compare").waitFor({ state: "hidden" });
  await visit(coach);
  await tap("Famille");
  await page.locator(".roster").waitFor();
  await shot("coach");
  assert.equal(await page.locator(".roster .row").count(), 2);
  assert.equal(await page.locator(".compare").count(), 1);
  assert.ok(!(await page.locator(".family").innerText()).includes("65,4"));
  assert.deepEqual(errors, []);
  console.log(
    "Nadia plan, walk, check, weigh-in, friend sharing, copying and coach dashboard passed.",
  );
} catch (e) {
  await shot("failure");
  throw e;
} finally {
  await browser.close();
  server.close();
  await db.close();
}
