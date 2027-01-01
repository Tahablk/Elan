import { useEffect, useRef, useState } from "react";
import { Maximize2, Pause, Play, RotateCcw, Turtle } from "lucide-react";
import { Modal, useApp } from "./ui";
import { exercise } from "./library";
import { demoAsset, demoSteps, sample } from "./demoSteps";

export function Demo({
  id,
  weighted = false,
  preview = false,
}: {
  id: string;
  weighted?: boolean;
  preview?: boolean;
}) {
  const { p } = useApp();
  const asset = demoAsset(id, p.limits.includes("seated"), weighted);
  return <DemoView key={asset} {...{ id, asset, preview }} />;
}

function DemoView({
  id,
  asset,
  preview,
}: {
  id: string;
  asset: string;
  preview: boolean;
}) {
  const { t } = useApp();
  const [big, enlarge] = useState(false);
  const [slow, slower] = useState(false);
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const timer = useRef(0);
  const ex = exercise(id);
  const floor = [
    "bridge",
    "pushup",
    "deadbug",
    "floorpress",
    "closepress",
  ].includes(id);
  const player = (
    <Player
      {...{ id, asset, floor, slow, slower, paused, pause, timer }}
      expand={big ? undefined : () => enlarge(true)}
    />
  );
  return (
    <>
      {preview && (
        <div className="demo">
          <img
            src={"/demo/" + asset + "-still.webp"}
            alt=""
            loading="lazy"
            decoding="async"
          />
          <button
            type="button"
            aria-label={
              t("Voir le mouvement|Watch movement|شاهد الحركة") +
              " · " +
              t(ex.name)
            }
            onClick={() => enlarge(true)}
          >
            <Play size={18} fill="currentColor" />
          </button>
        </div>
      )}
      {!big && !preview && player}
      {big && (
        <Modal
          title={t(ex.name)}
          close={() => {
            if (preview) timer.current = 0;
            enlarge(false);
          }}
        >
          {player}
          <p>{t(ex.tip)}</p>
        </Modal>
      )}
    </>
  );
}

function Player({
  id,
  asset,
  floor,
  expand,
  timer,
  paused,
  pause,
  slow,
  slower,
}: {
  id: string;
  asset: string;
  floor: boolean;
  expand?: () => void;
  timer: { current: number };
  paused: boolean;
  pause: (value: boolean) => void;
  slow: boolean;
  slower: (value: boolean) => void;
}) {
  const { t } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [sheet, loaded] = useState<HTMLImageElement>();
  const [error, failed] = useState(false);
  // Remove only empty margins so upright movements can fill a tall phone.
  const inset =
    !expand && ["curl", "band", "hinge", "roll", "hang", "press"].includes(id)
      ? 60
      : 0;
  const [step, stage] = useState(() => sample(id, timer.current).step);
  const [restart, replay] = useState(0);
  const cues = demoSteps(id);
  useEffect(() => {
    let cancelled = false;
    const image = new Image();
    image.onload = () => {
      if (!cancelled) loaded(image);
    };
    image.onerror = () => {
      if (!cancelled) failed(true);
    };
    image.src = "/demo/" + asset + ".webp";
    return () => {
      cancelled = true;
      image.onload = image.onerror = null;
    };
  }, [asset]);

  useEffect(() => {
    const target = canvas.current;
    const ctx = target?.getContext("2d", { alpha: false });
    if (!sheet || !target || !ctx) return;
    const size = sheet.naturalWidth / 6;
    const crop = floor ? Math.floor(size * 0.19) : 0;
    let last = -1,
      request = 0,
      previous = performance.now();
    const draw = (time: number) => {
      if (!paused)
        timer.current +=
          Math.min(80, Math.max(0, time - previous)) * (slow ? 0.55 : 1);
      previous = time;
      const { step: current, frame } = sample(id, timer.current);
      if (last !== frame) {
        ctx.drawImage(
          sheet,
          (frame % 6) * size + inset,
          Math.floor(frame / 6) * size + crop,
          size - 2 * inset,
          size - 2 * crop,
          0,
          0,
          target.width,
          target.height,
        );
        last = frame;
      }
      stage(current);
      if (!paused) request = requestAnimationFrame(draw);
    };
    draw(previous);
    return () => cancelAnimationFrame(request);
  }, [sheet, id, floor, slow, paused, restart, inset, timer]);

  return (
    <div
      className={"motionPlayer" + (expand ? "" : " cinema")}
      data-demo={asset}
    >
      <div className="motionScene">
        {!error && (
          <canvas
            width={480 - 2 * inset}
            height={floor ? 298 : 480}
            ref={canvas}
            role="img"
            aria-label={t(exercise(id).tip)}
          />
        )}
        {!sheet && (
          <img
            className="motionPoster"
            src={"/demo/" + asset + "-still.webp"}
            alt={t(exercise(id).name)}
          />
        )}
        {expand && (
          <button
            type="button"
            className="expandDemo"
            aria-label={t(
              "Agrandir le mouvement|Enlarge movement|تكبير الحركة",
            )}
            onClick={expand}
          >
            <Maximize2 size={21} />
          </button>
        )}
      </div>
      {error ? (
        <p>
          {t(
            "Animation indisponible. Suivez les explications.|Animation unavailable. Follow the instructions.|الحركة غير متاحة. اتبع التعليمات.",
          )}
        </p>
      ) : (
        <>
          <div className="motionCue">
            <span dir="ltr">{step + 1} / 3</span>
            <strong>{t(cues[step])}</strong>
          </div>
          <div className="motionTools">
            <button
              type="button"
              className="primary"
              onClick={() => pause(!paused)}
            >
              {paused ? <Play fill="currentColor" /> : <Pause />}
              {t(paused ? "Lire|Play|تشغيل" : "Pause|Pause|توقف")}
            </button>
            <button
              type="button"
              className="soft"
              aria-pressed={slow}
              onClick={() => slower(!slow)}
            >
              <Turtle />
              {t("Ralenti|Slow|ببطء")}
            </button>
            <button
              type="button"
              className="soft"
              onClick={() => {
                timer.current = 0;
                replay((n) => n + 1);
                pause(false);
              }}
            >
              <RotateCcw />
              {t("Rejouer|Replay|إعادة")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
