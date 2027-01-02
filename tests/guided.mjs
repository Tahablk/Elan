import { launch } from "./browser.mjs";
import assert from "node:assert/strict";
const base = process.env.TEST_URL || "http://127.0.0.1:5194";
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.addInitScript(() => {
  // Simulate a phone that has no speech engine and blocks autoplay.
  Object.defineProperty(window, "speechSynthesis", { value: undefined });
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this instanceof HTMLAudioElement && !window.allowAudio)
      return Promise.reject(
        new DOMException("Tap required", "NotAllowedError"),
      );
    return play.call(this);
  };
  document.addEventListener(
    "click",
    (event) => {
      window.allowAudio = event.target
        .closest("button")
        ?.textContent.includes("Écouter les explications");
    },
    true,
  );
});
const button = (name) => page.getByRole("button", { name, exact: true }).last();
try {
  await page.goto(base, { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    const s = await (await fetch("/api/state")).json();
    s.data.profile.experience = true;
    s.data.profile.gear = ["chair", "bar", "wall", "dumbbell"];
    await fetch("/api/state", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
  });
  await page.reload({ waitUntil: "networkidle" });
  await button("Entraînement").click();
  await button("Exercices").click();
  assert.equal(await page.locator(".library > section").count(), 69);
  for (const name of [
    "Pompes au sol",
    "Extension triceps en arrière",
    "Développé épaules",
    "Flexion du genou debout",
    "Charnière de hanches",
    "Tirage dos avec appui",
    "Pont fessier",
    "Curl biceps",
    "Élévation latérale",
    "Squat",
  ]) {
    const card = page
      .locator(".library section")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
    await card
      .getByRole("button", { name: "Expliquer puis suivre", exact: true })
      .click();
    await button("Écouter les explications").click();
    await page.waitForFunction(
      () => {
        const audio = document.querySelector("dialog audio");
        return (
          audio?.currentTime > 0 &&
          !audio.paused &&
          !audio.muted &&
          audio.volume > 0 &&
          audio.duration > 2
        );
      },
      null,
      { timeout: 8000 },
    );
    await button("Pause audio").click();
    assert.ok(await page.locator("dialog audio").evaluate((el) => el.paused));
    await button("Démarrer avec caméra").waitFor();
    if (await button("Avec haltères").count()) {
      await button("Avec haltères").click();
      assert.ok(await button("Démarrer avec caméra").isDisabled());
      await page
        .getByRole("slider", { name: "Charge par main (kg)" })
        .fill("2");
      assert.ok(await button("Démarrer avec caméra").isEnabled());
      await button("Sans poids").click();
      assert.equal(
        await page
          .getByRole("slider", { name: "Charge par main (kg)" })
          .count(),
        0,
      );
    }
    await page.screenshot({
      path: "/tmp/elan-guided-" + name.replaceAll(" ", "-") + ".png",
    });
    await button("Fermer").click();
  }
  const hang = page.locator(".library section").filter({
    has: page.getByRole("heading", {
      name: "Suspension avec pieds en appui",
      exact: true,
    }),
  });
  await hang
    .getByRole("button", { name: "Expliquer puis chronométrer" })
    .click();
  await button("Démarrer sans caméra").click();
  await page.waitForTimeout(2300);
  await button("Pause").click();
  const paused = await page.locator(".counter strong").innerText();
  await page.waitForTimeout(1200);
  assert.equal(await page.locator(".counter strong").innerText(), paused);
  await button("Arrêter").click();
  await button("Enregistrer la séance").click();
  await page.locator("dialog").waitFor({ state: "hidden" });
  const hold = await page.evaluate(async () => {
    const s = await (await fetch("/api/state")).json();
    return s.data.workouts.at(-1).sets[0];
  });
  assert.equal(hold.exercise, "hang");
  assert.equal(hold.reps, 0);
  assert.ok(hold.seconds >= 2);
  const external = [];
  page.on("request", (r) => {
    if (/api\/(chat|speech|insight)/.test(r.url())) external.push(r.url());
  });
  await button("Aujourd’hui").click();
  await button("Mon assistant").click();
  await button("Explique les squats").click();
  await page
    .getByRole("log")
    .getByText(/Pieds à largeur/)
    .waitFor();
  await button("Une séance complète").click();
  await button("Expliquer puis commencer").click();
  await page.getByRole("dialog", { name: "Marche douce sur place" }).waitFor();
  await button("Fermer").click();
  assert.deepEqual(external, []);
  // Mock only provider availability and replies to exercise chat UI without a paid request.
  await page.route("**/api/state*", async (route) => {
    const response = await route.fetch();
    const s = await response.json();
    await route.fulfill({ response, json: { ...s, ai: true, signed: true } });
  });
  let sent;
  await page.route("**/api/chat", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({
      json: {
        reply: "Nous pouvons commencer par des curls et des squats.",
        action: "plan",
        exercises: ["curl", "squat"],
      },
    });
  });
  await page.reload({ waitUntil: "networkidle" });
  await button("Mon assistant").click();
  await page.getByLabel("Votre question").fill("Prépare une séance");
  assert.ok(await button("Envoyer").isDisabled());
  await page.getByRole("checkbox").check();
  await button("Envoyer").click();
  await button("Expliquer puis commencer").waitFor();
  assert.equal(sent.consent, true);
  assert.equal(sent.messages.at(-1).text, "Prépare une séance");
  assert.equal(Object.hasOwn(sent, "profile"), false);
  await button("Expliquer puis commencer").click();
  await page
    .getByRole("dialog", { name: "Curl biceps", exact: true })
    .waitFor();
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await button("Fermer").click();
  assert.deepEqual(errors, []);
  console.log(
    "69-exercise library, explanations, weight choice, timed-hold pause and persistence, chat consent and confirmed start passed at phone size.",
  );
} finally {
  await page
    .evaluate(async () => {
      const s = await (await fetch("/api/state")).json();
      await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.id }),
      });
    })
    .catch(() => {});
  await browser.close();
}
