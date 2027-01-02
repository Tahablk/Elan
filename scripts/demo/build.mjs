// Regenerate with "node scripts/demo/build.mjs" from the project root (g++ and npm ci).
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import sharp from "sharp";
const temp = mkdtempSync(tmpdir() + "/elan-frames-");
const bin = temp + "/render";
execFileSync("g++", [
  "-std=c++17",
  "-O3",
  "scripts/demo/animate.cpp",
  "-o",
  bin,
]);
const sheet = process.argv.includes("--proof");
const more = [
  "barbench",
  "dbbench",
  "cablepress",
  "sidelean",
  "sithinge",
  "kneesin",
  "pullup",
  "chinup",
  "assisted",
  "pulldown",
  "latband",
  "seatedrow",
  "barrow",
  "barrdl",
  "floorpress",
  "closepress",
  "hammer",
  "wrist",
  "frontlift",
  "fly",
  "shrug",
  "pullapart",
  "calf",
  "sitcalf",
  "sideleg",
  "glute",
  "wide",
  "split",
  "deadbug",
  "plank",
  "sitmarch",
  "twist",
  "reach",
  "scapula",
  "balance",
  "calfstretch",
  "hamstretch",
  "open",
  "sidebend",
];
const gym = [
  "chestmachine",
  "rowmachine",
  "shouldermachine",
  "legpress",
  "legextension",
  "legcurl",
  "pushdown",
  "cablecurl",
  "abductor",
  "adductor",
];
const names = [
  ...gym,
  ...more,
  "pushup",
  "triceps",
  "press",
  "hamstring",
  "hinge",
  "row",
  "hang",
  "bridge",
  "warm",
  "chair",
  "curl",
  "knee",
  "wall",
  "leg",
  "band",
  "raise",
  "squat",
  "roll",
  "ankle",
  "press-seat",
  "roll-seat",
  "curl-seat",
];
const canLoad = [
  "dbbench",
  "floorpress",
  "closepress",
  "hammer",
  "wrist",
  "frontlift",
  "fly",
  "shrug",
  "wide",
  "curl",
  "raise",
  "squat",
  "press",
  "hinge",
  "triceps",
  "row",
];
const all = names.flatMap((k) =>
  canLoad.includes(k.split("-")[0]) ? [k, k + "-load"] : [k],
);
const cols = 6,
  rows = 8,
  side = sheet ? 208 : 480,
  length = sheet ? 3 : cols * rows;
const frames = [];
mkdirSync("public/demo", { recursive: true });
for (const [i, name] of all.entries()) {
  if (process.argv[2] === "--gym" && !gym.includes(name)) continue;
  if (process.argv[2] === "--new" && !more.includes(name.split("-")[0]))
    continue;
  if (
    !sheet &&
    process.argv[2] !== "--new" &&
    process.argv[2] !== "--gym" &&
    process.argv[2] &&
    process.argv[2] !== name
  )
    continue;
  const raw = { width: side, height: side, channels: 3 };
  const data = execFileSync(bin, [name, side, length], {
    maxBuffer: 64 * 1024 * 1024,
  });
  const tiles = [];
  for (let n = 0; n < length; n++) {
    const bytes = 3 * side * side;
    const input = data.subarray(bytes * n, bytes * (n + 1));
    if (sheet) {
      frames.push({
        input,
        raw,
        left: ((i % 2) * 3 + n) * side,
        top: (Math.floor(i / 2) % 5) * side,
      });
      continue;
    }
    tiles.push({
      input,
      raw,
      left: (n % cols) * side,
      top: Math.floor(n / cols) * side,
    });
    if (n === (name.startsWith("roll") || name === "warm" ? 12 : 47))
      await sharp(input, { raw })
        .resize(320)
        .webp({ quality: 86 })
        .toFile("public/demo/" + name + "-still.webp");
  }
  if (sheet) {
    if (i % 10 === 9 || i === all.length - 1) {
      await sharp({
        create: {
          width: side * 6,
          height: side * 5,
          channels: 3,
          background: "#eaf3ef",
        },
      })
        .composite(frames)
        .png()
        .toFile("/tmp/elan-poses-" + Math.floor(i / 10) + ".png");
      frames.length = 0;
    }
  } else {
    await sharp({
      create: {
        width: side * cols,
        height: side * rows,
        channels: 3,
        background: "#eaf3ef",
      },
    })
      .composite(tiles)
      .webp({ quality: 84, effort: 3 })
      .toFile("public/demo/" + name + ".webp");
    console.log(name);
  }
}
