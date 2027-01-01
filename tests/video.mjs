import { launch } from "./browser.mjs";
import assert from "node:assert/strict";
import { createServer } from "vite";
const web = await createServer({ server: { host: "127.0.0.1", port: 5193 } });
await web.listen();
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await page.goto("http://127.0.0.1:5193/tests/pose.html");
  const result = await page.evaluate(async () => {
    const { angle } = await import("/src/movement.ts");
    const { track } = await import("/src/camera.ts"),
      { exercise } = await import("/src/library.ts"),
      { Speaker } = await import("/src/voice.ts");
    const speaker = new Speaker("ar", 0.8, false, () => {});
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    document.body.append(video);
    const images = await Promise.all(
      [0, 1].map(async (n) => {
        let i = new Image();
        i.src = "/tests/fixtures/elan-Side_Lateral_Raise" + n + ".jpg";
        await i.decode();
        return i;
      }),
    );
    canvas.width = images[0].width;
    canvas.height = images[0].height;
    let current = 0;
    const timer = setInterval(() => ctx.drawImage(images[current], 0, 0), 40);
    const stream = canvas.captureStream(24);
    navigator.mediaDevices.getUserMedia = async () => stream;
    return await new Promise((resolve) => {
      const events = [],
        started = performance.now();
      let count = 0;
      function exit() {
        close();
        clearInterval(timer);
        resolve({ count, events, cleanup: stream.getTracks()[0].readyState });
      }
      const timeout = setTimeout(exit, 12000);
      const close = track(
        video,
        exercise("raise").tracking,
        1,
        (r) => {
          if (events.length < 3 || events.at(-1)?.[0] !== r.cue)
            events.push([
              r.cue,
              Math.round(performance.now() - started),
              r.confidence,
              r.joints.length
                ? angle(
                    r.joints.map((p) => ({
                      ...p,
                      x: (p.x * canvas.width) / canvas.height,
                    })),
                  )
                : 0,
            ]);
          if (r.cue === "move") current = 1;
          if (r.cue === "return") current = 0;
          if (r.count) {
            speaker.say(String(++count));
            clearTimeout(timeout);
            setTimeout(exit, 0);
          }
        },
        () => {
          clearTimeout(timeout);
          exit();
        },
      );
    });
  });
  console.log(result);
  assert.equal(result.count, 1);
  assert.equal(result.cleanup, "ended");
} finally {
  await browser.close();
  await web.close();
}
