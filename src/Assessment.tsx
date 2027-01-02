import { useEffect, useRef, useState } from "react";
import { ClipboardCheck, Camera, Check, ChevronRight } from "lucide-react";
import { type CheckResult, teen, older, week, key } from "./data";
import { muscles, type Region } from "./more";
import {
  profileNote,
  loadNote,
  eligible,
  exercise,
  plan,
  prescription,
  workingLoad,
  type Exercise,
} from "./library";
import {
  checkRegion,
  applicableDraft,
  buildProgram,
  canLoad,
  recordCheck,
  testGroups,
  saveAnswer,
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
              "Tester tout le corps et créer mon programme|Test the whole body and create my plan|اختبار الجسم بالكامل وإنشاء برنامجي",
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
export function Assessment({
  single,
  close,
  applied,
}: {
  single?: Region;
  close: () => void;
  applied: () => void;
}) {
  const { data, p, t, save, settings, fmt } = useApp();
  const allowed = eligible(p);
  const groups = testGroups(allowed);
  const answers = applicableDraft(allowed, data.assessmentDraft ?? {});
  const [current, go] = useState<Region | undefined>(single);
  const [preview, review] = useState(false);
  const [saving, wait] = useState(false);
  const [four, setFour] = useState(
    teen(p) ||
      p.routine !== "assessed" ||
      !p.days.length ||
      ([1, 3, 5, 0].every((d) => p.days.includes(d)) && p.days.length === 4),
  );
  const results = Object.values(answers).filter(Boolean).length;
  const group = groups.find((g) => g.region === current);
  const next = groups.find((g) => !(g.region in answers));
  const three = teen(p) || (older(p) && !p.experience);
  const proposed = buildProgram(
    data,
    answers,
    four ? (three ? [1, 3, 5] : [1, 3, 5, 0]) : p.days,
  );
  const today = new Date();
  const days = week(today);
  const complete = async (answer: CheckResult | null) => {
    if (!group || saving) return;
    const updated = saveAnswer(data, group.region, answer);
    const draft = updated.assessmentDraft!;
    wait(true);
    const ok = await save(updated);
    wait(false);
    if (ok) {
      if (single) return applied();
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
                three
                  ? "3 jours|3 days|٣ أيام"
                  : allowed.some((e) => e.id === "walk")
                    ? "4 jours + 3 marches|4 days + 3 walks|٤ أيام و٣ للمشي"
                    : "4 jours|4 days|٤ أيام",
              )}
            </button>
            {!!p.days.length && !teen(p) && (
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
              "Haltères par main, machines en charge totale. Choisissez votre poids à chaque séance.|Dumbbells are per hand. Machines show total load. Choose your load each session.|الأثقال لكل يد والأجهزة بالوزن الكلي. اختر الوزن عند كل جلسة.",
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
          single={single}
          choices={group.choices}
          prior={single ? undefined : answers[group.region]}
          complete={complete}
          busy={saving}
          back={single ? close : () => go(undefined)}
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
          <small>{t(profileNote(p))}</small>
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
          {groups.length < Object.keys(muscles).length && (
            <small>
              {t(
                "Zones sans mouvement compatible|Areas without a compatible exercise|مناطق بلا تمرين متوافق",
              )}{" "}
              ·{" "}
              {Object.entries(muscles)
                .filter(([id]) => !groups.some((g) => g.region === id))
                .map(([, name]) => t(name))
                .join(" · ")}
            </small>
          )}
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
  single,
  choices,
  prior,
  current,
  total,
  complete,
  back,
  busy,
}: {
  single?: Region;
  choices: Exercise[];
  prior?: CheckResult | null;
  current: number;
  total: number;
  complete: (a: CheckResult | null) => Promise<void>;
  back: () => void;
  busy: boolean;
}) {
  const { p, t, data } = useApp();
  const [id, choose] = useState(() => {
    if (prior) return prior.exercise;
    if (single) {
      const last = data.checks?.filter((c) => checkRegion(c) === single).at(-1);
      if (last && choices.some((e) => e.id === last.exercise))
        return last.exercise;
      return choices.find((e) => e.tracking)?.id ?? choices[0].id;
    }
    return choices[0].id;
  });
  const [manual, write] = useState(false);
  const ex = exercise(id);
  const weighted = !!canLoad(p, ex);
  const [load, weight] = useState(weighted ? (prior?.load ?? 0) : 0);
  const [reps, count] = useState(prior?.reps ?? 0);
  const [effort, rate] = useState<CheckResult["effort"] | undefined>(
    prior?.effort,
  );
  const maxLoad = ex.totalLoad ? 150 : Math.max(customWeightMax, ...p.weights);
  const invalid =
    load < 0 ||
    load > maxLoad ||
    reps < 0 ||
    reps > 15 ||
    !Number.isInteger(reps);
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
      {single ? (
        <strong>
          {t("Choisissez votre exercice|Choose your exercise|اختر تمرينك")}
        </strong>
      ) : (
        <div className="row">
          <small>
            {current} / {total}
          </small>
          <progress value={current} max={total} />
        </div>
      )}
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
              {e.tracking ? t(" · caméra| · camera| · كاميرا") : ""}
            </option>
          ))}
        </select>
      ) : (
        <h3>{t(ex.name)}</h3>
      )}
      {!camera && (
        <>
          <div className="testModes">
            <button aria-pressed={!manual} onClick={() => write(false)}>
              {t("Voir le geste|See movement|عرض الحركة")}
            </button>
            <button aria-pressed={manual} onClick={() => write(true)}>
              {t("Saisie manuelle|Manual entry|إدخال يدوي")}
            </button>
          </div>
          {single && (
            <small>
              {t(profileNote(p))}{" "}
              {t(
                "Restez à l’aise, sans chercher votre maximum.|Stay comfortable and avoid maximal effort.|تمرّن براحة دون بذل أقصى جهد.",
              )}
            </small>
          )}
        </>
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
          {!manual && (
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
            </>
          )}
          {!manual && ex.tracking && (
            <>
              <small>{t(guidance[ex.tracking.view])}</small>
              <button
                className="primary"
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
          {!manual && !ex.tracking && (
            <small>
              {t(
                "Comptage manuel pour cet exercice. Les exercices avec caméra sont indiqués dans la liste.|Count this exercise manually. Camera exercises are marked in the list.|عد هذا التمرين يدوياً. تظهر تمارين الكاميرا في القائمة.",
              )}
            </small>
          )}
          {loadNote(ex) && <small>{t(loadNote(ex)!)}</small>}
          {!manual && weighted && (
            <>
              {!ex.totalLoad && (
                <>
                  <button
                    className="testLoad"
                    aria-pressed={!load}
                    onClick={() => weight(0)}
                  >
                    {t("Sans poids|Without weights|دون أوزان")}
                  </button>
                  <Bells
                    selected={[load]}
                    choose={weight}
                    options={p.weights}
                  />
                </>
              )}
              <Slider
                label={t(
                  ex.totalLoad
                    ? "Charge totale (kg)|Total load (kg)|الوزن الكلي (كغ)"
                    : "Charge par main (kg)|Load per hand (kg)|الوزن لكل يد (كغ)",
                )}
                min={0}
                step={0.1}
                value={load}
                change={weight}
                max={maxLoad}
                unit="kg"
              />
            </>
          )}
          {manual && weighted && (
            <label>
              {t(
                ex.totalLoad
                  ? "Charge totale (kg)|Total load (kg)|الوزن الكلي (كغ)"
                  : "Charge par main (kg)|Load per hand (kg)|الوزن لكل يد (كغ)",
              )}
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                max={maxLoad}
                value={load || ""}
                placeholder="0"
                onChange={(e) => weight(Number(e.target.value))}
              />
            </label>
          )}
          {manual ? (
            <label>
              {t(
                "Répétitions effectuées (1–15)|Completed reps (1–15)|التكرارات المكتملة (1–15)",
              )}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={15}
                step={1}
                value={reps || ""}
                placeholder="0"
                onChange={(e) => count(Number(e.target.value))}
              />
            </label>
          ) : (
            <Slider
              label={t(
                "Répétitions effectuées|Completed reps|التكرارات المكتملة",
              )}
              value={reps}
              change={count}
              max={15}
            />
          )}
          {invalid && (
            <small role="alert">
              {t(
                "Vérifiez les répétitions (1–15) et la charge maximale saisissable|Check reps (1–15) and the maximum load entry|تحقق من التكرارات (1–15) والحد الأعلى للوزن",
              )}{" "}
              · {maxLoad} kg
            </small>
          )}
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
            disabled={
              busy || invalid || !effort || !reps || (!!ex.totalLoad && !load)
            }
            onClick={() =>
              effort &&
              complete(recordCheck(data, id, weighted ? load : 0, reps, effort))
            }
          >
            {t(
              single
                ? "Enregistrer le test|Save check|حفظ الاختبار"
                : "Enregistrer et continuer|Save and continue|حفظ ومتابعة",
            )}
          </button>
          {!single && (
            <button
              className="danger"
              disabled={busy}
              onClick={() => complete(null)}
            >
              {t("Passer cet exercice|Skip exercise|تخطي التمرين")}
            </button>
          )}
          <button disabled={busy} onClick={back}>
            {t(
              single
                ? "Annuler|Cancel|إلغاء"
                : "Retour au bilan|Back to assessment|العودة للتقييم",
            )}
          </button>
        </>
      )}
    </>
  );
}
