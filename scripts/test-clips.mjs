import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
const urls = [
  "https://upload.wikimedia.org/wikipedia/commons/5/5c/Squat_-_exercise_demonstration_video.webm",
  "https://upload.wikimedia.org/wikipedia/commons/a/ae/Muscle_Strengthening_at_Home_-_Half_squat.webm",
  null,
  "https://upload.wikimedia.org/wikipedia/commons/4/44/Muscle_Strengthening_at_Home_-_Bicep_Curls.webm",
];
for (const index of [0, 1, 3]) {
  const path = join(
    process.env.ELAN_CLIPS || tmpdir(),
    "elan-move" + index + ".webm",
  );
  const response = await fetch(urls[index]);
  if (!response.ok) throw Error("Could not download " + urls[index]);
  await writeFile(path, Buffer.from(await response.arrayBuffer()), {
    flag: "wx",
  });
  console.log(path);
}
