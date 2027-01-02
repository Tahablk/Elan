// Download the public videos once or point ELAN_CLIPS at a local copy. No test
// videos, measurements or frames are included in the production bundle.
import { launch } from "./browser.mjs";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import assert from "node:assert/strict";
const clips = [
  { file: 1, exercise: "squat", start: 16.5, end: 36, expected: 2 },
  {
    file: 3,
    exercise: "curl",
    start: 46.5,
    end: 64.35,
    left: 0.443,
    width: 0.42,
    expected: 2,
  },
  {
    file: 3,
    exercise: "curl",
    start: 46.5,
    end: 52.5,
    expected: 0,
    negative: true,
  },
  {
    file: 0,
    exercise: "squat",
    start: 0,
    end: 7.08,
    expected: 0,
    negative: true,
  },
];
const server = await createServer({
  server: { host: "127.0.0.1", port: 5195 },
});
await server.listen();
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:5195/tests/pose.html");
  for (const [index, clip] of clips.entries()) {
    const buf = readFileSync(
      join(
        process.env.ELAN_CLIPS || tmpdir(),
        "elan-move" + clip.file + ".webm",
      ),
    );
    await page.route("**/video" + index + ".webm", (r) =>
      r.fulfill({ body: buf, contentType: "video/webm" }),
    );
    const result = await page.evaluate(
      async ({ index, clip }) => {
        const { estimator } = await import("/src/pose.ts");
        const { MovementTracker } = await import("/src/movement.ts");
        const { exercise } = await import("/src/library.ts");
        const counter = new MovementTracker(
          exercise(clip.exercise).tracking,
          0.85,
        );
        const v = document.createElement("video");
        v.muted = true;
        v.src = URL.createObjectURL(
          await (await fetch("/video" + index + ".webm")).blob(),
        );
        await new Promise((ok, no) => {
          v.onloadeddata = ok;
          v.onerror = no;
        });
        const c = document.createElement("canvas"),
          g = c.getContext("2d");
        c.height = Math.min(480, v.videoHeight);
        c.width = Math.round(
          (c.height * (clip.width || 1) * v.videoWidth) / v.videoHeight,
        );
        const model = await estimator(),
          times = [],
          cues = {};
        try {
          for (let t = clip.start; t < clip.end; t += 0.1) {
            await new Promise((ok) => {
              v.onseeked = ok;
              v.currentTime = t;
            });
            g.drawImage(
              v,
              v.videoWidth * (clip.left || 0),
              0,
              v.videoWidth * (clip.width || 1),
              v.videoHeight,
              0,
              0,
              c.width,
              c.height,
            );
            const { count, cue } = counter.analyze(
              model.detect(c, t * 1000),
              t * 1000,
              c.width / c.height,
            );
            if (count) times.push(+t.toFixed(2));
            cues[cue] = (cues[cue] || 0) + 1;
          }
        } finally {
          model.close();
          URL.revokeObjectURL(v.src);
        }
        return { times, cues };
      },
      { index, clip },
    );
    console.log(clip.exercise, clip.start, result);
    assert.equal(result.times.length, clip.expected);
    if (index === 2) assert.ok(result.cues.alone > 0);
    if (index === 3) assert.ok(result.cues.legVisible > 0);
  }
} finally {
  await browser.close();
  await server.close();
}
