import { catalog } from "../src/library.ts";
import { launch } from "./browser.mjs";
import { createApi } from "../server/app.ts";
import { connect } from "../server/database.ts";
import { once } from "node:events";
import express from "express";
import assert from "node:assert/strict";
const db = await connect(undefined, "memory://");
const app = express();
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port;
app.use(createApi(db, url, true), express.static("dist"));
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const viewer = await db.open(new Date().getDay(), "viewer"),
    parent = await db.open(new Date().getDay(), "parent");
  async function open(session) {
    await page
      .context()
      .addCookies([{ name: "session", url, value: session, httpOnly: true }]);
    await page.goto(url);
    await click("Famille");
  }
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const name = () => page.getByLabel("Votre prénom");
  await open(viewer);
  await page.evaluate(
    async (ids) => {
      const context = new OfflineAudioContext(1, 1, 24000);
      for (const id of ids)
        for (const lang of ["fr", "en", "ar"]) {
          const path = "/voice/" + lang + "/" + id + ".mp3";
          const r = await fetch(path);
          const audio = await context.decodeAudioData(await r.arrayBuffer());
          if (
            audio.duration < 2 ||
            !audio.getChannelData(0).some((sample) => Math.abs(sample) > 0.1)
          )
            throw Error("Silent or short recording " + path);
        }
    },
    catalog.map((ex) => ex.id),
  );
  console.log("All 207 recordings decoded and have audible signal.");
  await click("Suivre un proche");
  await name().fill("Ali");
  await click("Créer un code");
  const code = await page.locator(".familyCode").innerText();
  assert.match(code, /^[A-F0-9]{4} [A-F0-9]{4} [A-F0-9]{4}$/);
  await page.screenshot({ path: "/tmp/elan-code.png" });
  await open(parent);
  await click("Partager mes séances");
  await name().fill("Nadia");
  await page.getByLabel("Code reçu de votre proche").fill(code);
  await click("Vérifier le code");
  await click("Partager avec Ali");
  await button("Arrêter le partage").waitFor();
  await click("Aujourd’hui");
  await click("Commencer");
  await click("Démarrer sans caméra");
  await click("10 répétitions faites");
  await click("Arrêter");
  await click("Enregistrer la séance");
  await page.locator("dialog").waitFor({ state: "hidden" });
  await open(viewer);
  await page
    .getByText("Séance enregistrée aujourd’hui", { exact: true })
    .waitFor();
  await page.getByText("10 rép.", { exact: true }).waitFor();
  assert.equal(await page.locator(".family h2").innerText(), "Nadia");
  await page.screenshot({ path: "/tmp/elan-family.png" });
  await open(parent);
  await click("Arrêter le partage");
  await button("Arrêter le partage").waitFor({ state: "detached" });
  await open(viewer);
  await click("Actualiser");
  await page.waitForLoadState("networkidle");
  assert.equal(await page.locator(".family h2").count(), 0);
  console.log(
    "Family invitation, consent, workout save, viewer dashboard and revocation passed.",
  );
} finally {
  await browser.close();
  server.close();
  await db.close();
}
