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

// Allow constrained hosts to keep serving Lite if the optional model is unavailable.
try {
  await access("public/pose/full.task");
} catch {
  try {
    const response = await fetch(
      "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
      { signal: AbortSignal.timeout(20000) },
    );
    if (!response.ok) throw Error();
    const bytes = Buffer.from(await response.arrayBuffer());
    const { createHash } = await import("node:crypto");
    if (
      createHash("sha256").update(bytes).digest("hex") !==
      "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1"
    )
      throw Error();
    await writeFile("public/pose/full.task", bytes);
  } catch {
    console.warn("Full pose model unavailable. Using Lite.");
  }
}
