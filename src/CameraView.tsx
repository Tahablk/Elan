import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  SwitchCamera,
  Aperture,
  ChevronDown,
  Pause,
  Maximize2,
  Minimize2,
  Video,
  CheckCircle2,
  RotateCcw,
  Square,
} from "lucide-react";
import {
  track,
  type CameraError,
  type Lens,
  type CameraStatus,
} from "./camera";
import { eligible } from "./library";
import { curl, type Observation, type Tracking } from "./movement";
import { PoseGuide, LiveSkeleton, startHints } from "./PoseGuide";
import { Modal, privacy, safety, useApp } from "./ui";
export const guideNote =
  "Pour voir tout le corps de près, placez le téléphone à hauteur des hanches, verticalement pour les exercices debout ou à l’horizontale au sol. Touchez Changer pour la caméra arrière. Choisissez 0,5× si proposé. Imitez le dessin. Le vert indique que la position de départ est détectée. Il ne garantit pas la qualité du geste.|For a close full-body view, set the phone at hip height, upright for standing exercises or sideways for floor exercises. Switch to the rear camera. Select 0.5× if listed. Match the diagram. Green means the starting pose was detected. It cannot confirm your form.|لإظهار الجسم بالكامل، ضع الهاتف بمستوى الورك، عموديًا للوقوف وأفقيًا للتمارين الأرضية. اختر الكاميرا الخلفية وعدسة 0.5× إن ظهرت. اتبع الرسم. الأخضر يشير إلى اكتشاف وضع البداية ولا يضمن صحة الحركة.";
