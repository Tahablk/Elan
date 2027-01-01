import { AssessmentButton } from "./Assessment";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Scale,
  CalendarCheck2,
} from "lucide-react";
import { week, key, type Data, type Workout } from "./data";
import { muscles, type Region } from "./more";
import { catalog, eligible, exercise, plan } from "./library";
import { useApp, Modal } from "./ui";
import { Bells, Slider, LoadHint, customWeightMax } from "./Controls";
import { Demo } from "./Demo";

const strength = (id: string) =>
  ["upper", "lower", "core"].includes(exercise(id)?.kind ?? "");

export function totals(
  sessions: Pick<Workout, "date" | "seconds" | "sets">[],
  date: Date,
) {
  const days = week(date).map(key);
  const selected = sessions.filter(
    (w) => days.includes(w.date) && w.sets.some((s) => s.reps || s.seconds),
  );
  const sets = selected
    .flatMap((w) => w.sets)
    .filter((s) => s.reps || s.seconds);
  return {
    days: new Set(selected.map((w) => w.date)).size,
    workouts: selected.length,
    count: sets.length,
    sets,
    strength: new Set(
      selected
        .filter((w) =>
          w.sets.some((s) => strength(s.exercise) && !!(s.reps || s.seconds)),
        )
        .map((w) => w.date),
    ).size,
    walk: sets
      .filter((s) => s.exercise === "walk")
      .reduce((n, s) => n + (s.seconds ?? 0) / 60, 0),
    walks: new Set(
      selected
        .filter((w) => w.sets.some((s) => s.exercise === "walk" && s.seconds))
        .map((w) => w.date),
    ).size,
    minutes: Math.round(selected.reduce((n, w) => n + w.seconds, 0) / 60),
  };
}
export function WeekPlan({ date }: { date: Date }) {
  const { data, t, save, p, fmt } = useApp();
  const [open, show] = useState(false);
  const active = p.routine === "fourThree";
  const proposed: Data = {
    ...data,
    profile: {
      ...p,
      routine: "fourThree",
      minutes: 30,
      days: [1, 3, 5, 0],
      gear: [...new Set([...p.gear, "band", "dumbbell"])],
    },
  };
  const days = week(date);
  const duration = active ? p.minutes : 30;
  return (
    <section className="panel stack planBox">
      <button
        className="planTitle"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <CalendarCheck2 />
        <span>
          {t("Programme de Nadia|Nadia’s plan|برنامج نادية")}
          <small>
            {t(
              "4 jours de renforcement · 3 marches|4 strength days · 3 walks|٤ أيام قوة · ٣ مشي",
            )}
          </small>
        </span>
        {active ? <Check /> : <span>{open ? "−" : "+"}</span>}
      </button>
      {open && (
        <>
          <p>
            {duration} min ·{" "}
            {t(
              "Haltères et élastique inclus dans le profil. Vos jours modifiés et vos limites restent prioritaires. Ajustez ou reposez-vous si nécessaire.|Adds dumbbells and a band to your profile. Your edited dates and limits take priority. Adjust or rest as needed.|يشمل الملف أثقالا وشريطا. تبقى تعديلاتك وقيودك أولوية. عدل أو استرح حسب الحاجة.",
            )}
          </p>
          {days.map((d) => (
            <div className="planDay" key={key(d)}>
              <strong>{fmt(d, { weekday: "short" })}</strong>
              <span>
                {plan(active ? data : proposed, d)
                  .map((id) => t(exercise(id).name))
                  .join(" · ") || t("Repos|Rest|راحة")}
              </span>
            </div>
          ))}
          <button
            className="primary"
            onClick={async () => {
              if (
                await save(
                  active
                    ? { ...data, profile: { ...p, routine: "custom" } }
                    : proposed,
                )
              )
                show(false);
            }}
          >
            {t(
              active
                ? "Revenir au planning libre|Switch to custom schedule|العودة للجدول العادي"
                : "Activer chaque semaine|Use every week|تفعيل كل أسبوع",
            )}
          </button>
        </>
      )}
    </section>
  );
}

