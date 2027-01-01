import { launch } from "./browser.mjs";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5192 },
});
await server.listen();
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.goto("http://127.0.0.1:5192/tests/pose.html");
  const result = await page.evaluate(async () => {
    const { estimator } = await import("/src/pose.ts"),
      { Counter, curl, angle } = await import("/src/movement.ts"),
      { Speaker } = await import("/src/voice.ts");
    const speaker = new Speaker("fr", 1, false, () => {});
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    const model = await estimator(),
      counter = new Counter(curl);
    let reps = 0,
      time = 0;
    const metrics = [],
      latency = [];
    for (const i of [0, 1, 0]) {
      const img = new Image();
      img.src = "/tests/fixtures/elan-curl" + i + ".jpg";
      await img.decode();
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      let state;
      for (let n = 0; n < 16; n++) {
        const start = performance.now(),
          p = model.read(canvas, (time += 90));
        latency.push(performance.now() - start);
        state = counter.update(p, time, img.width / img.height);
        if (state.count) speaker.say(String(++reps));
      }
      metrics.push([
        state.cue,
        state.confidence,
        state.joints.length
          ? angle(
              state.joints.map((p) => ({
                ...p,
                x: (p.x * img.width) / img.height,
              })),
            )
          : 0,
      ]);
    }
    model.close();
    latency.sort((a, b) => a - b);
    return { reps, metrics, p50: latency[24], p95: latency[45] };
  });
  console.log(result);
  assert.equal(result.reps, 1);
} finally {
  await browser.close();
  await server.close();
}