export const guidance = {
  position:
    "Reprenez la position du dessin.|Match the starting diagram.|اتخذ وضعية البداية كما في الرسم.",
  permission:
    "Autorisez la caméra dans le navigateur.|Allow camera access in the browser.|اسمح للمتصفح باستخدام الكاميرا.",
  loading:
    "Chargement du suivi sur votre appareil…|Loading tracking on your device…|جارٍ تحميل التتبع على جهازك…",
  ready:
    "Gardez la position de départ.|Hold the starting position.|اثبت في وضع البداية.",
  arms: "De face ou de profil, gardez les épaules, les coudes et les mains visibles. Commencez bras baissés.|Face the camera or turn sideways. Keep shoulders, elbows and hands visible. Start with arms down.|واجه الكاميرا أو قف جانبياً وأظهر الكتفين والمرفقين واليدين. ابدأ بذراعين ممدودتين للأسفل.",
  lower:
    "Commencez les bras le long du corps.|Start with your arms at your sides.|ابدأ بذراعيك بجانب الجسم.",
  frame:
    "Placez-vous dans le cadre, avec la lumière devant vous.|Move into frame with light in front of you.|ادخل في إطار الكاميرا مع إضاءة أمامك.",
  alone:
    "Plusieurs personnes détectées. Restez seul dans le cadre.|More than one person detected. Keep only yourself in view.|تم رصد أكثر من شخص. ابق وحدك في الإطار.",
  nearer: "Rapprochez-vous un peu.|Move a little closer.|اقترب قليلاً.",
  farther: "Reculez un peu.|Move a little farther away.|ابتعد قليلاً.",
  armVisible:
    "Gardez épaule, coude et main visibles.|Keep your shoulder, elbow and hand visible.|أظهر الكتف والمرفق واليد.",
  legVisible:
    "Montrez la hanche, le genou et la cheville du côté de la caméra.|Show your near hip, knee and ankle.|أظهر الورك والركبة والكاحل الأقرب للكاميرا.",
  bodyVisible:
    "Gardez les épaules et les hanches visibles.|Keep shoulders and hips in view.|أظهر الكتفين والوركين.",
  side: "Placez la caméra de profil à hauteur de hanche. Cadrez tout le corps.|Side view, camera at hip height. Keep your whole body in frame.|ضع الكاميرا جانبياً بارتفاع الورك وأظهر كامل الجسم.",
  front:
    "Face à la caméra, cadrez tout le corps.|Face the camera with your full body visible.|واجه الكاميرا وأظهر جسمك بالكامل.",
  lost: "Caméra déconnectée. Réessayez ou passez en mode manuel.|Camera disconnected. Retry or use manual mode.|انقطع اتصال الكاميرا. أعد المحاولة أو استخدم الوضع اليدوي.",
  denied:
    "Accès refusé. Autorisez la caméra dans les paramètres du site et de votre appareil.|Access denied. Allow the camera in your site and device settings.|تم رفض الوصول. اسمح بالكاميرا في إعدادات الموقع والجهاز.",
  insecure:
    "Ouvrez le site en HTTPS ou sur localhost pour utiliser la caméra.|Open the site over HTTPS or on localhost to use the camera.|افتح الموقع عبر HTTPS أو localhost لاستخدام الكاميرا.",
  missing:
    "Aucune caméra disponible dans ce navigateur.|No camera available in this browser.|لا توجد كاميرا متاحة لهذا المتصفح.",
  busy: "Caméra occupée. Fermez les autres applications qui l’utilisent.|Camera busy. Close other apps using it.|الكاميرا مشغولة. أغلق التطبيقات الأخرى التي تستخدمها.",
  model:
    "Impossible de charger le suivi. Vérifiez la connexion et réessayez.|Tracking unavailable. Check your connection and retry.|تعذر تشغيل التتبع. تحقق من الاتصال وأعد المحاولة.",
};
type Props = {
  range?: number;
  startExpanded?: boolean;
  onExpand?: (expanded: boolean) => void;
  lens: Lens;
  onLensChange: (lens: Lens) => void;
  config: Tracking;
  onFrame: (r: Observation) => void;
  onError: (e: CameraError) => void;
  onStatus: (s: CameraStatus) => void;
  overlay: boolean;
  counter: string;
  cue: string;
  onStop: () => void;
  onPause?: () => void;
  onFinish?: () => void;
  canFinish?: boolean;
  onReset?: () => void;
  timed?: boolean;
  framingOnly?: boolean;
};
const chosenLenses: Partial<Record<Lens, string>> = {};
export function CameraView(props: Props) {
  const { p, t } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const [expanded, setExpanded] = useState(props.startExpanded ?? false);
  const preference = props.onExpand;
  const { lens, onLensChange } = props;
  const stage = useRef<HTMLDivElement>(null);
  const [sourceRatio, setSourceRatio] = useState(4 / 3);
  // Keep one live video and counter. The whole stage can fill the viewport
  // even where native fullscreen is restricted to video playback.
  useLayoutEffect(() => {
    const el = stage.current;
    if (!el || !expanded) return;
    const dialog = el.closest("dialog");
    let entered = false;
    const minimize = () => {
      setExpanded(false);
      preference?.(false);
    };
    const cancel = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      minimize();
    };
    const sync = () => {
      if (document.fullscreenElement === el) entered = true;
      else if (entered) minimize();
    };
    dialog?.addEventListener("cancel", cancel);
    document.addEventListener("fullscreenchange", sync);
    if (
      document.fullscreenEnabled &&
      el.requestFullscreen &&
      !document.fullscreenElement &&
      navigator.userActivation?.isActive
    ) {
      void el.requestFullscreen({ navigationUI: "hide" }).catch(() => {
        /* viewport fallback */
      });
    }
    return () => {
      dialog?.removeEventListener("cancel", cancel);
      document.removeEventListener("fullscreenchange", sync);
      if (document.fullscreenElement === el)
        void document.exitFullscreen().catch(() => {});
    };
  }, [expanded, preference]);
  const [cameras, devices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, selectCamera] = useState(chosenLenses[lens] ?? "");
  const multiple = cameras.length > 1;
  const lenses = cameras.filter((c) => c.deviceId);
  const [frame, setFrame] = useState<Observation>();
  const handlers = useRef(props);
  useEffect(() => {
    handlers.current = props;
  });
  useEffect(() => {
    let active = true;
    setFrame(undefined);
    const stop = track(
      video.current!,
      props.config,
      props.range ?? p.range,
      (frame) => {
        setFrame(frame);
        handlers.current.onFrame(frame);
      },
      (reason) => handlers.current.onError(reason),
      lens,
      (status) => {
        handlers.current.onStatus(status);
        if (status === "loading")
          navigator.mediaDevices
            .enumerateDevices?.()
            .then((list) => {
              if (active) devices(list.filter((d) => d.kind === "videoinput"));
            })
            .catch(() => {});
      },
      deviceId,
    );
    return () => {
      active = false;
      stop();
    };
  }, [lens, deviceId, props.range, p.range, props.config]);
  const calibrated = frame?.calibrated;
  const pose = props.config.pose;
  const ready = !!frame?.atStart && !props.framingOnly;
  const status = ready
    ? "ready"
    : calibrated && !props.framingOnly
      ? "moving"
      : "setup";
  const hint = t(startHints[pose]);
  const view = t(
    props.config.view === "side"
      ? "De profil|Side view|من الجانب"
      : props.config.view === "front"
        ? "De face|Face camera|من الأمام"
        : "Face ou profil|Front or side|أمام أو جانب",
  );
  const label = ready
    ? t("Départ OK|In position|وضع البداية")
    : status === "moving"
      ? t(
          frame?.cue === "return"
            ? "Retour|Return|العودة"
            : "En mouvement|Moving|في حركة",
        )
      : view;
  const cue =
    props.config.measure === "heel" && frame?.cue === "legVisible"
      ? t(
          "Montrez le genou, le talon et les orteils de profil.|Show your knee, heel and toes from the side.|أظهر الركبة والكعب والأصابع من الجانب.",
        )
      : props.framingOnly
        ? t(guidance.armVisible)
        : frame?.cue === "position"
          ? hint
          : ready && pose === "hang"
            ? t(
                "Gardez les pieds au sol.|Keep feet on the floor.|أبق قدميك على الأرض.",
              )
            : props.cue;
  const progress = calibrated && pose !== "hang" && !props.framingOnly && (
    <div className="motionBar" aria-hidden="true">
      <div style={{ width: 100 * frame.progress + "%" }} />
    </div>
  );
  const toggleLabel = t(
    expanded ? "Réduire|Minimize|تصغير" : "Plein écran|Full screen|ملء الشاشة",
  );
  const tools = (
    <div className="cameraTools">
      <button
        className="expandCamera"
        aria-pressed={expanded}
        onClick={() => {
          preference?.(!expanded);
          setExpanded(!expanded);
        }}
        aria-label={t(
          expanded
            ? "Réduire la caméra|Minimize camera|تصغير الكاميرا"
            : "Plein écran|Full screen|ملء الشاشة",
        )}
      >
        {expanded ? <Minimize2 /> : <Maximize2 />}
        {toggleLabel}
      </button>
      {multiple && (
        <button
          className="switchCamera"
          onClick={() => {
            selectCamera(
              chosenLenses[lens === "user" ? "environment" : "user"] ?? "",
            );
            onLensChange(lens === "user" ? "environment" : "user");
          }}
          aria-label={t("Changer de caméra|Switch camera|تبديل الكاميرا")}
        >
          <SwitchCamera />
          {t("Changer|Switch|تبديل")}
        </button>
      )}
    </div>
  );
  const lensPicker = lenses.length >= 2 && (
    <div className="lensControl">
      <Aperture size={21} aria-hidden="true" />
      <ChevronDown size={16} aria-hidden="true" />
      <select
        className="lensPicker"
        aria-label={t("Objectif|Camera lens|عدسة الكاميرا")}
        value={deviceId}
        onChange={(e) => {
          const id = e.target.value;
          const label = lenses.find((d) => d.deviceId === id)?.label ?? "";
          const facing = /front|avant|selfie|vorder|أمامية/i.test(label)
            ? "user"
            : /back|rear|arrière|hinten|rück|خلفية|ultra[ -]?wide/i.test(label)
              ? "environment"
              : lens;
          chosenLenses[facing] = id;
          selectCamera(id);
          if (facing !== lens) onLensChange(facing);
        }}
      >
        <option value="">{t("Objectif auto|Auto lens|عدسة تلقائية")}</option>
        {lenses.map((device, i) => (
          <option key={device.deviceId} value={device.deviceId}>
            {device.label || t("Caméra|Camera|الكاميرا") + " " + (i + 1)}
          </option>
        ))}
      </select>
    </div>
  );
  return (
    <div
      ref={stage}
      className={expanded ? "cameraStage expanded" : "cameraStage"}
      data-state={status}
    >
      {!expanded && (
        <div className="inlineCameraTools">
          {tools}
          {lensPicker}
        </div>
      )}
      <div
        className="video"
        style={{
          aspectRatio: expanded ? "auto" : String(sourceRatio),
          maxWidth: expanded ? "none" : `min(100%, ${sourceRatio * 60}dvh)`,
        }}
      >
        <video
          autoPlay
          muted
          playsInline
          ref={video}
          onResize={(e) => {
            const el = e.currentTarget;
            if (el.videoHeight && el.videoWidth)
              setSourceRatio(el.videoWidth / el.videoHeight);
          }}
        />
        {props.overlay && frame?.landmarks && (
          <LiveSkeleton frame={frame} ratio={sourceRatio} />
        )}
        <div className="cameraControls">
          <div className="cameraTop">
            <div className="cameraReadout">
              <span className="trackStatus" role="status">
                {ready ? <CheckCircle2 size={20} /> : <Video size={18} />}
                {label}
              </span>
              {expanded && props.counter && (
                <div className="cameraCount">
                  <strong dir="auto">{props.counter}</strong>
                  {props.onPause && !props.timed && (
                    <span>{t("rép.|reps|تكرارات")}</span>
                  )}
                  {progress}
                </div>
              )}
            </div>
            {expanded && tools}
          </div>
          {expanded && lensPicker}
          <div className="cameraPrompt">
            {!props.framingOnly && (
              <PoseGuide
                pose={pose}
                label={hint}
                seated={props.config.seated || p.limits.includes("seated")}
                center={!frame || frame.cue === "frame"}
              />
            )}
            {expanded && (
              <div className="cameraCue" role="status">
                {cue}
              </div>
            )}
          </div>
          {expanded && (
            <div className="cameraActions">
              {props.onPause && (
                <button className="pauseCamera" onClick={props.onPause}>
                  <Pause fill="currentColor" size={20} />
                  {t("Pause|Pause|توقف مؤقت")}
                </button>
              )}
              {props.onFinish && (
                <button
                  className="finishCamera"
                  disabled={!props.canFinish}
                  onClick={props.onFinish}
                >
                  <CheckCircle2 size={21} />
                  {t("Fin de série|Finish set|إنهاء المجموعة")}
                </button>
              )}
              {props.onReset && (
                <button className="resetCamera" onClick={props.onReset}>
                  <RotateCcw size={21} />
                  {t("Remise à zéro|Reset count|تصفير العداد")}
                </button>
              )}
              <button className="danger" onClick={props.onStop}>
                <Square size={18} fill="currentColor" />
                {t("Arrêter|Stop|إيقاف")}
              </button>
            </div>
          )}
          {!expanded && progress}
        </div>
      </div>
    </div>
  );
}
export function CameraCheck({ close }: { close: () => void }) {
  const { t, p, num } = useApp();
  const [lens, setLens] = useState<Lens>("user");
  const [active, set] = useState(false),
    [problem, fail] = useState<CameraError>(),
    [reps, count] = useState(0);
  const [caption, say] = useState<string>(guidance.permission);

  const choices = eligible(p).filter(
    (e) => e.tracking && !e.hard && !e.totalLoad && !e.timed,
  );
  const [selected, select] = useState(
    choices.find((e) => e.id === "curl")?.id ?? choices[0]?.id,
  );
  const movement = choices.find((e) => e.id === selected);
  const config = movement?.tracking ?? curl;
  const allowed = !!movement;
  const [stopped, stop] = useState(false);
  return (
    <Modal
      title={t("Tester la caméra|Test camera|اختبار الكاميرا")}
      close={close}
    >
      {stopped ? (
        <p role="alert" className="dangerText">
          {t(safety)}
        </p>
      ) : !active ? (
        <>
          <p>{t(privacy)}</p>
          {allowed && <p className="guideNote">{t(guideNote)}</p>}
          {movement && (
            <label>
              {t("Mouvement|Movement|الحركة")}
              <select value={selected} onChange={(e) => select(e.target.value)}>
                {choices.map((e) => (
                  <option key={e.id} value={e.id}>
                    {t(e.name)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <strong>
            {t(allowed ? guidance[config.view] : guidance.armVisible)}
          </strong>
          {movement && selected !== "curl" && <p>{t(movement.tip)}</p>}
          <p>
            {t(
              allowed
                ? selected !== "curl"
                  ? "Ce test de caméra n’est pas enregistré.|This camera check is not saved.|لا يُحفظ اختبار الكاميرا."
                  : "Sans haltères, pliez les deux coudes puis redescendez les bras à votre rythme. Ce test n’est pas enregistré.|Without weights, bend both elbows and lower your arms at your own pace. This test is not saved.|دون أوزان، اثن المرفقين ثم أنزل ذراعيك على مهلك. لا يُحفظ الاختبار."
                : "Vérifiez uniquement le cadrage, sans faire d’exercice.|Check framing only, without exercising.|تحقق من الإطار فقط دون تمرين.",
            )}
          </p>
          {problem && <p role="alert">{t(guidance[problem])}</p>}
          <button
            className="primary"
            onClick={() => {
              fail(undefined);
              count(0);
              set(true);
            }}
          >
            <Video />
            {t(
              problem
                ? "Réessayer|Retry|إعادة المحاولة"
                : "Activer la caméra|Enable camera|تشغيل الكاميرا",
            )}
          </button>
          <small>{t(safety)}</small>
        </>
      ) : (
        <>
          <CameraView
            lens={lens}
            onLensChange={setLens}
            config={config}
            framingOnly={!allowed}
            counter={allowed ? num(reps) + " " + t("rép.|reps|تكرارات") : ""}
            cue={t(caption)}
            onStop={close}
            onReset={allowed ? () => count(0) : undefined}
            overlay
            onStatus={(s) => say(guidance[s])}
            onError={(e) => {
              fail(e);
              set(false);
            }}
            onFrame={(r) => {
              if (r.count && allowed) count((n) => n + 1);
              say(
                !allowed && r.joints.length
                  ? "Cadrage vérifié|Framing checked|تم التحقق من الإطار"
                  : !r.calibrated
                    ? r.cue === "position"
                      ? startHints[config.pose]
                      : guidance[r.cue as keyof typeof guidance] ||
                        guidance.ready
                    : r.cue === "return"
                      ? "Revenez lentement.|Return slowly.|عد ببطء."
                      : r.cue === "partial"
                        ? "Mouvement partiel, non compté.|Partial movement, not counted.|حركة جزئية لم تُحسب."
                        : selected !== "curl"
                          ? "À votre rythme.|At your pace.|على مهلك."
                          : "Pliez les coudes puis revenez.|Bend your elbows and return.|اثن المرفقين ثم عد.",
              );
            }}
          />
          <div className="cue" role="status">
            {t(caption)}
          </div>
          {allowed && (
            <div className="counter row">
              <strong>
                {num(reps)} {t("rép.|reps|تكرارات")}
              </strong>
              <button className="soft" onClick={() => count(0)}>
                <RotateCcw />
                {t("Remise à zéro|Reset count|تصفير العداد")}
              </button>
            </div>
          )}
          <div className="row sticky">
            <button className="danger grow" onClick={close}>
              <Square fill="currentColor" />
              {t("Arrêter|Stop|إيقاف")}
            </button>
            <button className="dangerText" onClick={() => stop(true)}>
              {t("Douleur ou vertige|Pain or dizziness|ألم أو دوار")}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}
