import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import type { Point } from "./movement";
export async function estimator(lite = false) {
  const files = await FilesetResolver.forVisionTasks("/pose/wasm");
  const make = (delegate: "CPU" | "GPU", variant: string) =>
    PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: `/pose/${variant}.task`, delegate },
      runningMode: "VIDEO",
      numPoses: 2,
      minTrackingConfidence: 0.65,
      minPoseDetectionConfidence: 0.6,
    });
  const canvas =
    typeof document === "undefined"
      ? new OffscreenCanvas(2, 2)
      : document.createElement("canvas");
  const fast = canvas.getContext("webgl2", {
    failIfMajorPerformanceCaveat: true,
  }) as WebGL2RenderingContext | null;
  const info = fast?.getExtension("WEBGL_debug_renderer_info");
  const software =
    info &&
    /swiftshader|llvmpipe|software/i.test(
      fast!.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  fast?.getExtension("WEBGL_lose_context")?.loseContext();
  const load = (variant: string) =>
    fast && !software
      ? make("GPU", variant).catch(() => make("CPU", variant))
      : make("CPU", variant);
  const model =
    lite ||
    (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency < 4)
      ? await load("lite")
      : await load("full").catch(() => load("lite"));
  function detect(
    video: HTMLVideoElement | HTMLCanvasElement | ImageBitmap,
    t: number,
  ): Point[][] {
    return model.detectForVideo(video, t).landmarks;
  }
  return {
    close: () => model.close(),
    detect,
    read(video: HTMLVideoElement | HTMLCanvasElement, t: number): Point[] {
      const people = detect(video, t);
      return people.length === 1 ? people[0] : [];
    },
  };
}