export function Weekly({ today }: { today: Date }) {
  const { data, save, t, p, fmt, num } = useApp();
  const [offset, shift] = useState(0),
    [weight, set] = useState<number>();
  const d = new Date(today);
  d.setDate(d.getDate() + offset * 7);
  const days = week(d),
    dates = days.map(key),
    current = totals(data.workouts, d);
  const scheduled =
    p.routine === "assessed" ? days.map((day) => plan(data, day)) : [];
  const prev = new Date(d);
  prev.setDate(prev.getDate() - 7);
  const last = totals(data.workouts, prev);
  const entries = data.measurements.filter((m) => dates.includes(m.date));
  const recent = entries.at(-1),
    before = data.measurements.filter((m) => m.date < dates[0]).at(-1);
  const delta =
    recent && before
      ? Number((recent.weight - before.weight).toFixed(2))
      : undefined;
  const range = data.measurements.slice(-12),
    max = Math.max(...range.map((x) => x.weight)),
    min = Math.min(...range.map((x) => x.weight));
  return (
    <section className="panel stack weekly">
      <div className="row">
        <button
          className="icon"
          aria-label={t("Semaine précédente|Previous week|الأسبوع السابق")}
          onClick={() => shift(offset - 1)}
        >
          <ArrowLeft className="arrow" />
        </button>
        <strong>
          {[days[0], days[6]]
            .map((d) => fmt(d, { day: "numeric", month: "short" }))
            .join(" – ")}
        </strong>
        <button
          className="icon"
          disabled={!offset}
          aria-label={t("Semaine suivante|Next week|الأسبوع التالي")}
          onClick={() => shift(offset + 1)}
        >
          <ArrowRight className="arrow" />
        </button>
      </div>
      <div className="weekMetrics">
        {[
          [
            current.strength +
              (p.routine === "assessed"
                ? " / " + scheduled.filter((ids) => ids.some(strength)).length
                : p.routine === "fourThree"
                  ? " / 4"
                  : ""),
            t("Musculation|Strength days|أيام القوة"),
          ],
          [
            current.walks +
              (p.routine === "assessed"
                ? " / " + scheduled.filter((ids) => ids.includes("walk")).length
                : p.routine === "fourThree"
                  ? " / 3"
                  : ""),
            t("Marches|Walk days|أيام المشي"),
          ],
          [current.count, t("Séries|Sets|مجموعات")],
        ].map(([v, k]) => (
          <div key={k}>
            <b>{v}</b>
            <small>{k}</small>
          </div>
        ))}
      </div>
      <span>
        {current.minutes} min · {current.walk} min {t("de marche|walking|مشي")}
        <br />
        <small>
          {t("Semaine précédente|Previous week|الأسبوع السابق")} · {last.count}{" "}
          {t("séries|sets|مجموعات")} · {last.minutes} min
        </small>
      </span>
      <div className="row wrap">
        <strong>
          <Scale size={19} /> {t("Poids|Weight|الوزن")}
        </strong>
        <strong>
          {recent ? num(recent.weight) + " kg" : "—"}{" "}
          {delta !== undefined && (
            <small>
              {" "}
              ({delta > 0 ? "+" : ""}
              {num(delta)} kg)
            </small>
          )}
        </strong>
      </div>
      {range.length > 1 && (
        <>
          <small>
            {t("Dernières pesées|Recent weigh-ins|آخر الأوزان")} ·{" "}
            {num(range[0].weight)} → {num(range.at(-1)!.weight)} kg
          </small>
          <svg
            className="weightPlot"
            viewBox="0 0 300 60"
            aria-label={t("Évolution du poids|Weight trend|تطور الوزن")}
            role="img"
          >
            {range.map((m, i) => {
              const x = (n: number) => 8 + (284 * n) / (range.length - 1),
                y = (n: number) =>
                  52 - (44 * (range[n].weight - min + 0.5)) / (max - min + 1);
              return (
                <g key={m.date}>
                  {i > 0 && (
                    <line
                      x1={x(i - 1)}
                      x2={x(i)}
                      y1={y(i - 1)}
                      y2={y(i)}
                      stroke="currentColor"
                      strokeWidth="2"
                    />
                  )}
                  <circle
                    cx={x(i)}
                    cy={y(i)}
                    r={4}
                    fill={dates.includes(m.date) ? "#ba5b23" : "currentColor"}
                  >
                    <title>{m.date + " · " + m.weight + " kg"}</title>
                  </circle>
                </g>
              );
            })}
          </svg>
        </>
      )}
      {!offset &&
        (weight === undefined ? (
          <button
            className="soft"
            onClick={() => set(p.weight ?? range.at(-1)?.weight ?? 70)}
          >
            {t(
              recent
                ? "Actualiser mon poids|Update weight|تحديث الوزن"
                : "Pesée de la semaine|Weekly weigh-in|وزن الأسبوع",
            )}
          </button>
        ) : (
          <>
            <Slider
              label={t("Poids du jour|Today’s weight|وزن اليوم")}
              value={weight}
              step={0.1}
              min={1}
              max={Math.max(200, weight)}
              unit="kg"
              change={set}
            />
            <div className="row">
              <button onClick={() => set(undefined)}>
                {t("Annuler|Cancel|إلغاء")}
              </button>
              <button
                className="primary"
                onClick={async () => {
                  if (
                    await save({
                      ...data,
                      profile: { ...p, weight },
                      measurements: [
                        ...data.measurements.filter(
                          (m) => m.date !== key(today),
                        ),
                        { date: key(today), weight },
                      ],
                    })
                  )
                    set(undefined);
                }}
              >
                {t("Enregistrer|Save|حفظ")}
              </button>
            </div>
          </>
        ))}
      {data.measurements.length > 0 && (
        <details>
          <summary>{t("Historique du poids|Weight history|سجل الوزن")}</summary>
          {data.measurements
            .slice()
            .reverse()
            .map((m) => (
              <div className="row" key={m.date}>
                <span>
                  {fmt(new Date(m.date + "T12:00"), { dateStyle: "medium" })}
                </span>
                <b>{num(m.weight)} kg</b>
              </div>
            ))}
        </details>
      )}
    </section>
  );
}

