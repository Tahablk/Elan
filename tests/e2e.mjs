import { launch } from "./browser.mjs";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [];
  page.on("worker", (worker) => console.log("Worker", worker.url()));
  page.on("console", (msg) => {
    if (msg.type() === "error") console.log(msg.text().slice(0, 100));
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => {
    errors.push(e);
    console.log(String(e));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  const click = (label) =>
    page.getByRole("button", { name: label, exact: true }).last().click();
  const visible = (label) =>
    page.getByText(label, { exact: true }).first().waitFor();
  const screenshot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "/tmp/elan-" + name + ".png" });
  };
  await page.goto(process.env.TEST_URL || "http://127.0.0.1:5173", {
    waitUntil: "networkidle",
  });
  await screenshot("home");
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot("phone");
  await click("Tester la caméra");
  await click("Activer la caméra");
  await page.getByRole("alert").waitFor();
  await click("Fermer");
  await click("Commencer");
  await click("Démarrer sans caméra");
  await click("Pause");
  await click("Reprendre");
  await click("10 répétitions faites");
  await click("Exercice suivant");
  await click("Démarrer avec caméra");
  await page
    .getByRole("status")
    .filter({ hasText: /Accès refusé|Aucune caméra|Caméra occupée/ })
    .waitFor();
  await click("Arrêter");
  await page.reload({ waitUntil: "networkidle" });
  await visible("Séance interrompue. Vérifiez les séries récupérées.");
  await click("Enregistrer la séance");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.reload({ waitUntil: "networkidle" });
  await visible("Séance enregistrée");
  await click("Mon profil");
  await page.getByLabel("Prénom").fill("Nadia");
  await click("Femme");
  await page.getByLabel("Je pratique régulièrement").check();
  for (let i = 0; i < 3; i++) await click("Continuer");
  await click("Enregistrer");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.reload({ waitUntil: "networkidle" });
  await page.locator('.photo[data-gender="woman"]').waitFor();
  assert.match(
    await page
      .locator(".photo")
      .evaluate((el) => getComputedStyle(el).backgroundImage),
    /coach-woman.webp/,
  );
  await screenshot("woman");
  await click("Entraînement");
  await screenshot("training");
  await click("Exercices");
  await screenshot("library");
  async function supplyFrames(exercise) {
    const frames = [0, 1].map(
      (n) =>
        "data:image/jpeg;base64," +
        readFileSync("tests/fixtures/elan-" + exercise + n + ".jpg").toString(
          "base64",
        ),
    );
    await page.evaluate(async (frames) => {
      const imgs = await Promise.all(
        frames.map(async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return img;
        }),
      );
      const canvas = document.createElement("canvas"),
        ctx = canvas.getContext("2d");
      canvas.width = imgs[0].width;
      canvas.height = imgs[0].height;
      window.testPose = 0;
      window.testTimer = setInterval(
        () => ctx.drawImage(imgs[window.testPose], 0, 0),
        40,
      );
      navigator.mediaDevices.getUserMedia = async () =>
        (window.testStream = canvas.captureStream(24));
    }, frames);
  }
  await supplyFrames("Side_Lateral_Raise");
  await page
    .locator(".library section")
    .filter({ hasText: "Élévation latérale" })
    .getByRole("button", { name: "Expliquer puis suivre" })
    .click();
  await click("Démarrer avec caméra");
  await page
    .locator('.expanded[data-state="ready"] .poseGuide[data-pose="raise"]')
    .waitFor({ timeout: 20000 });
  await click("Réduire la caméra");
  await page
    .locator("dialog .cue")
    .filter({ hasText: "À votre rythme." })
    .first()
    .waitFor({ timeout: 20000 });
  await screenshot("video");
  const small = await page.locator(".video").boundingBox();
  await click("Plein écran");
  await page.locator(".expanded").waitFor();
  const large = await page.locator(".video").boundingBox();
  assert.ok(large.width >= small.width && large.height >= small.height);
  async function checkFullscreen() {
    await page.waitForFunction(() => {
      const feed = document.querySelector(".expanded video");
      const box = feed?.getBoundingClientRect();
      return (
        box?.x === 0 &&
        box.y === 0 &&
        box.width === innerWidth &&
        box.height === innerHeight &&
        getComputedStyle(feed).objectFit === "contain"
      );
    });
    const result = await page.evaluate(() => {
      const video = document.querySelector(".expanded video");
      const svg = document.querySelector(".expanded .liveSkeleton");
      const g = svg.querySelector("g");
      const test = new DOMPoint(40, 42).matrixTransform(g.getScreenCTM());
      const style = getComputedStyle(video);
      const top = parseFloat(style.paddingTop);
      const h = innerHeight - top - parseFloat(style.paddingBottom);
      const scale = Math.min(
        innerWidth / video.videoWidth,
        h / video.videoHeight,
      );
      const x = innerWidth / 2 + 0.1 * video.videoWidth * scale;
      const y = top + h / 2 - 0.08 * video.videoHeight * scale;
      return Math.hypot(test.x - x, test.y - y);
    });
    assert.ok(
      result < 1,
      "Skeleton aligned with the mirrored, uncropped video",
    );
  }
  await checkFullscreen();
  await screenshot("expanded");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('.cameraStage[data-state="setup"]').waitFor();
  await page.locator('.cameraStage[data-state="ready"]').waitFor();
  await screenshot("landscape");
  await checkFullscreen();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.cameraStage[data-state="setup"]').waitFor();
  await page.locator('.cameraStage[data-state="ready"]').waitFor();
  await click("Réduire la caméra");
  await page.evaluate(() => (window.testPose = 1));
  await page
    .locator("dialog .cue")
    .filter({ hasText: "Revenez doucement." })
    .first()
    .waitFor();
  await page.locator('.cameraStage[data-state="moving"]').waitFor();
  await page.evaluate(() => (window.testPose = 0));
  await page.locator('.cameraStage[data-state="ready"]').waitFor();
  try {
    await visible("1 / 5");
  } catch (e) {
    console.log(
      "Counter diagnostic",
      await page.locator(".counter").innerText(),
      await page.locator(".cue").innerText(),
    );
    throw e;
  }
  await click("Douleur ou vertige");
  await page.getByRole("alert").waitFor();
  assert.equal(await page.locator("video").count(), 0);
  await page.evaluate(() => clearInterval(window.testTimer));
  await click("Quitter sans enregistrer");
  await click("Oui, quitter");
  await click("Aujourd’hui");
  await supplyFrames("curl");
  const outbound = [];
  const capture = (request) => {
    if (request.method() !== "GET") outbound.push(request.url());
  };
  page.on("request", capture);
  await click("Tester la caméra");
  await click("Activer la caméra");
  await page
    .locator('.expanded[data-state="ready"] .poseGuide[data-pose="curl"]')
    .waitFor({ timeout: 20000 });
  await page.evaluate(() => (window.testPose = 1));
  await page
    .locator('.expanded[data-state="moving"] .cameraCue')
    .getByText("Redescendez lentement.")
    .waitFor();
  await screenshot("curl-moving");
  await page.evaluate(() => (window.testPose = 0));
  await page
    .locator('.expanded[data-state="ready"] .cameraControls')
    .getByText("1 rép.")
    .waitFor();
  await click("Réduire la caméra");
  await visible("1 rép.");
  await screenshot("check");
  await click("Plein écran");
  await page.locator(".cameraControls").getByText("1 rép.").waitFor();
  await click("Remise à zéro");
  await page.locator(".cameraCount").getByText("0 rép.").waitFor();
  await click("Arrêter");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () => window.testStream.getTracks()[0].readyState === "ended",
  );
  await page.evaluate(() => clearInterval(window.testTimer));
  page.off("request", capture);
  assert.deepEqual(outbound, []);
  await click("Langue");
  await click("العربية");
  await page.waitForSelector("html[dir=rtl]");
  await screenshot("arabic");
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await click("اللغة");
  await click("English");
  await page.waitForSelector("html[lang=en]");
  await click("Progress");
  await screenshot("progress");
  assert.equal(errors.length, 0);
  console.log(
    "Manual workflows, camera fallback, refresh, profile and RTL passed",
  );
  await page.evaluate(async () => {
    let { id } = await (await fetch("/api/state")).json();
    await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
  });
} finally {
  await browser.close();
}
