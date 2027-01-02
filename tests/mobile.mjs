import { launch } from "./browser.mjs";
import { initial } from "../src/data.ts";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
const app = express(),
  listener = app.listen(0, "127.0.0.1");
await once(listener, "listening");
const url = "http://127.0.0.1:" + listener.address().port;
const data = initial(new Date().getDay());
app.get("/api/state", (_, res) =>
  res.json({
    data,
    revision: 0,
    id: "mobile",
    signed: false,
    google: true,
    ai: false,
    speech: false,
  }),
);
app.use(express.static("dist"));
const browser = await launch();
try {
  const page = await browser.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 320, height: 568 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.setDefaultTimeout(6000);
  const button = (label) =>
    page.getByRole("button", { name: label, exact: true });
  const check = async (label) => {
    await page.evaluate(() => document.fonts.ready);
    const fit = await page.evaluate(() => {
      const d = document.querySelector("dialog[open]");
      return [
        document.documentElement.scrollWidth - window.innerWidth,
        d ? d.scrollWidth - d.clientWidth : 0,
      ];
    });
    assert.deepEqual(fit, [0, 0], label);
  };
  for (const [lang, width, height, large] of [
    ["fr", 320, 568, true],
    ["ar", 360, 740, true],
    ["en", 430, 932, false],
    ["fr", 390, 844, false],
  ]) {
    data.profile.lang = lang;
    data.profile.large = large;
    await page.setViewportSize({ width, height });
    await page.goto(url);
    const nav = page.locator("nav button");
    await nav.first().waitFor();
    await check(lang + " home");
    await page.screenshot({ path: "/tmp/elan-mobile-" + width + ".png" });
    await page.locator(".avatar").click();
    await check(lang + " settings");
    await page.locator(".dialogHead button").click();
    for (let i = 1; i < 4; i++) {
      await nav.nth(i).click();
      await check(lang + " tab " + i);
      if (i === 1) {
        await page.locator(".scheduleTabs button").last().click();
        await check(lang + " library");
        await page
          .locator(".library section")
          .filter({
            has: page.locator("button:enabled.primary,button.soft:enabled"),
          })
          .first()
          .locator("button.soft")
          .click();
        await check(lang + " intro");
        await page.screenshot({ path: "/tmp/elan-start-" + width + ".png" });
        await page.locator(".dialogHead button").click();
      }
    }
  }
  await page.locator("nav button").first().click();
  const image = readFileSync("tests/fixtures/elan-curl0.jpg").toString(
    "base64",
  );
  await page.evaluate(async (src) => {
    const img = new Image();
    img.src = "data:image/jpeg;base64," + src;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 360;
    c.height = 640;
    const ctx = c.getContext("2d");
    window.showFrame = false;
    window.interval = setInterval(() => {
      if (window.showFrame)
        ctx.drawImage(img, 265, 0, 319, 567, 0, 0, 360, 640);
      else ctx.fillRect(0, 0, 360, 640);
    }, 50);
    navigator.mediaDevices.enumerateDevices = async () => [
      { kind: "videoinput", label: "Front Camera", deviceId: "selfie" },
      { kind: "videoinput", label: "Back Main Camera", deviceId: "main" },
      { kind: "videoinput", label: "Back Ultra Wide Camera", deviceId: "wide" },
    ];
    navigator.mediaDevices.getUserMedia = async ({ video }) => {
      window.requested = video;
      const stream = c.captureStream(20);
      const track = stream.getVideoTracks()[0];
      track.getCapabilities = () => ({ zoom: { min: 0.5, max: 5 } });
      const settings = track.getSettings.bind(track);
      let zoom = 2;
      track.getSettings = () => ({ ...settings(), zoom });
      track.applyConstraints = async (c) => {
        // Simulate a device that ignores "ideal" and needs an exact retry.
        if (c.zoom?.exact) zoom = c.zoom.exact;
        window.effectiveZoom = zoom;
        window.constraints = c;
      };
      return stream;
    };
  }, image);
  await button("Tester la caméra").click();
  await button("Activer la caméra").click();
  await button("Plein écran").tap();
  const state = (s) =>
    page.locator('.cameraStage.expanded[data-state="' + s + '"]');
  await state("setup").locator(".poseGuide.centered").waitFor();
  await page.waitForFunction(
    () => document.querySelector("video")?.videoHeight === 640,
  );
  await page.screenshot({ path: "/tmp/elan-portrait-setup.png" });
  await page.evaluate(() => (window.showFrame = true));
  await state("ready").locator(".liveSkeleton").waitFor({ timeout: 20000 });
  await page.screenshot({ path: "/tmp/elan-portrait-ready.png" });
  const checkFrame = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const feed = document.querySelector(".expanded video");
      const b = feed?.getBoundingClientRect();
      return (
        b &&
        b.width === innerWidth &&
        b.height === innerHeight &&
        b.x === 0 &&
        b.y === 0 &&
        getComputedStyle(feed).objectFit === "contain"
      );
    });
    const accessible = await page
      .locator(".expanded button")
      .evaluateAll((buttons) =>
        buttons.every((b) => {
          const r = b.getBoundingClientRect();
          const hit = document.elementFromPoint(
            r.x + r.width / 2,
            r.y + r.height / 2,
          );
          return (
            b.textContent.trim() &&
            b.contains(hit) &&
            r.width >= 44 &&
            r.height >= 44 &&
            r.top >= 0 &&
            r.bottom <= innerHeight &&
            r.left >= 0 &&
            r.right <= innerWidth
          );
        }),
      );
    assert.ok(
      accessible,
      "Readable, reachable camera controls at " + width + " × " + height,
    );
    assert.ok(
      await page.locator(".lensPicker").evaluate((el) => {
        const r = el.getBoundingClientRect();
        return (
          document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) ===
          el
        );
      }),
      "Lens selector is reachable",
    );
  };
  await checkFrame(390, 844);
  await checkFrame(320, 568);
  await page.screenshot({ path: "/tmp/elan-tight.png" });
  await checkFrame(568, 320);
  await page.screenshot({ path: "/tmp/elan-tightland.png" });
  await checkFrame(390, 844);
  await button("Changer de caméra").tap();
  await page.locator("video.rear").waitFor();
  assert.deepEqual(
    await page.evaluate(() => [
      window.requested.deviceId.exact,
      window.effectiveZoom,
      window.constraints.resizeMode.ideal,
    ]),
    ["wide", 0.5, "none"],
  );
  await state("ready").locator(".liveSkeleton").waitFor({ timeout: 20000 });
  assert.equal(
    await page
      .locator(".liveSkeleton")
      .evaluate((el) => getComputedStyle(el).transform),
    "none",
  );
  await page.locator(".lensPicker").selectOption("main");
  await page.waitForFunction(
    () => window.requested?.deviceId?.exact === "main",
  );
  await state("ready").locator(".liveSkeleton").waitFor({ timeout: 20000 });
  await page.evaluate(() => (window.showFrame = false));
  await state("setup").waitFor();
  await button("Arrêter").tap();
  await page.waitForFunction(() => !document.fullscreenElement);
  await button("Entraînement").tap();
  await button("Exercices").tap();
  await page
    .locator(".library section")
    .filter({ hasText: "Curl biceps" })
    .getByRole("button", { name: "Expliquer puis suivre" })
    .tap();
  await page.evaluate(() => {
    window.showFrame = true;
    Object.defineProperty(document, "fullscreenEnabled", {
      value: false,
      configurable: true,
    });
  });
  await button("Démarrer avec caméra").tap();
  await page
    .locator('.cameraStage:not(.expanded)[data-state="ready"]')
    .waitFor({ timeout: 20000 });
  await check("inline camera");
  await page.screenshot({ path: "/tmp/elan-inline-camera.png" });
  await button("Plein écran").tap();
  await state("ready").locator(".liveSkeleton").waitFor({ timeout: 20000 });
  await checkFrame(390, 844);
  await button("Pause").tap();
  await button("Reprendre").tap();
  await state("ready").locator(".liveSkeleton").waitFor({ timeout: 20000 });
  await checkFrame(844, 390);
  await button("Arrêter").tap();
  await button("Quitter sans enregistrer").tap();
  await button("Oui, quitter").tap();
  await page.evaluate(() => clearInterval(window.interval));
  assert.deepEqual(errors, []);
  console.log(
    "Phone screens from 320 to 430 px, large type, RTL, portrait calibration and lost tracking passed.",
  );
} finally {
  await browser.close();
  listener.close();
}
