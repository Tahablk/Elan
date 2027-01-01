import { launch } from "./browser.mjs";
import { initial } from "../src/data.ts";
import { catalog } from "../src/library.ts";
import { demoSteps, sample, demoAsset } from "../src/demoSteps.ts";
import express from "express";
import { once } from "node:events";
import assert from "node:assert/strict";
import sharp from "sharp";
const data = initial(new Date().getDay());
data.profile.experience = true;
data.profile.gear.push("bar", "band");
const variants = new Set();
for (const e of catalog) {
  assert.equal(demoSteps(e.id).length, 3);
  assert.deepEqual(
    [0, 2000, e.id === "hang" ? 7900 : 6200].map((t) => sample(e.id, t).step),
    [0, 1, 2],
  );
  for (const seated of [true, false])
    for (const load of e.optionalWeights ? [true, false] : [false]) {
      const name = demoAsset(e.id, seated, load);
      variants.add(name);
    }
}
for (const v of variants) {
  const sheet = sharp("dist/demo/" + v + ".webp");
  const { width, height } = await sheet.metadata();
  assert.deepEqual([width, height], [2880, 3840], v);
  const a = await sheet
    .clone()
    .extract({ top: 0, left: 0, width: 480, height: 480 })
    .resize(72)
    .raw()
    .toBuffer();
  const b = await sheet
    .clone()
    .extract({ top: 960, left: 0, width: 480, height: 480 })
    .resize(72)
    .raw()
    .toBuffer();
  assert.ok(
    a.some((x, i) => Math.abs(x - b[i]) > 50),
    v + " visible motion",
  );
  assert.equal(
    (await sharp("dist/demo/" + v + "-still.webp").metadata()).width,
    320,
  );
}
const app = express();
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
app.get("/api/state", (_, res) =>
  res.json({ data, signed: true, google: true, revision: 0, id: "demo" }),
);
app.use(express.static("dist"));
const browser = await launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.setDefaultTimeout(7500);
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).last();
  const click = (name) => button(name).tap();
  async function library() {
    await page.goto(url);
    await click("Entraînement");
    await click("Exercices");
  }
  const pick = async () =>
    page
      .locator(".library section")
      .filter({ hasText: "Curl biceps" })
      .getByRole("button", { name: "Expliquer puis suivre" })
      .tap();
  const shot = (name) =>
    page.screenshot({ path: "/tmp/elan-motion-" + name + ".png" });
  const pixels = () =>
    page
      .locator("dialog[open] canvas")
      .last()
      .evaluate((c) => c.toDataURL("image/webp").slice(-5000));
  await library();
  await shot("library");
  await click("Voir le mouvement · Pompes au sol");
  await page.locator(".cinema canvas").waitFor();
  await page.locator(".motionCue span").getByText("2 / 3").waitFor();
  await shot("push");
  await click("Fermer");
  await pick();
  await page.waitForSelector('[data-demo="curl"] canvas');
  await page.waitForFunction(() => !document.querySelector(".motionPoster"));
  await shot("curl");
  const first = await pixels();
  await page.waitForTimeout(2950);
  await click("Pause");
  const mid = await pixels();
  assert.notEqual(first, mid);
  await page.waitForTimeout(300);
  assert.equal(await pixels(), mid);
  await click("Ralenti");
  assert.equal(await button("Ralenti").getAttribute("aria-pressed"), "true");
  await click("Rejouer");
  assert.equal(await pixels(), first);
  await click("Avec haltères");
  await page.locator('[data-demo="curl-load"] canvas').waitFor();
  await click("Agrandir le mouvement");
  await page.waitForTimeout(3900);
  await shot("loaded");
  await page.setViewportSize({ width: 844, height: 390 });
  await shot("wide");
  await click("Fermer");
  await click("Fermer");
  await page.setViewportSize({ width: 320, height: 568 });
  data.profile.limits = ["seated"];
  await page.emulateMedia({ reducedMotion: "reduce" });
  await library();
  await pick();
  await page.locator('[data-demo="curl-seat"] canvas').waitFor();
  await button("Lire").waitFor();
  await shot("small");
  const controls = await page.locator(".motionTools").boundingBox(),
    starts = await page.locator(".startChoices").boundingBox();
  assert.ok(
    controls.y + controls.height <= starts.y,
    "The start buttons leave playback controls visible",
  );
  await click("Avec haltères");
  await page.locator('[data-demo="curl-seat-load"] canvas').waitFor();
  await click("Agrandir le mouvement");
  await click("Lire");
  await page.waitForTimeout(3500);
  await shot("seated");
  assert.deepEqual(errors, []);
  console.log(
    variants.size +
      " demo assets, animated pixels, pause, slow motion, replay, enlarge, reduced motion and seated weights passed.",
  );
} finally {
  await browser.close();
  server.close();
}
