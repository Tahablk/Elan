import {
  MovementTracker,
  type Observation,
  type Point,
  type Tracking,
} from "./movement";
import PoseWorker from "./pose-worker?worker";
export type CameraError =
  "lost" | "denied" | "insecure" | "missing" | "busy" | "model";
export type CameraStatus = "permission" | "loading" | "ready";
export type Lens = "user" | "environment";
export function cameraError(e: unknown): CameraError {
  switch ((e as Error)?.name) {
    case "SecurityError":
    case "NotAllowedError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "missing";
    case "AbortError":
    case "NotReadableError":
      return "busy";
    default:
      return "lost";
  }
}
// Wait for each result before requesting a fresh frame. Never queue video.
function detector() {
  let worker: Worker | undefined,
    local: Awaited<ReturnType<typeof import("./pose").estimator>> | undefined;
  let rejectPending: (() => void) | undefined;
  let closed = false;
  function request(bitmap?: ImageBitmap, t?: number) {
    return new Promise<Point[][]>((resolve, reject) => {
      const timer = setTimeout(() => failed(), bitmap ? 3500 : 15000);
      function done() {
        clearTimeout(timer);
        rejectPending = undefined;
      }
      function failed() {
        done();
        reject(Error("Pose worker unavailable"));
      }
      rejectPending = failed;
      worker!.onerror = (e) => {
        e.preventDefault();
        failed();
      };
      worker!.onmessage = ({ data }) => {
        done();
        if (data.failed) failed();
        else resolve(data.people || []);
      };
      if (bitmap) worker!.postMessage({ bitmap, t }, [bitmap]);
    });
  }
  function stopWorker() {
    rejectPending?.();
    worker?.terminate();
    worker = undefined;
  }
  async function fallback(lite = false) {
    stopWorker();
    if (closed) return;
    const { estimator } = await import("./pose");
    const model = await estimator(lite);
    if (closed) model.close();
    else local = model;
  }
  return {
    // Production bundles a classic worker. Vite development workers cannot import the classic Wasm loader.
    async init() {
      if (
        import.meta.env.PROD &&
        typeof OffscreenCanvas !== "undefined" &&
        typeof createImageBitmap === "function" &&
        typeof Worker !== "undefined"
      ) {
        try {
          worker = new PoseWorker();
          await request();
          return;
        } catch {}
      }
      await fallback();
    },
    async useLite() {
      local?.close();
      local = undefined;
      await fallback(true);
    },
    async read(video: HTMLVideoElement, t: number) {
      if (worker) {
        try {
          const bitmap = await createImageBitmap(video);
          if (
            bitmap.width !== video.videoWidth ||
            bitmap.height !== video.videoHeight
          ) {
            // Some mobile browsers export the unrotated sensor bitmap.
            // Reading the video directly keeps screen and model axes aligned.
            bitmap.close();
            await fallback();
            return [];
          }
          if (closed) {
            bitmap.close();
            return [];
          }
          return await request(bitmap, t);
        } catch {
          await fallback();
          return [];
        }
      }
      return local!.detect(video, t);
    },
    close() {
      closed = true;
      stopWorker();
      local?.close();
      local = undefined;
    },
  };
}
export function track(
  video: HTMLVideoElement,
  config: Tracking,
  range: number,
  onFrame: (r: Observation) => void,
  onError: (reason: CameraError) => void,
  lens: Lens = "user",
  onStatus?: (value: CameraStatus) => void,
  deviceId?: string,
) {
  const model = detector(),
    counter = new MovementTracker(config, range === 1 ? 0.9 : range);
  let closed = false,
    frame = 0,
    stream: MediaStream | undefined;
  const orientation = window.matchMedia("(orientation: portrait)");
  let minimumZoom: number | undefined;
  function captureSize() {
    const portrait = orientation.matches;
    return {
      width: { ideal: portrait ? 960 : 1280 },
      height: { ideal: portrait ? 1280 : 960 },
      resizeMode: { ideal: "none" },
      frameRate: { ideal: 30 },
      ...(minimumZoom === undefined ? {} : { zoom: { ideal: minimumZoom } }),
    };
  }
  async function ensureWide(source: MediaStreamTrack) {
    if (closed || !source.applyConstraints) return;
    try {
      const current = source.getSettings() as MediaTrackSettings & {
        zoom?: number;
      };
      const min = (
        source.getCapabilities?.() as MediaTrackCapabilities & {
          zoom?: { min: number };
        }
      )?.zoom?.min;
      if (min === undefined || !Number.isFinite(min) || min <= 0) return;
      minimumZoom = min;
      if (current.zoom === min) return;
      // Some tracks ignore an ideal zoom until the stream starts or rotates.
      await source.applyConstraints({
        ...captureSize(),
        advanced: [{ zoom: min } as MediaTrackConstraintSet],
      });
      const actual = (
        source.getSettings() as MediaTrackSettings & { zoom?: number }
      ).zoom;
      if (actual !== undefined && actual > min + 0.01)
        await source.applyConstraints({
          ...captureSize(),
          zoom: { exact: min },
        } as MediaTrackConstraints);
    } catch {
      // Keep the live stream when a browser restricts zoom.
    }
  }
  let rotation = 0;
  function adaptFeed() {
    if (closed) return;
    ++rotation;
    // The previous starting pose belongs to the old projection. Clear it
    // immediately and discard any in-flight result from before the rotation.
    if (previousRatio) onFrame({ ...counter.lost(), cue: "ready" });
    const source = stream?.getVideoTracks()[0];
    if (!source?.applyConstraints) return;
    // Keep the lens and stream alive while requesting the new orientation.
    // The preview also adapts when a device can supply only a fixed size.
    void source
      .applyConstraints(captureSize())
      .then(() => ensureWide(source))
      .catch(() => ensureWide(source));
  }
  let previousRatio = 0,
    slow = 0,
    reduced = false;
  let next = 0,
    lastTime = -1,
    lastFrame = performance.now(),
    loading = false;
  function close() {
    if (closed) return;
    closed = true;
    orientation.removeEventListener?.("change", adaptFeed);
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach((t) => t.stop());
    model.close();
    video.srcObject = null;
  }
  function fail(error: CameraError) {
    if (closed) return;
    close();
    onError(error);
  }
  async function tick(t: number) {
    if (closed) return;
    try {
      if (
        t >= next &&
        video.readyState >= 2 &&
        video.currentTime !== lastTime
      ) {
        lastTime = video.currentTime;
        lastFrame = t;
        const ratio = video.videoWidth / video.videoHeight;
        if (previousRatio !== ratio) {
          counter.reset();
          previousRatio = ratio;
        }
        const captureRotation = rotation;
        const people = await model.read(video, t);
        if (closed) return;
        if (rotation !== captureRotation) {
          frame = requestAnimationFrame(tick);
          return;
        }
        const duration = performance.now() - t;
        slow = duration > 210 ? slow + 1 : 0;
        if (!reduced && slow >= 5) {
          reduced = true;
          onFrame(counter.lost());
          await model.useLite();
          if (closed) return;
          lastFrame = performance.now();
          frame = requestAnimationFrame(tick);
          return;
        }
        onFrame(
          duration > 550 || ratio !== video.videoWidth / video.videoHeight
            ? counter.lost()
            : counter.analyze(people, t, ratio),
        );
        next = t + Math.max(42, duration);
      } else if (t - lastFrame > 900) {
        onFrame(counter.lost());
        lastFrame = t;
      }
      if (!closed) frame = requestAnimationFrame(tick);
    } catch {
      fail("model");
    }
  }
  async function run() {
    if (!window.isSecureContext) return fail("insecure");
    if (!navigator.mediaDevices?.getUserMedia) return fail("missing");
    onStatus?.("permission");

    const devices = navigator.mediaDevices;
    // Labels are generally available only after the first permission grant.
    // An explicitly named rear ultrawide can be a separate physical device.
    const wide =
      lens === "environment" && devices.enumerateDevices
        ? (await devices.enumerateDevices().catch(() => [])).find(
            (d) =>
              d.kind === "videoinput" &&
              d.deviceId &&
              /ultra[ -]?(wide|grand[ -]?angle|weitwinkel)|0[.,]5\s*[x×]/i.test(
                d.label,
              ) &&
              !/front|avant|selfie|vorder/i.test(d.label),
          )
        : undefined;
    if (closed) return;
    const request = (deviceId?: string) =>
      devices.getUserMedia({
        video: {
          facingMode: { ideal: lens },
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          ...captureSize(),
        },
        audio: false,
      });
    const media = await request(deviceId || wide?.deviceId).catch((error) => {
      if ((!wide && !deviceId) || closed || error?.name === "NotAllowedError")
        throw error;
      return request();
    });
    if (closed) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = media;
    orientation.addEventListener?.("change", adaptFeed);
    video.srcObject = media;
    const source = media.getVideoTracks()[0];
    source.onended = () => fail("lost");
    video.classList.toggle(
      "rear",
      (source.getSettings().facingMode || lens) === "environment",
    );
    await video.play();
    await ensureWide(source);
    if (closed) return;
    loading = true;
    onStatus?.("loading");
    await model.init();
    if (closed) return;
    onStatus?.("ready");
    frame = requestAnimationFrame(tick);
  }
  run().catch((e) => fail(loading ? "model" : cameraError(e)));
  return close;
}
