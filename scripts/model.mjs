import { cp, mkdir, writeFile, access } from "node:fs/promises";
await mkdir("public/pose", { recursive: true });
await cp("node_modules/@mediapipe/tasks-vision/wasm", "public/pose/wasm", {
  recursive: true,
});
let path = "public/pose/lite.task";
try {
  await access(path);
} catch {
  const res = await fetch(
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
  );
  if (!res.ok) throw Error("Pose model download failed");
  await writeFile(path, Buffer.from(await res.arrayBuffer()));
}
