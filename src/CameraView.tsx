import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  SwitchCamera,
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
import { curl, type Observation, type Tracking } from "./movement";
import { PoseGuide, LiveSkeleton, startHints } from "./PoseGuide";
import { Modal, privacy, safety, useApp } from "./ui";
export const guideNote =
  "Pour voir tout le corps de près, placez le téléphone à hauteur des hanches, verticalement pour les exercices debout ou à l’horizontale au sol. Essayez la caméra arrière. Imitez le dessin. Le vert indique que la position de départ est détectée. Il ne garantit pas la qualité du geste.|For a close full-body view, set the phone at hip height, upright for standing exercises or sideways for floor exercises. Try the rear camera. Match the diagram. Green means the starting pose was detected. It cannot confirm your form.|لإظهار الجسم بالكامل، ضع الهاتف بمستوى الورك، عموديًا للوقوف وأفقيًا للتمارين الأرضية. جرّب الكاميرا الخلفية. اتبع الرسم. الأخضر يشير إلى اكتشاف وضع البداية ولا يضمن صحة الحركة.";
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
export function CameraView(props: Props) {
  const { p, t } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const [expanded, expand] = useState(
    () => matchMedia("(max-width: 880px), (pointer:coarse)").matches,
  );
  const { lens, onLensChange } = props;
  const stage = useRef<HTMLDivElement>(null);
  const [sourceRatio, setSourceRatio] = useState(4 / 3);
  // Keep the entire camera UI together in fullscreen. Using video fullscreen
  // alone would hide the pose diagram and the controls on mobile.
  useLayoutEffect(() => {
    const el = stage.current;
    if (
      !expanded ||
      !el ||
      !el.requestFullscreen ||
      !document.fullscreenEnabled ||
      document.fullscreenElement ||
      !navigator.userActivation?.isActive
    )
      return;
    void el.requestFullscreen({ navigationUI: "hide" }).catch(() => {
      // Some mobile browsers allow only the viewport-sized inline preview.
    });
    return () => {
      if (document.fullscreenElement === el)
        void document.exitFullscreen().catch(() => {});
    };
  }, [expanded]);
  const [multiple, devices] = useState(false);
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
              if (active)
                devices(list.filter((d) => d.kind === "videoinput").length > 1);
            })
            .catch(() => {});
      },
    );
    return () => {
      active = false;
      stop();
    };
  }, [lens, props.range, p.range, props.config]);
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
  const cue = props.framingOnly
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
  return (
    <div
      ref={stage}
      className={expanded ? "cameraStage expanded" : "cameraStage"}
      data-state={status}
    >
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
            <div className="cameraTools">
              <button
                className="expandCamera"
                onClick={() => expand(!expanded)}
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
                  onClick={() =>
                    onLensChange(lens === "user" ? "environment" : "user")
                  }
                  aria-label={t(
                    "Changer de caméra|Switch camera|تبديل الكاميرا",
                  )}
                >
                  <SwitchCamera />
                  {t("Changer|Switch|تبديل")}
                </button>
              )}
            </div>
          </div>
          <div className="cameraPrompt">
            {!props.framingOnly && (
              <PoseGuide
                pose={pose}
                label={hint}
                seated={p.limits.includes("seated")}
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

  const allowed =
    !p.limits.some((l) => ["arm", "back", "balance"].includes(l)) &&
    !p.avoid.includes("curl");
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
          <strong>{t(allowed ? guidance.arms : guidance.armVisible)}</strong>
          <p>
            {t(
              allowed
                ? "Sans haltères, pliez les deux coudes puis redescendez les bras à votre rythme. Ce test n’est pas enregistré.|Without weights, bend both elbows and lower your arms at your own pace. This test is not saved.|دون أوزان، اثن المرفقين ثم أنزل ذراعيك على مهلك. لا يُحفظ الاختبار."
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
            config={curl}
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
                      ? startHints.curl
                      : guidance[r.cue as keyof typeof guidance] ||
                        guidance.ready
                    : r.cue === "return"
                      ? "Redescendez lentement.|Lower slowly.|اخفض ببطء."
                      : r.cue === "partial"
                        ? "Mouvement partiel, non compté.|Partial movement, not counted.|حركة جزئية لم تُحسب."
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
