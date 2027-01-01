import { useEffect, useRef, useState } from "react";
import { ClipboardCheck, Camera, Check, ChevronRight } from "lucide-react";
import { type CheckResult, week, key } from "./data";
import { muscles, type Region } from "./more";
import {
  eligible,
  exercise,
  plan,
  prescription,
  workingLoad,
  type Exercise,
} from "./library";
import {
  applicableDraft,
  buildProgram,
  canLoad,
  recordCheck,
  testGroups,
  updateDraft,
} from "./assessment";
import { useApp, Modal } from "./ui";
import { Demo } from "./Demo";
import { Bells, Slider, customWeightMax } from "./Controls";
import { CameraView, guidance } from "./CameraView";
import type { Lens } from "./camera";
import { instructionUrl } from "./voice";

export function AssessmentButton({ onApplied }: { onApplied: () => void }) {
  const { data, t, p } = useApp();
  const [open, show] = useState(false);
  const pending =
    !!data.assessmentDraft && Object.keys(data.assessmentDraft).length > 0;
  return (
    <>
      <button className="assessmentLink soft wide" onClick={() => show(true)}>
        <ClipboardCheck />
        <span>
          {t(
            pending
              ? "Reprendre le bilan|Resume assessment|متابعة التقييم"
              : p.routine === "assessed"
                ? "Refaire le bilan|Retake assessment|إعادة التقييم"
                : "Bilan musculaire|Muscle assessment|تقييم العضلات",
          )}
          <small>
            {t(
              "Mon programme personnalisé|My personalized plan|برنامجي الشخصي",
            )}
          </small>
        </span>
        <ChevronRight className="arrow" />
      </button>
      {open && (
        <Assessment
          close={() => show(false)}
          applied={() => {
            show(false);
            onApplied();
          }}
        />
      )}
    </>
  );
}
function Assessment({
  close,
  applied,
}: {
  close: () => void;
  applied: () => void;
}) {
  const { data, p, t, save, settings, fmt } = useApp();
  const allowed = eligible(p);
  const groups = testGroups(allowed);
  const answers = applicableDraft(allowed, data.assessmentDraft ?? {});
  const [current, go] = useState<Region>();
  const [preview, review] = useState(false);
  const [saving, wait] = useState(false);
  const [four, setFour] = useState(
    p.routine !== "assessed" ||
      !p.days.length ||
      ([1, 3, 5, 0].every((d) => p.days.includes(d)) && p.days.length === 4),
  );
  const results = Object.values(answers).filter(Boolean).length;
  const group = groups.find((g) => g.region === current);
  const next = groups.find((g) => !(g.region in answers));
  const proposed = buildProgram(data, answers, four ? [1, 3, 5, 0] : p.days);
  const today = new Date();
  const days = week(today);
  const complete = async (answer: CheckResult | null) => {
    if (!group || saving) return;
    const draft = updateDraft(groups, answers, group.region, answer);
    wait(true);
    const ok = await save({ ...data, assessmentDraft: draft });
    wait(false);
    if (ok) {
      const remaining = groups.find((g) => !(g.region in draft));
      go(remaining?.region);
      review(!remaining && Object.values(draft).some(Boolean));
    }
  };
  useEffect(() => {
    document.querySelector("dialog[open]")?.scrollTo(0, 0);
  }, [current, preview]);
  const title = t(
    preview
      ? "Votre semaine|Your week|أسبوعك"
      : group
        ? muscles[group.region]
        : "Bilan musculaire|Muscle assessment|تقييم العضلات",
  );
  return (
    <Modal locked={saving} title={title} close={close}>
      {preview ? (
        <>
          <p>
            {t(
              "Vos résultats guident les exercices et les répétitions. Vos séances modifiées sont conservées.|Your results guide exercises and reps. Your edited sessions are kept.|تحدد النتائج الحركات والتكرارات. تبقى تعديلات الأيام أولوية.",
            )}
          </p>
          <div className="wrap testOptions">
            <button aria-pressed={four} onClick={() => setFour(true)}>
              {t(
                allowed.some((e) => e.id === "walk")
                  ? "4 jours + 3 marches|4 days + 3 walks|٤ أيام و٣ للمشي"
                  : "4 jours|4 days|٤ أيام",
              )}
            </button>
            {!!p.days.length && (
              <button aria-pressed={!four} onClick={() => setFour(false)}>
                {t("Mes jours|My days|أيامي")}
              </button>
            )}
          </div>
          <small>
            {t(
              "Un jour sans exercice reste libre. Les séances courtes alternent les exercices chaque semaine.|Days with no exercises are left free. Short sessions rotate exercises across weeks.|الأيام الفارغة للراحة. تتناوب التمارين كل أسبوع في الجلسات القصيرة.",
            )}
          </small>
          {days.map((day) => {
            const ids = plan(proposed, day);
            return (
              <div key={key(day)} className="testDay">
                <strong>{fmt(day, { weekday: "long", day: "numeric" })}</strong>
                {!ids.length && <p>{t("Repos|Rest|راحة")}</p>}
                {ids.map((id, i) => {
                  const rx = prescription(proposed, id);
                  const hint = workingLoad(proposed, id);
                  return (
                    <div className="row wrap" key={i}>
                      <span>{t(exercise(id).name)}</span>
                      <b>
                        {id === "walk"
                          ? rx.reps / 60 + " min"
                          : rx.sets +
                            " × " +
                            rx.reps +
                            (exercise(id).timed ? " s" : "")}
                        {hint && !hint.difficult && canLoad(p, exercise(id))
                          ? " · " + hint.last + " kg"
                          : ""}
                      </b>
                    </div>
                  );
                })}
              </div>
            );
          })}
          <small>
            {t(
              "Les charges indiquées sont celles du test, par main. Choisissez votre poids à chaque séance.|Loads shown are per hand from your check. Choose your load each session.|الأوزان المعروضة من الاختبار لكل يد. اختر الوزن عند كل جلسة.",
            )}
          </small>
          <button
            className="primary"
            disabled={saving || !results}
            onClick={async () => {
              wait(true);
              if (await save(proposed)) applied();
              else wait(false);
            }}
          >
            {t("Activer mon programme|Activate my plan|تفعيل برنامجي")}
          </button>
          <button disabled={saving} onClick={() => review(false)}>
            {t("Revoir les résultats|Review results|مراجعة النتائج")}
          </button>
        </>
      ) : group ? (
        <Step
          key={group.region}
          choices={group.choices}
          prior={answers[group.region]}
          complete={complete}
          busy={saving}
          back={() => go(undefined)}
          current={groups.indexOf(group) + 1}
          total={groups.length}
        />
      ) : (
        <>
          {p.routine === "assessed" && (
            <strong>
              {t("Programme actif|Active plan|البرنامج النشط")} ·{" "}
              {p.testedExercises?.length} {t("mouvements|movements|حركات")}
            </strong>
          )}
          <p>
            {t(
              "Essayez un mouvement par zone, avec ou sans poids. Faites quelques répétitions faciles, sans chercher votre maximum. Arrêtez en cas de douleur ou de vertige.|Try one movement per area, with or without weights. Do a few easy reps, staying below your maximum. Stop for pain or dizziness.|جرّب حركة لكل منطقة مع وزن أو بدونه. قم بتكرارات سهلة دون بلوغ الحد الأقصى. توقف عند الألم أو الدوار.",
            )}
          </p>
          <small>
            {t(
              "Chaque réponse est enregistrée. Reposez-vous entre les tests ou reprenez un autre jour. Seuls les mouvements compatibles sont proposés.|Each answer is saved. Rest between tests or resume another day. Only compatible movements appear.|تُحفظ كل إجابة. استرح بين الاختبارات أو أكمل في يوم آخر. تظهر الحركات المناسبة فقط.",
            )}
          </small>
          <button
            className="link"
            onClick={() => {
              close();
              settings();
            }}
          >
            {t(
              "Vérifier mon matériel et mes limites|Check equipment and limitations|مراجعة المعدات والقيود",
            )}
          </button>
          {!groups.length ? (
            <p>
              {t(
                "Aucun test compatible.|No compatible checks.|لا اختبارات مناسبة.",
              )}
            </p>
          ) : (
            <>
              <strong>
                {results} / {groups.length}{" "}
                {t("zones testées|areas checked|مناطق تم اختبارها")}
              </strong>
              {next && (
                <button className="primary" onClick={() => go(next.region)}>
                  {t(
                    Object.keys(answers).length
                      ? "Continuer le bilan|Continue assessment|متابعة التقييم"
                      : "Commencer le bilan|Start assessment|بدء التقييم",
                  )}
                </button>
              )}
              {results > 0 && (
                <button className="soft" onClick={() => review(true)}>
                  {t("Créer mon programme|Create my plan|إنشاء برنامجي")}
                </button>
              )}
              <div className="testList">
                {groups.map((g) => {
                  const a = answers[g.region];
                  return (
                    <button key={g.region} onClick={() => go(g.region)}>
                      <span>
                        {t(muscles[g.region])}
                        <small>
                          {t((a ? exercise(a.exercise) : g.choices[0]).name)}
                        </small>
                      </span>
                      {a ? (
                        <b>
                          {a.reps}{" "}
                          {a.load
                            ? "× " + a.load + " kg"
                            : t("rép.|reps|تكرارات")}{" "}
                          <Check size={17} />
                        </b>
                      ) : a === null ? (
                        <small>{t("Passé|Skipped|تم التخطي")}</small>
                      ) : (
                        <ChevronRight className="arrow" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {p.routine === "assessed" && (
            <button
              className="soft"
              onClick={async () => {
                if (
                  await save({ ...data, profile: { ...p, routine: "custom" } })
                )
                  applied();
              }}
            >
              {t(
                "Revenir au planning libre|Switch to custom schedule|العودة للجدول العادي",
              )}
            </button>
          )}
        </>
      )}
    </Modal>
  );
}

function Step({
  choices,
  prior,
  current,
  total,
  complete,
  back,
  busy,
}: {
  choices: Exercise[];
  prior?: CheckResult | null;
  current: number;
  total: number;
  complete: (a: CheckResult | null) => Promise<void>;
  back: () => void;
  busy: boolean;
}) {
  const { p, t, data } = useApp();
  const [id, choose] = useState(prior?.exercise ?? choices[0].id);
  const ex = exercise(id);
  const weighted = !!canLoad(p, ex);
  const [load, weight] = useState(weighted ? (prior?.load ?? 0) : 0);
  const [reps, count] = useState(prior?.reps ?? 0);
  const [effort, rate] = useState<CheckResult["effort"] | undefined>(
    prior?.effort,
  );
  const [camera, track] = useState(false);
  const [lens, switchTo] = useState<Lens>("user");
  const [status, cue] = useState<string>(guidance.ready);
  const audio = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (!camera) return;
    const pause = () => {
      if (document.hidden) track(false);
    };
    document.addEventListener("visibilitychange", pause);
    return () => document.removeEventListener("visibilitychange", pause);
  }, [camera]);
  return (
    <>
      <div className="row">
        <small>
          {current} / {total}
        </small>
        <progress value={current} max={total} />
      </div>
      {choices.length > 1 ? (
        <select
          aria-label={t("Mouvement|Movement|الحركة")}
          disabled={camera}
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            count(0);
            weight(0);
            rate(undefined);
            cue(guidance.ready);
          }}
        >
          {choices.map((e) => (
            <option key={e.id} value={e.id}>
              {t(e.name)}
            </option>
          ))}
        </select>
      ) : (
        <h3>{t(ex.name)}</h3>
      )}
      {camera && ex.tracking ? (
        <>
          <CameraView
            config={ex.tracking}
            overlay
            lens={lens}
            onLensChange={switchTo}
            counter={reps + " / 15"}
            cue={t(status)}
            onStop={() => track(false)}
            onFinish={() => track(false)}
            canFinish={reps > 0}
            onStatus={(s) => cue(guidance[s])}
            onError={(e) => {
              cue(guidance[e]);
              track(false);
            }}
            onFrame={(frame) => {
              if (frame.count) {
                count(Math.min(15, reps + 1));
                if (reps >= 14) track(false);
              }
              cue(
                frame.cue in guidance
                  ? guidance[frame.cue as keyof typeof guidance]
                  : "À votre rythme|At your pace|على مهلك",
              );
            }}
          />
          <button className="primary" onClick={() => track(false)}>
            {t("Terminer le comptage|Finish counting|إنهاء العد")}
          </button>
        </>
      ) : (
        <>
          <Demo id={id} weighted={load > 0} />
          <p>{t(ex.tip)}</p>
          <audio
            className="testAudio"
            key={id}
            ref={audio}
            controls
            preload="none"
            src={instructionUrl(p.voice, id)}
          />
          {weighted && (
            <>
              <button
                className="testLoad"
                aria-pressed={!load}
                onClick={() => weight(0)}
              >
                {t("Sans poids|Without weights|دون أوزان")}
              </button>
              <Bells selected={[load]} choose={weight} options={p.weights} />
              <Slider
                label={t(
                  "Charge par main (kg)|Load per hand (kg)|الوزن لكل يد (كغ)",
                )}
                min={0}
                step={0.1}
                value={load}
                change={weight}
                max={Math.max(customWeightMax, ...p.weights)}
                unit="kg"
              />
            </>
          )}
          {ex.tracking && (
            <>
              <small>{t(guidance[ex.tracking.view])}</small>
              <button
                className="soft"
                onClick={() => {
                  audio.current?.pause();
                  count(0);
                  cue(guidance.permission);
                  track(true);
                }}
              >
                <Camera />
                {t("Compter avec la caméra|Count with camera|عد بالكاميرا")}
              </button>
              {status !== guidance.ready && (
                <small role="status">{t(status)}</small>
              )}
            </>
          )}
          <Slider
            label={t(
              "Répétitions effectuées|Completed reps|التكرارات المكتملة",
            )}
            value={reps}
            change={count}
            max={15}
          />
          <strong>
            {t("Comment était l’effort ?|How did it feel?|كيف كان الجهد؟")}
          </strong>
          <div className="wrap testOptions">
            {(["easy", "ok", "hard"] as const).map((value, i) => (
              <button
                key={value}
                aria-pressed={effort === value}
                onClick={() => rate(value)}
              >
                {t(
                  [
                    "Facile|Easy|سهل",
                    "Adapté|Comfortable|مناسب",
                    "Difficile|Difficult|صعب",
                  ][i],
                )}
              </button>
            ))}
          </div>
          <button
            className="primary"
            disabled={busy || !effort || !reps}
            onClick={() =>
              effort &&
              complete(recordCheck(data, id, weighted ? load : 0, reps, effort))
            }
          >
            {t("Enregistrer et continuer|Save and continue|حفظ ومتابعة")}
          </button>
          <button
            className="danger"
            disabled={busy}
            onClick={() => complete(null)}
          >
            {t("Passer cet exercice|Skip exercise|تخطي التمرين")}
          </button>
          <button disabled={busy} onClick={back}>
            {t("Retour au bilan|Back to assessment|العودة للتقييم")}
          </button>
        </>
      )}
    </>
  );
}
