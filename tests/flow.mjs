import { launch } from "./browser.mjs";
import { initial, key } from "../src/data.ts";
import { once } from "node:events";
import express from "express";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const app = express();
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
const data = initial(new Date().getDay());
const day = key(new Date());
data.profile.volume = 0;
data.profile.gender = "man";
data.plans[day] = ["curl", "warm"];
const state = { data, revision: 0, id: "flow", signed: true, google: true };
app.use(express.json());
app.get("/api/state", (_, res) => res.json(state));
app.put("/api/state", (req, res) => {
  if (req.body.revision !== state.revision) return res.sendStatus(409);
  state.data = req.body.data;
  res.json({ revision: ++state.revision });
});
app.get("/install", (_, res) => res.sendFile("index.html", { root: "dist" }));
app.use(express.static("dist"));
const browser = await launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).last().tap();
  const shot = (name) =>
    page.screenshot({ path: "/tmp/elan-flow-" + name + ".png" });
  const text = (name) =>
    page.getByText(name, { exact: true }).first().waitFor();
  async function checkDirection(row, slider) {
    const buttons = page.locator(row).locator("button");
    const minus = buttons.filter({ has: page.locator(".lucide-minus") });
    const plus = buttons.filter({ has: page.locator(".lucide-plus") });
    assert.ok((await minus.boundingBox()).x < (await plus.boundingBox()).x);
    const initial = await slider.inputValue();
    await slider.evaluate((input) => input.scrollIntoView({ block: "center" }));
    const { width, height } = await slider.boundingBox();
    const tap = async (position) => {
      await slider.tap({ position: { x: width * position, y: height / 2 } });
      return Number(await slider.inputValue());
    };
    const left = await tap(0.25);
    const right = await tap(0.75);
    assert.ok(right > left);
    assert.ok((await tap(0.25)) < right);
    await slider.fill(initial);
  }
  await page.addInitScript(() => {
    const interval = window.setInterval.bind(window);
    window.setInterval = (callback, delay, ...args) =>
      interval(
        callback,
        delay === 1000 && document.querySelector(".betweenSets") ? 15 : delay,
        ...args,
      );
  });
  await page.goto(url);
  await text("Commencer");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await shot("home");
  const install = "Installer Élan";
  assert.equal(await page.locator(".installer, .installApp").count(), 0);
  await page.goto(url + "/install");
  await text("Chrome · Android");
  await click("Copier le lien");
  await text("Lien copié");
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = async () => {
      window.invoked = true;
    };
    window.dispatchEvent(e);
  });
  await text(install);
  await click(install);
  assert.ok(await page.evaluate(() => window.invoked));
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await page.getByText(install).waitFor({ state: "hidden" });
  await page.getByRole("link", { name: "Ouvrir Élan" }).tap();
  await click("Commencer");
  await click("Avec haltères");
  const load = page.getByRole("slider", { name: "Charge par main (kg)" });
  await checkDirection(".rail", load);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await checkDirection(".rail", load);
  await page.evaluate(() => (document.documentElement.dir = "ltr"));
  await load.fill("3");
  await click("Démarrer sans caméra");
  await checkDirection(".counter", page.locator(".counter + input"));
  await click("+1");
  await click("+1");
  await click("Arrêter");
  await text("Terminer la séance ?");
  await click("Revenir à la séance");
  await text("2 / 8");
  await click("Valider la série");
  await checkDirection(".setDone", page.locator(".setDone input"));
  await click("+1");
  await text("Repos terminé");
  await shot("rest");
  await click("Démarrer la série suivante");
  await text("0 / 8");
  await click("8 répétitions faites");
  await click("Exercice suivant");
  await click("Démarrer sans caméra");
  await click("10 répétitions faites");
  await shot("completed");
  await click("Terminer la séance");
  await text("Terminer la séance ?");
  await shot("end");
  await page.getByLabel("Difficulté").selectOption("ok");
  await click("Quitter sans enregistrer");
  await click("Annuler");
  await click("Enregistrer la séance");
  await page.locator(".dailyLog").waitFor();
  await shot("log");
  assert.equal(state.data.workouts.length, 1);
  assert.deepEqual(state.data.workouts[0].sets, [
    { exercise: "curl", reps: 3, load: 3 },
    { exercise: "curl", reps: 8, load: 3 },
    { exercise: "warm", reps: 10 },
  ]);
  await page.reload();
  await click("Entraînement");
  await page.locator(".dailyLog").waitFor();
  assert.equal(await page.locator(".dailyLog li").count(), 3);
  await click("Semaine précédente");
  assert.equal(await page.locator(".dailyLog").count(), 0);
  await click("Semaine suivante");
  await text("3 rép. · 3 kg par main");
  await click("Exercices");
  await page
    .locator(".library section")
    .filter({ hasText: "Curl biceps" })
    .getByRole("button", { name: "Expliquer puis suivre" })
    .tap();
  const images = [0, 1].map(
    (n) =>
      "data:image/jpeg;base64," +
      readFileSync("tests/fixtures/elan-curl" + n + ".jpg").toString("base64"),
  );
  await page.evaluate(async (images) => {
    const imgs = await Promise.all(
      images.map(async (source) => {
        const img = new Image();
        img.src = source;
        await img.decode();
        return img;
      }),
    );
    const c = document.createElement("canvas");
    c.width = imgs[0].width;
    c.height = imgs[0].height;
    window.pose = 0;
    const ctx = c.getContext("2d");
    window.loop = setInterval(() => ctx.drawImage(imgs[window.pose], 0, 0), 45);
    navigator.mediaDevices.enumerateDevices = async () => [
      { kind: "videoinput", label: "Front" },
      { kind: "videoinput", label: "Back" },
    ];
    window.lenses = [];
    navigator.mediaDevices.getUserMedia = async ({ video }) => {
      window.lenses.push(video.facingMode.ideal);
      return c.captureStream(20);
    };
  }, images);
  await click("Démarrer avec caméra");
  await page.locator(".cameraStage:not(.expanded)").waitFor();
  await click("Plein écran");
  const pose = (state) =>
    page
      .locator('.expanded[data-state="' + state + '"]')
      .waitFor({ timeout: 20000 });
  await pose("ready");
  await click("Changer de caméra");
  await page.waitForFunction(() => window.lenses.length === 2);
  await pose("ready");
  await page.evaluate(() => (window.pose = 1));
  await pose("moving");
  await page.waitForTimeout(600);
  await page.evaluate(() => (window.pose = 0));
  await pose("ready");
  await text("1 / 8");
  await page.evaluate(
    () => (window.activeVideo = document.querySelector("video").srcObject),
  );
  await click("Réduire la caméra");
  await page.locator(".cameraStage:not(.expanded)").waitFor();
  await text("1 / 8");
  await click("Plein écran");
  await pose("ready");
  await text("1 / 8");
  assert.ok(
    await page.evaluate(
      () =>
        document.querySelector("video").srcObject === window.activeVideo &&
        window.activeVideo.active,
    ),
  );
  await shot("camera");
  await click("Fin de série");
  await text("Démarrer la série suivante");
  await click("Démarrer la série suivante");
  await pose("ready");
  await text("0 / 8");
  assert.deepEqual(await page.evaluate(() => window.lenses), [
    "user",
    "environment",
    "environment",
  ]);
  for (let n = 1; n <= 8; n++) {
    await page.evaluate(() => (window.pose = 1));
    await pose("moving");
    await page.waitForTimeout(550);
    await page.evaluate(() => (window.pose = 0));
    if (n < 8) {
      await pose("ready");
      await text(n + " / 8");
    }
  }
  await text("Terminer la séance");
  assert.equal(await page.locator("video").count(), 0);
  await click("Terminer la séance");
  await click("Enregistrer la séance");
  await page.locator(".dailyLog").waitFor();
  assert.equal(state.data.workouts.length, 2);
  assert.deepEqual(state.data.workouts[1].sets, [
    { exercise: "curl", reps: 1 },
    { exercise: "curl", reps: 8 },
  ]);
  assert.equal(await page.locator(".dailyLog li").count(), 5);
  await shot("two-workouts");
  await click("Aujourd’hui");
  await page.locator(".assessmentLink").first().tap();
  await page
    .locator(".testList button")
    .filter({ hasText: "Biceps" })
    .first()
    .tap();
  await click("Compter avec la caméra");
  await click("Plein écran");
  await pose("ready");
  await page.evaluate(() => (window.pose = 1));
  await pose("moving");
  await page.waitForTimeout(600);
  await page.evaluate(() => (window.pose = 0));
  await pose("ready");
  await text("1 / 15");
  await click("Fin de série");
  assert.equal(
    await page
      .getByRole("slider", { name: "Répétitions effectuées" })
      .inputValue(),
    "1",
  );
  assert.equal(await page.locator("video").count(), 0);
  await click("Adapté");
  await click("Enregistrer et continuer");
  await page.getByRole("dialog", { name: "Pectoraux" }).waitFor();
  assert.equal(state.data.assessmentDraft.biceps.reps, 1);
  await click("Fermer");
  await page.getByLabel("Muscle", { exact: true }).selectOption("biceps");
  await click("Refaire le test");
  await click("Compter avec la caméra");
  await click("Plein écran");
  await pose("ready");
  await page.evaluate(() => (window.pose = 1));
  await pose("moving");
  await page.waitForTimeout(600);
  await page.evaluate(() => (window.pose = 0));
  await pose("ready");
  await text("1 / 15");
  await click("Fin de série");
  await click("Facile");
  await click("Enregistrer le test");
  await page.locator(".benchmark").waitFor();
  assert.equal(state.data.checks.at(-1).effort, "easy");
  assert.equal(state.data.checks.at(-1).reps, 1);
  assert.equal(state.data.workouts.length, 2);
  await page.evaluate(() => clearInterval(window.loop));
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "userAgent", { value: "iPhone Safari" }),
  );
  await page.goto(url + "/install");
  await page
    .locator(".installHelp")
    .getByText(/Safari · iPhone/)
    .waitFor();
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.reload();
  await text("Séance enregistrée");
  assert.equal(await page.getByText(install).count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Set corrections, countdown, explicit next set, next exercise, end confirmation, calendar, camera and home screen shortcut passed.",
  );
} finally {
  await browser.close();
  server.close();
}