// One half of the anatomy, mirrored around the midline.
const front: Partial<Record<Region, string>> = {
  chest: "M51 40 Q68 33 77 45 L74 57 Q63 65 51 58Z",
  shoulders: "M66 35 Q83 33 85 54 L77 49 Q74 39 66 35Z",
  biceps: "M78 51 Q88 53 89 78 L81 77 Q74 68 78 51Z",
  grip: "M81 79 L90 79 Q96 88 95 108 L89 109Z",
  abs: "M51 61 L62 63 L61 95 L51 101Z",
  sides: "M63 63 L74 58 L69 87 L62 96Z",
  hips: "M69 88 Q77 96 76 117 L64 97Z",
  inner: "M51 103 L61 98 L57 137 L53 127Z",
  quads: "M62 99 Q83 117 71 154 L60 155 Q54 141 62 99Z",
  calves: "M61 165 L72 164 Q76 182 70 204 L65 204Z",
};
const back: Partial<Record<Region, string>> = {
  ...front,
  chest: undefined,
  abs: undefined,
  biceps: undefined,
  quads: undefined,
  inner: undefined,
  hips: undefined,
  traps: "M51 29 L69 37 L52 60Z",
  back: "M69 39 L76 49 L71 71 L52 80 L52 62Z",
  lumbar: "M52 82 L66 76 L65 95 L52 99Z",
  triceps: "M78 51 Q88 53 89 78 L81 77 Q74 68 78 51Z",
  glutes: "M51 101 Q67 89 76 106 Q78 124 54 119Z",
  hams: "M54 121 Q67 125 76 118 L71 155 L60 155Z",
  calves: "M60 164 Q77 156 75 182 L69 202 L64 199Z",
};
export function Strength({
  today,
  start,
}: {
  today: Date;
  start: (ids: string[]) => void;
}) {
  const { data, p, t, num, fmt, save } = useApp();
  const [region, select] = useState<Region>("chest"),
    [test, choose] = useState(""),
    [load, weight] = useState(0),
    [reps, count] = useState(0),
    [effort, rate] = useState<"easy" | "ok" | "hard">("ok");
  const allowed = eligible(p);
  const sets = totals(data.workouts, today).sets;
  const work = sets.filter((s) =>
    ["upper", "lower", "core"].includes(exercise(s.exercise)?.kind ?? ""),
  );
  const inRegion = (id: string, r: Region) =>
    exercise(id)?.regions?.includes(r);
  const volume = (r: Region) =>
    work.filter((s) => inRegion(s.exercise, r)).length;
  const tests = ["floorpress", "row", "squat", "hinge"].filter(
    (id) =>
      allowed.some((e) => e.id === id) &&
      p.gear.includes("dumbbell") &&
      !p.limits.includes("arm"),
  );
  const history = data.checks ?? [];
  return (
    <>
      <section className="panel stack strength">
        <h2>{t("Carte musculaire|Muscle map|خريطة العضلات")}</h2>
        <small>
          {t(
            "Séries de force cette semaine · touchez une zone|Strength sets this week · tap a region|مجموعات القوة هذا الأسبوع · اختر منطقة",
          )}
        </small>
        <div className="anatomy">
          {[front, back].map((parts, i) => (
            <svg
              key={i}
              viewBox="0 0 100 225"
              aria-label={t(i ? "Dos|Back|خلف" : "Face|Front|أمام")}
            >
              <ellipse cx="50" cy="16" rx="11" ry="14" fill="#b9ccc6" />
              {[false, true].map((flip) => (
                <g
                  key={String(flip)}
                  transform={flip ? "translate(100,0) scale(-1,1)" : ""}
                >
                  <path
                    fill="#dbe6e1"
                    d="M50 24H57L59 32L76 36Q87 39 87 55L91 78Q97 92 96 107L99 118L93 127L87 113L79 81L74 66L70 85Q80 108 78 124L73 158Q81 175 71 202L77 217L62 217L60 193L57 163L50 115Z"
                  />
                  {Object.entries(parts).map(([k, path]) => {
                    if (!path) return null;
                    const r = k as Region,
                      n = volume(r);
                    return (
                      <path
                        key={r}
                        d={path}
                        fill={
                          region === r
                            ? "#bd581c"
                            : n >= 4
                              ? "#08594f"
                              : n
                                ? "#42a58b"
                                : "#b3c9c1"
                        }
                        stroke="white"
                        strokeWidth=".8"
                        onClick={() => select(r)}
                      >
                        <title>{t(muscles[r]) + " · " + n}</title>
                      </path>
                    );
                  })}
                </g>
              ))}
            </svg>
          ))}
        </div>
        <div className="legend">
          {[0, 1, 4].map((n, i) => (
            <span key={n}>
              <i style={{ background: ["#b3c9c1", "#42a58b", "#08594f"][i] }} />
              {["0", "1–3", "4+"][i]}
            </span>
          ))}
          <span>
            <i style={{ background: "#bd581c" }} />
            {t("Sélection|Selected|المحدد")}
          </span>
        </div>
        <div className="row wrap">
          <select
            aria-label={t("Muscle|Muscle|عضلة")}
            value={region}
            onChange={(e) => select(e.target.value as Region)}
          >
            {Object.entries(muscles).map(([id, name]) => (
              <option key={id} value={id}>
                {t(name)}
              </option>
            ))}
          </select>
          <b>
            {volume(region)} {t("séries|sets|مجموعات")}
          </b>
        </div>
        {history
          .filter((c) => inRegion(c.exercise, region))
          .slice(-1)
          .map((c) => (
            <small key={c.date}>
              {t("Test|Check|اختبار")} · {t(exercise(c.exercise).name)} ·{" "}
              {c.reps}{" "}
              {c.load
                ? "× " + num(c.load) + " kg"
                : t("rép. sans charge|unweighted reps|تكرارات دون وزن")}
            </small>
          ))}
        {catalog
          .filter(
            (e) => inRegion(e.id, region) && (e.optionalWeights || e.totalLoad),
          )
          .map((e) => {
            const scores = data.workouts.flatMap((w) =>
              w.sets.filter((s) => s.exercise === e.id && s.load && s.reps),
            );
            const last = scores.at(-1);
            if (!last) return null;
            return (
              <div key={e.id} className="row wrap">
                <span>{t(e.name)}</span>
                <b>
                  {last.reps} × {last.load} kg
                </b>
              </div>
            );
          })}
        <div className="wrap">
          {allowed
            .filter((e) => inRegion(e.id, region))
            .slice(0, 4)
            .map((e) => (
              <button key={e.id} className="soft" onClick={() => start([e.id])}>
                {t(e.name)}
              </button>
            ))}
        </div>
      </section>
      <section className="panel stack">
        <h2>{t("Tests de force|Strength checks|اختبارات القوة")}</h2>
        <AssessmentButton onApplied={() => window.scrollTo(0, 0)} />
        <p>
          {t(
            "Choisissez une charge légère. Faites quelques répétitions faciles, sans chercher votre maximum. Arrêtez en cas de douleur ou de vertige.|Choose a light load. Do a few easy reps, staying below your maximum. Stop for pain or dizziness.|اختر وزنا خفيفا. قم بتكرارات سهلة دون بلوغ الحد الأقصى. توقف عند الألم أو الدوار.",
          )}
        </p>
        {!tests.length && (
          <p>
            {t(
              "Vérifiez les haltères et les limites dans votre profil.|Check dumbbells and limitations in your profile.|تحقق من الأثقال والقيود في ملفك.",
            )}
          </p>
        )}
        {tests.map((id) => {
          const checks = history.filter((c) => c.exercise === id);
          return (
            <div key={id}>
              <button
                className="soft wide"
                onClick={() => {
                  choose(id);
                  weight(0);
                  count(0);
                  rate("ok");
                }}
              >
                {t(
                  id === "row"
                    ? "Tirer|Pull|سحب"
                    : id === "floorpress"
                      ? "Pousser|Push|دفع"
                      : "Jambes|Legs|الساقان",
                )}{" "}
                · {t(exercise(id).name)}
              </button>
              {checks
                .slice(-3)
                .reverse()
                .map((c) => (
                  <div className="row wrap" key={c.date}>
                    <small>
                      {fmt(new Date(c.date + "T12:00"), {
                        dateStyle: "medium",
                      })}
                    </small>
                    <b>
                      {c.reps}{" "}
                      {c.load
                        ? "× " + num(c.load) + " kg"
                        : t("rép. sans charge|unweighted reps|تكرارات دون وزن")}
                    </b>
                  </div>
                ))}
            </div>
          );
        })}
        {test && (
          <Modal title={t(exercise(test).name)} close={() => choose("")}>
            <Demo id={test} weighted />
            <p>{t(exercise(test).tip)}</p>
            <LoadHint id={test} />
            <Bells selected={[load]} choose={weight} options={p.weights} />
            <Slider
              label={t(
                "Charge par main (kg)|Load per hand (kg)|الوزن لكل يد (كغ)",
              )}
              max={Math.max(customWeightMax, ...p.weights)}
              value={load}
              change={weight}
              step={0.1}
              unit="kg"
            />
            <Slider
              label={t(
                "Répétitions effectuées|Completed reps|التكرارات المكتملة",
              )}
              max={15}
              value={reps}
              change={count}
            />
            <select
              aria-label={t("Effort|Effort|الجهد")}
              value={effort}
              onChange={(e) => rate(e.target.value as typeof effort)}
            >
              {["easy", "ok", "hard"].map((x, i) => (
                <option key={x} value={x}>
                  {t(
                    [
                      "Facile|Easy|سهل",
                      "Adapté|Comfortable|مناسب",
                      "Difficile|Difficult|صعب",
                    ][i],
                  )}
                </option>
              ))}
            </select>
            <button
              className="primary"
              disabled={!load || !reps}
              onClick={async () => {
                const date = key(today);
                if (
                  await save({
                    ...data,
                    checks: [
                      ...history.filter(
                        (c) => c.date !== date || c.exercise !== test,
                      ),
                      { date, exercise: test, load, reps, effort },
                    ],
                  })
                )
                  choose("");
              }}
            >
              {t("Enregistrer le test|Save check|حفظ الاختبار")}
            </button>
          </Modal>
        )}
      </section>
    </>
  );
}
