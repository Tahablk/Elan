import { launch } from "./browser.mjs";
import { initial, schema, tr } from "../src/data.ts";
import { eligible } from "../src/library.ts";
import { testGroups } from "../src/assessment.ts";
import { muscles } from "../src/more.ts";
import { once } from "node:events";
import express from "express";
import assert from "node:assert/strict";
const app = express();
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const data = initial(new Date().getDay());
data.profile.volume = 0;
const state = {
  data,
  revision: 0,
  id: "assessment",
  signed: true,
  google: true,
};
app.use(express.json());
app.get("/api/state", (_, res) => res.json(state));
app.put("/api/state", (req, res) => {
  if (req.body.revision !== state.revision) return res.sendStatus(409);
  state.data = schema.parse(req.body.data);
  res.json({ revision: ++state.revision });
});
app.use(express.static("dist"));
const browser = await launch();
try {
  const page = await browser.newPage({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).last().tap();
  const dialog = (name) =>
    page.getByRole("dialog", { name, exact: true }).waitFor();
  const groups = testGroups(eligible(data.profile));
  const step = (i) => dialog(tr("fr", muscles[groups[i].region]));
  const reps = page.getByRole("slider", { name: "Répétitions effectuées" });
  const weight = page.getByRole("slider", { name: "Charge par main (kg)" });
  const save = async (count, effort) => {
    await reps.fill(String(count));
    await click(effort);
    await click("Enregistrer et continuer");
  };
  await page.goto(url);
  await page.locator(".muscleIndex summary").tap();
  assert.equal(await page.locator(".muscleIndex button").count(), 16);
  await page.locator('[data-region="biceps"]').tap();
  await dialog("Biceps");
  await page.getByLabel("Mouvement", { exact: true }).selectOption("hammer");
  await click("Saisie manuelle");
  await page
    .getByRole("spinbutton", { name: "Charge par main (kg)" })
    .fill("2.5");
  await page
    .getByRole("spinbutton", { name: "Répétitions effectuées (1–15)" })
    .fill("7");
  await click("Adapté");
  await click("Enregistrer le test");
  await page.locator(".benchmark").waitFor();
  assert.equal(state.data.checks.length, 1);
  assert.equal(state.data.checks[0].region, "biceps");
  assert.equal(state.data.checks[0].exercise, "hammer");
  assert.equal(state.data.checks[0].load, 2.5);
  assert.equal(state.data.checks[0].reps, 7);
  assert.equal(state.data.profile.routine, undefined);
  assert.equal(state.data.workouts.length, 0);
  await page.reload();
  await page.locator(".muscleDashboard").waitFor();
  await page.getByLabel("Muscle", { exact: true }).selectOption("biceps");
  assert.match(await page.locator(".benchmark").innerText(), /7 × 2,5 kg/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "/tmp/elan-dashboard-result.png" });
  await click("Refaire le test");
  assert.equal(
    await page.getByLabel("Mouvement", { exact: true }).inputValue(),
    "hammer",
  );
  await click("Annuler");
  await page
    .locator('[data-muscle="biceps"][data-level="1"]')
    .first()
    .waitFor();
  await page.locator('[data-muscle="chest"][data-level="0"]').first().waitFor();
  state.data.profile.experience = true;
  await page.reload();
  await click("En salle");
  await page
    .locator('.venueChoice [aria-pressed="true"]')
    .filter({ hasText: "En salle" })
    .waitFor();
  await page.reload();
  await page
    .locator('.venueChoice [aria-pressed="true"]')
    .filter({ hasText: "En salle" })
    .waitFor();
  await page.getByLabel("Muscle", { exact: true }).selectOption("chest");
  await click("Tester");
  await dialog("Pectoraux");
  const choice = page.getByLabel("Mouvement", { exact: true });
  await choice.selectOption("dbbench");
  await weight.waitFor();
  await choice.selectOption("cablepress");
  await page.getByRole("slider", { name: "Charge totale (kg)" }).waitFor();
  await choice.selectOption("barbench");
  await page.getByRole("button", { name: "Compter avec la caméra" }).waitFor();
  await click("Saisie manuelle");
  await page.getByRole("spinbutton", { name: "Charge totale (kg)" }).fill("30");
  await page
    .getByRole("spinbutton", { name: "Répétitions effectuées (1–15)" })
    .fill("6");
  await click("Adapté");
  await click("Enregistrer le test");
  await page.locator('[data-muscle="chest"][data-level="1"]').first().waitFor();
  assert.equal(state.data.checks.at(-1).load, 30);
  assert.equal(state.data.checks.at(-1).exercise, "barbench");
  await click("À la maison");
  await page
    .locator('.venueChoice [aria-pressed="true"]')
    .filter({ hasText: "À la maison" })
    .waitFor();
  assert.equal(state.data.profile.gear.includes("bench"), false);
  assert.equal(state.data.checks.length, 2);
  // Start the full assessment on a clean profile.
  state.data = initial(new Date().getDay());
  await page.reload();
  await click("Tester tout le corps");
  await dialog("Bilan musculaire");
  assert.equal(await page.locator(".testList button").count(), 16);
  await click("Commencer le bilan");
  await step(0);
  assert.deepEqual(
    await page.locator("dialog .bells button").allTextContents(),
    [2, 5, 7, 10, 15, 20, 22, 25, 30, 35, 40, 45, 50].map((n) => n + " kg"),
  );
  await click("50 kg");
  assert.equal(await weight.inputValue(), "50");
  await weight.fill("2.7");
  await save(8, "Facile");
  await step(1);
  await click("Fermer");
  await page.reload();
  await page.locator(".assessmentLink").first().tap();
  await click("Continuer le bilan");
  await step(1);
  await click("Passer cet exercice");
  await step(2);
  await save(6, "Difficile");
  await step(3);
  await click("Retour au bilan");
  await click("Créer mon programme");
  await dialog("Votre semaine");
  assert.equal(await page.locator(".testDay").count(), 7);
  assert.equal(state.data.profile.routine, undefined);
  await click("Revoir les résultats");
  await click("Continuer le bilan");
  for (let i = 3; i < groups.length; i++) {
    await step(i);
    assert.ok(
      await page
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      groups[i].region,
    );
    await save(7, "Adapté");
  }
  await dialog("Votre semaine");
  assert.equal(await page.locator(".testDay").count(), 7);
  await page.screenshot({ path: "/tmp/elan-plan.png" });
  await click("Activer mon programme");
  await page.locator("dialog").first().waitFor({ state: "hidden" });
  await page.reload();
  await page.locator(".assessmentLink").first().waitFor();
  assert.equal(state.data.profile.routine, "assessed");
  assert.equal(state.data.profile.testedExercises.length, 15);
  assert.equal(state.data.profile.testedExercises.includes("squat"), false);
  assert.equal(state.data.checks[0].load, 2.7);
  assert.equal(state.data.checks[1].effort, "hard");
  assert.equal(state.data.assessmentDraft, null);
  assert.equal(state.data.workouts.length, 0);
  assert.deepEqual(errors, []);
  console.log(
    "Mobile assessment, custom weights, skips, resume and weekly activation passed.",
  );
} finally {
  await browser.close();
  server.close();
}
