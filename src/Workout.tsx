import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronRight,
  Timer,
  Minus,
  Pause,
  Play,
  Plus,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Modal, privacy, safety, useApp } from "./ui";
import { key, tr, schema, type Workout } from "./data";
import { exercise, gear, prescription } from "./library";
import { Demo } from "./Demo";
import { startHints } from "./PoseGuide";
import { CameraView, guidance, guideNote } from "./CameraView";
import type { Lens } from "./camera";
import { Speaker, instructionUrl } from "./voice";
import type { Counter } from "./movement";
const cues = {
  ...guidance,
  move: "À votre rythme.|At your own pace.|على مهلك.",
  return: "Revenez doucement.|Return slowly.|عد ببطء.",
  slow: "Ralentissez un peu.|Slow down a little.|تمهل قليلاً.",
  partial:
    "Mouvement partiel, non compté.|Partial movement, not counted.|حركة جزئية لم تُحسب.",
  rep: "Très bien, continuez.|Keep going.|أحسنت، تابع.",
  two: "Encore deux répétitions.|Two more reps.|بقي تكراران.",
  rest: "Série terminée. Reposez-vous.|Set complete. Rest now.|انتهت المجموعة. استرح.",
  pause: "Pause|Pause|توقف مؤقت",
  manual:
    "Comptez vos répétitions puis confirmez.|Count your reps, then confirm.|عد التكرارات ثم أكد.",
};
type Stage = "intro" | "live" | "pause" | "rest" | "summary";
type Result = ReturnType<Counter["update"]>;
export function recover(id: string) {
  try {
    const result = schema.shape.workouts.element.safeParse(
      JSON.parse(sessionStorage.getItem("elan-" + id) || "null"),
    );
    if (result.success && result.data.sets.every((s) => exercise(s.exercise)))
      return result.data;
  } catch {}
}
export function WorkoutScreen({
  ids,
  close,
  saved,
  draft,
}: {
  ids: string[];
  close: () => void;
  saved: (day: string) => void;
  draft?: Workout;
}) {
  const { p, id, t, data, save, speech, settings } = useApp();
  const [stage, setStage] = useState<Stage>(draft ? "summary" : "intro"),
    [index, select] = useState(0),
    [round, setRound] = useState(1),
    [reps, count] = useState(0),
    [sets, record] = useState<Workout["sets"]>(draft?.sets || []),
    [load, weight] = useState(0);
  const [returnTo, setReturnTo] = useState<Stage>();
  const [lens, setLens] = useState<Lens>("user");
  const [discard, askDiscard] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rest, tick] = useState(0),
    [seconds, time] = useState(draft?.seconds || 0),
    [cam, camera] = useState(false),
    [overlay, toggle] = useState(true),
    [frame, update] = useState<Result>(),
    [failed, fail] = useState(false);
  const [muted, mute] = useState(!p.volume),
    [silent, notify] = useState(false),
    [cue, show] = useState<keyof typeof cues>("ready");
  const [difficulty, rate] = useState<Workout["difficulty"]>(
      draft?.difficulty || "unsure",
    ),
    [tired, fatigue] = useState(draft?.tired || false),
    [pain, hurt] = useState(draft?.pain || false),
    [observations, note] = useState<string[]>(draft?.observations || []);
  const [ratings, review] = useState<NonNullable<Workout["ratings"]>>(
    draft?.ratings || {},
  );
  const [workoutId] = useState(() => draft?.id || crypto.randomUUID());
  const [date] = useState(() => draft?.date || key(new Date()));
  const log: Workout = {
    id: workoutId,
    date,
    sets,
    seconds,
    difficulty,
    tired,
    pain,
    observations,
    ratings,
  };
  useEffect(() => {
    try {
      if (!sets.length && !pain) {
        sessionStorage.removeItem("elan-" + id);
        return;
      }
      sessionStorage.setItem("elan-" + id, JSON.stringify(log));
    } catch {}
  }, [id, sets, seconds, difficulty, tired, pain, observations, ratings]);
  const total = useRef(0),
    speaker = useRef(
      new Speaker(p.voice, p.volume, p.cloud && speech, () => notify(true), id),
    );
  const ex = exercise(ids[index]),
    rx = prescription(data, ex.id),
    tracking = ex.tracking;
  const live = stage === "live",
    summary = stage === "summary",
    intro = stage === "intro";
  const calibrated = !!frame?.calibrated;
  const timed = !!ex.timed;
  const [weighted, chooseWeight] = useState(false);
  const invalidLoad =
    !Number.isFinite(load) || load < 0 || load > 600 || (weighted && !load);
  const unit = timed
    ? t("secondes|seconds|ثوانٍ")
    : t("répétitions|reps|تكرارات");
  const recordedSet = () => ({
    exercise: ex.id,
    reps: timed ? 0 : total.current,
    ...(timed ? { seconds: total.current } : {}),
    ...(weighted && load ? { load } : {}),
  });
  const speak = (line: string, priority = 1) =>
    speaker.current.say(tr(p.voice, line), priority);
  useEffect(() => {
    document.querySelector("dialog[open]")?.scrollTo(0, 0);
  }, [stage, index]);
  const setCount = (n: number) => {
    total.current = Math.max(0, Math.min(500, n));
    count(total.current);
  };
  // Snapshot before resetting the counter. React may run a queued updater
  // after the next stage has already reset the live count.
  function appendSet() {
    const snapshot = recordedSet();
    record((previous) => [...previous, snapshot]);
  }
  function stop(symptoms = false) {
    speaker.current.stop();
    if ((live || stage === "pause") && total.current > 0) appendSet();
    setReturnTo(symptoms ? undefined : stage);
    hurt(symptoms);
    setStage("summary");
    if (symptoms) speak(safety, 5);
  }
  function resumeWorkout() {
    if (!returnTo) return;
    if ((returnTo === "live" || returnTo === "pause") && total.current > 0) {
      const partial = sets.at(-1)!;
      record(sets.slice(0, -1));
      setCount(partial.seconds ?? partial.reps);
    }
    if (returnTo === "live") begin(cam);
    else setStage(returnTo);
    setReturnTo(undefined);
  }
  function change(i: number) {
    setCount(0);
    setRound(1);
    weight(0);
    chooseWeight(false);
    camera(false);
    fail(false);
    update(undefined);
    select(i);
    setStage("intro");
  }
  const sameExercise = round < rx.sets;
  const next = sameExercise ? ex : exercise(ids[index + 1]);
  const lastSet = sets.at(-1);
  function finish() {
    if (!total.current || !(live || stage === "pause")) return;
    appendSet();
    setCount(0);
    speaker.current.stop();
    speak(
      next
        ? cues.rest
        : "Dernière série terminée.|Last set complete.|اكتملت المجموعة الأخيرة.",
      4,
    );
    tick(next ? rx.rest : 0);
    update(undefined);
    setStage("rest");
  }
  function advance() {
    if (stage !== "rest" || !next) return;
    if (sameExercise) {
      setRound(round + 1);
      begin(cam);
    } else change(index + 1);
  }
  function correctSet(delta: number) {
    if (!lastSet) return;
    const field = lastSet.seconds !== undefined ? "seconds" : "reps";
    const value = Math.min(500, Math.max(1, (lastSet[field] ?? 0) + delta));
    record([...sets.slice(0, -1), { ...lastSet, [field]: value }]);
  }
  function begin(auto: boolean) {
    speaker.current.stop();
    camera(auto);
    fail(false);
    update(undefined);
    setStage("live");
    show(auto ? "permission" : "manual");
    speak(
      auto
        ? cues.ready
        : timed
          ? t("Le chronomètre démarre.|Timer started.|بدأ التوقيت.")
          : cues.manual,
      3,
    );
  }
  useEffect(() => {
    speaker.current.volume = muted ? 0 : p.volume || 0.85;
    if (muted) speaker.current.stop();
  }, [muted, p.volume]);
  const clip = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState(false);
  function listen(manual: boolean) {
    const el = clip.current;
    if (!el) return;
    speaker.current.stop();
    setAudioError(false);
    if (manual) mute(false);
    el.muted = false;
    el.volume = p.volume || 1;
    if (el.ended) el.currentTime = 0;
    void el.play().catch((error) => {
      if (clip.current !== el || error.name === "AbortError") return;
      setPlaying(false);
      if (!manual && error.name === "NotAllowedError") return;
      setAudioError(true);
      if (manual) {
        speaker.current.volume = p.volume || 1;
        speak(tr(p.voice, ex.name) + ". " + tr(p.voice, ex.tip), 3);
      }
    });
  }
  useEffect(() => {
    const audio = clip.current;
    setAudioError(false);
    setPlaying(false);
    if (intro && !muted) listen(false);
    return () => audio?.pause();
  }, [intro, index, round]);
  useEffect(() => {
    if (muted) clip.current?.pause();
  }, [muted]);
  useEffect(() => () => speaker.current.stop(), []);
  useEffect(() => {
    if (!live && !(stage === "rest" && rest > 0)) return;
    const timer = setInterval(() => {
      if (stage === "rest" || !cam || calibrated) time((s) => s + 1);
      if (stage === "rest") tick((v) => Math.max(0, v - 1));
    }, 1000);
    const pause = () => {
      if (document.hidden && live) {
        speaker.current.stop();
        setStage("pause");
      }
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [stage, cam, calibrated, rest > 0]);
  const lastFrameAt = useRef(0);
  useEffect(() => {
    if (!live || !timed || (cam && !calibrated)) return;
    const timer = setInterval(() => {
      if (
        document.hidden ||
        (cam && performance.now() - lastFrameAt.current > 550)
      )
        return;
      setCount(total.current + 1);
      if (total.current >= rx.reps) finish();
    }, 1000);
    return () => clearInterval(timer);
  }, [live, timed, cam, calibrated, index, round]);
  const lastCue = useRef(""),
    since = useRef(0);
  function onFrame(r: Result) {
    lastFrameAt.current = performance.now();
    update(r);
    if (timed) {
      show(r.calibrated ? "move" : r.cue);
      return;
    }
    if (r.cue === "partial" || r.cue === "slow")
      note((previous) =>
        previous.includes(r.cue) ? previous : [...previous, r.cue],
      );
    if (r.count) {
      setCount(total.current + 1);
      since.current = performance.now();
      const left = rx.reps - total.current;
      if (left <= 0) {
        finish();
        return;
      }
      speak(
        left === 2
          ? cues.two
          : String(total.current) +
              (r.cue === "slow" ? ". " + tr(p.voice, cues.slow) : ""),
        2,
      );
      show(r.cue);
    } else if (
      !r.calibrated ||
      r.cue === "partial" ||
      performance.now() - since.current > 1100
    ) {
      if (!r.calibrated) since.current = 0;
      if (r.cue === "partial") since.current = performance.now();
      show(r.cue);
      if (r.cue !== lastCue.current) {
        if (!r.calibrated || r.cue === "partial")
          speak(
            r.cue === "position" && tracking
              ? startHints[tracking.pose]
              : cues[r.cue],
            r.cue === "ready" ? 1 : 2,
          );
        else if (r.cue === "move" && lastCue.current === "ready")
          speak(cues.move);
      }
    }
    lastCue.current = r.cue;
  }
  const discomfort = "Douleur ou vertige|Pain or dizziness|ألم أو دوار";
  const stopLabel = "Arrêter|Stop|إيقاف";
  const completedSets = sets.filter((s) => s.reps || s.seconds);
  const controls = (
    <div className="row wrap">
      <button className="danger grow" onClick={() => stop()}>
        <Square fill="currentColor" size={17} />
        {t(stopLabel)}
      </button>
      <button className="dangerText grow" onClick={() => stop(true)}>
        {t(discomfort)}
      </button>
    </div>
  );
  return (
    <Modal
      locked={!intro || !!sets.length}
      title={
        summary
          ? t(
              returnTo
                ? "Terminer la séance ?|End workout?|إنهاء الجلسة؟"
                : "Bilan|Summary|الملخص",
            )
          : t(ex.name)
      }
      close={close}
    >
      {!summary && stage !== "rest" && (
        <>
          <div className="row">
            <strong>
              {index + 1} / {ids.length} · {t("Série|Set|مجموعة")} {round}/
              {rx.sets} · {rx.reps} {unit}
            </strong>
            <button
              className="icon"
              aria-label={t("Son|Sound|الصوت")}
              onClick={() => mute(!muted)}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </button>
          </div>
          {silent && !muted && !intro && (
            <small>
              {t(
                "Compteur vocal indisponible. Suivez l’écran.|Spoken counts unavailable. Follow the screen.|العد الصوتي غير متاح. تابع الشاشة.",
              )}
            </small>
          )}
        </>
      )}
      {intro && (
        <>
          <Demo id={ex.id} weighted={weighted} />
          {ex.optionalWeights && (
            <fieldset className="stack">
              <legend>
                {t(
                  "Comment pratiquer ?|How would you like to practice?|كيف تريد التمرين؟",
                )}
              </legend>
              <div className="row wrap">
                <button
                  className={!weighted ? "primary" : "soft"}
                  aria-pressed={!weighted}
                  onClick={() => {
                    chooseWeight(false);
                    weight(0);
                  }}
                >
                  {t("Sans poids|Without weights|دون أوزان")}
                </button>
                <button
                  className={weighted ? "primary" : "soft"}
                  aria-pressed={weighted}
                  onClick={() => chooseWeight(true)}
                >
                  {t("Avec haltères|With dumbbells|بأثقال يدوية")}
                </button>
              </div>
              {!weighted && (
                <small>
                  {t(
                    "Sans charge, apprenez le geste à votre rythme.|Without added load, learn the movement at your own pace.|دون وزن إضافي تعلم الحركة على مهلك.",
                  )}
                </small>
              )}
            </fieldset>
          )}
          {weighted && (
            <label>
              {t("Charge par main (kg)|Load per hand (kg)|وزن لكل يد (كغ)")}
              <input
                type="number"
                min="0.1"
                max="600"
                step=".1"
                list="loads"
                value={load || ""}
                onChange={(e) => weight(+e.target.value)}
              />
              <datalist id="loads">
                {p.weights.map((w) => (
                  <option key={w} value={w} />
                ))}
              </datalist>
            </label>
          )}
          <audio
            key={ex.id}
            preload="auto"
            ref={clip}
            src={instructionUrl(p.voice, ex.id)}
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onEnded={() => setPlaying(false)}
          />
          <button
            className="soft"
            onClick={() => (playing ? clip.current?.pause() : listen(true))}
          >
            {playing ? <Pause /> : <Volume2 />}
            {t(
              playing
                ? "Pause audio|Pause audio|إيقاف الصوت مؤقتًا"
                : "Écouter les explications|Listen to instructions|استمع إلى التعليمات",
            )}
          </button>
          {audioError && (
            <p role="alert">
              {t(
                "Audio indisponible. Vérifiez la connexion et réessayez.|Audio unavailable. Check your connection and retry.|الصوت غير متاح. تحقق من الاتصال وحاول مجددًا.",
              )}
            </p>
          )}
          <strong>
            {[...ex.gear, ...(weighted ? ["dumbbell"] : [])]
              .map((g) => t(gear[g]))
              .join(", ") || t("Sans matériel|Bodyweight|وزن الجسم")}
          </strong>
          {p.limits.includes("seated") && (
            <strong>
              {t(
                "Restez assis sur une chaise stable.|Stay seated on a stable chair.|ابق جالساً على كرسي ثابت.",
              )}
            </strong>
          )}
          <p>{t(ex.tip)}</p>
          {timed && (
            <p>
              {t(
                "Maintien chronométré. Le temps s’arrête si les bras ne sont plus visibles. La caméra ne confirme pas que vous êtes suspendu.|Timed hold. Time pauses when your arms leave view. The camera cannot confirm that you are hanging.|ثبات بوقت محدد يتوقف عند اختفاء الذراعين. لا تؤكد الكاميرا أنك معلق.",
              )}
            </p>
          )}
          {tracking && (
            <>
              <strong>{t(cues[tracking.view])}</strong>
              {["row", "triceps"].includes(ex.id) && (
                <small>
                  {t(
                    "Gardez le bras qui travaille du côté de la caméra.|Keep the moving arm closest to the camera.|اجعل الذراع المتحركة أقرب إلى الكاميرا.",
                  )}
                </small>
              )}
              <small>
                {t(
                  "Suivi en version bêta.|Tracking is in beta.|التتبع تجريبي.",
                )}{" "}
                {t(privacy)}
              </small>
              <p className="guideNote">{t(guideNote)}</p>
            </>
          )}
          <div className={"startChoices" + (!sets.length ? " firstSet" : "")}>
            {tracking && (
              <button
                className="primary"
                disabled={invalidLoad}
                onClick={() => begin(true)}
              >
                <Camera />
                {t("Démarrer avec caméra|Start with camera|ابدأ بالكاميرا")}
              </button>
            )}
            <button
              className={tracking ? "soft" : "primary"}
              disabled={invalidLoad}
              onClick={() => begin(false)}
            >
              {tracking ? <CameraOff /> : <Play />}
              {t("Démarrer sans caméra|Start without camera|ابدأ بدون كاميرا")}
            </button>
          </div>
          {!p.setup && sets.length === 0 && (
            <button
              className="link"
              onClick={() => {
                close();
                settings();
              }}
            >
              {t(
                "Vérifier mes limitations et mon matériel|Review restrictions and equipment|مراجعة القيود والمعدات",
              )}
            </button>
          )}
          {index < ids.length - 1 && (
            <button onClick={() => change(index + 1)}>
              {t("Passer cet exercice|Skip exercise|تخطي التمرين")}
            </button>
          )}
          <small>{t(safety)}</small>
        </>
      )}
      {(live || stage === "pause") && (
        <>
          {cam && live && tracking && (
            <CameraView
              lens={lens}
              onLensChange={setLens}
              config={tracking}
              timed={timed}
              counter={reps + " / " + rx.reps + (timed ? " " + t("s|s|ث") : "")}
              cue={t(cues[cue])}
              onStop={() => stop()}
              onFinish={finish}
              canFinish={reps > 0}
              onPause={() => {
                speaker.current.stop();
                setStage("pause");
              }}
              overlay={overlay}
              onFrame={onFrame}
              onStatus={(status) => {
                lastCue.current = "";
                since.current = 0;
                update(undefined);
                show(status);
              }}
              onError={(err) => {
                fail(true);
                camera(false);
                show(err);
                speak(cues[err], 3);
              }}
            />
          )}
          <div className="counter row">
            <button
              className="soft"
              aria-label="-1"
              onClick={() => setCount(reps - 1)}
            >
              <Minus />
            </button>
            <strong>
              {reps} / {rx.reps} {timed && t("s|s|ث")}
            </strong>
            <button
              className="soft"
              aria-label="+1"
              onClick={() => setCount(reps + 1)}
            >
              <Plus />
            </button>
          </div>
          <div role="status" className="cue" aria-atomic="false">
            {t(
              live && cue === "position" && tracking
                ? startHints[tracking.pose]
                : cues[live ? cue : "pause"],
            )}
          </div>
          <div className="row wrap">
            <button
              className={live ? "soft grow" : "primary grow"}
              onClick={() => {
                speaker.current.stop();
                if (live) setStage("pause");
                else begin(cam);
              }}
            >
              {live ? <Pause /> : <Play />}
              {t(live ? cues.pause : "Reprendre|Resume|استئناف")}
            </button>
            <button
              className={live ? "primary grow" : "soft grow"}
              onClick={() => {
                if (!reps && !cam && !timed) setCount(rx.reps);
                finish();
              }}
              disabled={(cam || timed) && !reps}
            >
              {!cam && !reps && !timed
                ? rx.reps +
                  " " +
                  t("répétitions faites|reps done|تكرارات مكتملة")
                : t("Valider la série|Finish set|تأكيد المجموعة")}
            </button>
          </div>
          {live && cam && (
            <div className="row wrap">
              <label className="choice">
                <input
                  type="checkbox"
                  checked={overlay}
                  onChange={() => toggle(!overlay)}
                />
                {t("Squelette|Skeleton|الهيكل")}
              </label>
              <button onClick={() => begin(false)}>
                {t("Mode manuel|Manual mode|الوضع اليدوي")}
              </button>
            </div>
          )}
          {failed && live && (
            <button onClick={() => begin(true)}>
              {t("Réessayer la caméra|Retry camera|أعد تشغيل الكاميرا")}
            </button>
          )}
        </>
      )}
      {stage === "rest" && lastSet && (
        <div className="stack betweenSets">
          <div className="setDone">
            <h2 role="status">
              <CheckCircle2 />
              {t("Série|Set|مجموعة")} {round}/{rx.sets}{" "}
              {t("terminée|complete|مكتملة")}
            </h2>
            <div className="row">
              <button
                className="soft"
                aria-label="-1"
                disabled={(lastSet.seconds ?? lastSet.reps) <= 1}
                onClick={() => correctSet(-1)}
              >
                <Minus />
              </button>
              <strong>
                {lastSet.seconds ?? lastSet.reps} {unit}
              </strong>
              <button
                className="soft"
                aria-label="+1"
                disabled={(lastSet.seconds ?? lastSet.reps) >= 500}
                onClick={() => correctSet(1)}
              >
                <Plus />
              </button>
            </div>
            {lastSet.load && (
              <strong>
                {lastSet.load} {t("kg par main|kg per hand|كغ لكل يد")}
              </strong>
            )}
          </div>
          {next ? (
            <>
              <div className="row wrap restTimer">
                <strong>
                  <Timer />
                  {rest
                    ? t("Repos|Rest|راحة") + " · " + rest + " " + t("s|s|ث")
                    : t("Repos terminé|Rest complete|انتهت الراحة")}
                </strong>
                <button className="soft" onClick={() => tick((v) => v + 30)}>
                  +30 {t("s|s|ث")}
                </button>
              </div>
              <div className="upNext">
                <small>{t("À suivre|Up next|التالي")}</small>
                <h3>{t(next.name)}</h3>
                <p>
                  {t("Série|Set|مجموعة")} {sameExercise ? round + 1 : 1}/
                  {prescription(data, next.id).sets} ·{" "}
                  {prescription(data, next.id).reps}{" "}
                  {t(
                    next.timed
                      ? "secondes|seconds|ثوانٍ"
                      : "répétitions|reps|تكرارات",
                  )}
                </p>
              </div>
              <button className="primary advanceSet" onClick={advance}>
                {sameExercise ? (
                  cam ? (
                    <Camera />
                  ) : (
                    <Play />
                  )
                ) : (
                  <ChevronRight className="arrow" />
                )}
                {t(
                  sameExercise
                    ? "Démarrer la série suivante|Start next set|ابدأ المجموعة التالية"
                    : "Exercice suivant|Next exercise|التمرين التالي",
                )}
              </button>
            </>
          ) : (
            <>
              <p>
                {t(
                  "Toutes les séries prévues sont terminées.|All planned sets are complete.|اكتملت كل المجموعات المخططة.",
                )}
              </p>
              <button className="primary advanceSet" onClick={() => stop()}>
                <CheckCircle2 />
                {t("Terminer la séance|Finish workout|إنهاء الجلسة")}
              </button>
            </>
          )}
        </div>
      )}
      {!summary && (!intro || !!sets.length) && (
        <div className="sticky">
          {stage === "rest" && !next ? (
            <button className="dangerText wide" onClick={() => stop(true)}>
              {t(discomfort)}
            </button>
          ) : (
            controls
          )}
        </div>
      )}
      {summary && (
        <>
          {draft && (
            <p>
              {t(
                "Séance interrompue. Vérifiez les séries récupérées.|Interrupted workout. Check the recovered sets.|انقطعت الجلسة. تحقق من المجموعات المستعادة.",
              )}
            </p>
          )}
          {pain && (
            <p role="alert" className="dangerText">
              {t(safety)}
            </p>
          )}
          <strong>
            {completedSets.length}{" "}
            {t(
              completedSets.length === 1
                ? "série|set|مجموعة"
                : "séries|sets|مجموعات",
            )}{" "}
            · {sets.reduce((n, s) => n + s.reps, 0)}{" "}
            {t("répétitions|reps|تكرارات")} · {seconds} {t("s|s|ث")}
          </strong>
          {sets.some((s) => s.seconds) && (
            <p>
              {sets.reduce((n, s) => n + (s.seconds || 0), 0)}{" "}
              {t("secondes de maintien|seconds held|ثوانٍ من الثبات")}
            </p>
          )}
          {returnTo && (
            <button className="soft" disabled={saving} onClick={resumeWorkout}>
              {t("Revenir à la séance|Back to workout|العودة إلى الجلسة")}
            </button>
          )}
          {!completedSets.length && !pain && (
            <p>
              {t(
                "Aucune répétition à enregistrer.|No reps to save yet.|لا توجد تكرارات للحفظ.",
              )}
            </p>
          )}
          {sets.map((s, i) => (
            <label className="row" key={i}>
              {t(exercise(s.exercise).name)}{" "}
              {s.load ? " · " + s.load + " kg" : ""} ·{" "}
              {s.seconds !== undefined
                ? t("secondes|seconds|ثوانٍ")
                : t("répétitions|reps|تكرارات")}
              <input
                className="quantity"
                type="number"
                value={(s.seconds ?? s.reps) || ""}
                onChange={(e) =>
                  record(
                    sets.map((a, j) =>
                      i === j
                        ? {
                            ...a,
                            [s.seconds !== undefined ? "seconds" : "reps"]:
                              Math.max(
                                0,
                                Math.min(500, Math.round(+e.target.value)),
                              ),
                          }
                        : a,
                    ),
                  )
                }
              />
            </label>
          ))}
          {observations.map((s) => (
            <p key={s}>{t(cues[s as keyof typeof cues])}</p>
          ))}
          {!!sets.length && (
            <details>
              <summary>
                {t("Évaluer chaque exercice|Rate each exercise|تقييم كل تمرين")}
              </summary>
              {[...new Set(sets.map((s) => s.exercise))].map((k) => (
                <label key={k}>
                  {t(exercise(k).name)}
                  <select
                    value={ratings[k] || ""}
                    onChange={(e) => {
                      const v = { ...ratings };
                      if (e.target.value)
                        v[k] = e.target.value as "easy" | "ok" | "hard";
                      else delete v[k];
                      review(v);
                    }}
                  >
                    <option value="">—</option>
                    <option value="easy">{t("Facile|Easy|سهل")}</option>
                    <option value="ok">{t("Adapté|Just right|مناسب")}</option>
                    <option value="hard">{t("Difficile|Difficult|صعب")}</option>
                  </select>
                </label>
              ))}
            </details>
          )}
          <label>
            {t("Difficulté|Difficulty|الصعوبة")}
            <select
              value={difficulty}
              onChange={(e) => rate(e.target.value as Workout["difficulty"])}
            >
              {["unsure", "easy", "ok", "hard"].map((k, i) => (
                <option key={k} value={k}>
                  {t(
                    [
                      "Incertain|Unsure|غير متأكد",
                      "Facile|Easy|سهل",
                      "Adaptée|Just right|مناسب",
                      "Difficile|Difficult|صعب",
                    ][i],
                  )}
                </option>
              ))}
            </select>
          </label>
          <label className="choice">
            <input
              type="checkbox"
              checked={tired}
              onChange={() => fatigue(!tired)}
            />
            {t("Fatigue importante|Significant fatigue|تعب شديد")}
          </label>
          <label className="choice">
            <input
              type="checkbox"
              checked={pain}
              onChange={() => hurt(!pain)}
            />
            {t(discomfort)}
          </label>

          {(pain || tired || ["hard", "unsure"].includes(difficulty)) && (
            <p>
              {t(
                "Les prochaines séries seront allégées.|The next sets will be lighter.|المجموعات القادمة أخف.",
              )}
            </p>
          )}
          <div className="sticky endChoices">
            {(completedSets.length > 0 || pain) && (
              <button
                className="primary"
                disabled={saving}
                onClick={async () => {
                  if (saving) return;
                  setSaving(true);
                  if (
                    await save({
                      ...data,
                      workouts: [
                        ...data.workouts,
                        { ...log, sets: completedSets },
                      ],
                    })
                  )
                    saved(date);
                  else setSaving(false);
                }}
              >
                <CheckCircle2 />
                {t("Enregistrer la séance|Save workout|حفظ الجلسة")}
              </button>
            )}
            <button
              className="dangerText"
              disabled={saving}
              onClick={() => askDiscard(true)}
            >
              {t("Quitter sans enregistrer|Discard workout|الخروج دون حفظ")}
            </button>
          </div>
          {discard && (
            <Modal
              title={t(
                "Quitter sans enregistrer ?|Discard workout?|الخروج دون حفظ؟",
              )}
              close={() => askDiscard(false)}
            >
              <p>
                {t(
                  "Cette séance ne sera pas enregistrée dans le calendrier.|This workout will not be saved to your calendar.|لن يتم حفظ هذه الجلسة في التقويم.",
                )}
              </p>
              <button className="primary" onClick={() => askDiscard(false)}>
                {t("Annuler|Cancel|إلغاء")}
              </button>
              <button className="danger" onClick={close}>
                {t("Oui, quitter|Yes, discard|نعم، خروج")}
              </button>
            </Modal>
          )}
        </>
      )}
    </Modal>
  );
}
