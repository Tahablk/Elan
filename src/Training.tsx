import { AssessmentButton } from "./Assessment";
import { Weekly, WeekPlan, Strength } from "./Review";
import { kinds, muscles } from "./more";
import { useState } from "react";
import {
  Camera,
  House,
  Dumbbell,
  Check,
  ChevronLeft,
  ChevronRight,
  Leaf,
  Play,
  Settings2,
  Trash2,
  ArrowRightLeft,
} from "lucide-react";
import { api, confirmDelete, Modal, useApp } from "./ui";
import { teen, key, week, type Workout } from "./data";
import {
  switchVenue,
  catalog,
  eligible,
  exercise,
  gear,
  plan,
  prescription,
  reduced,
} from "./library";
import { Demo } from "./Demo";
const rest = "Repos|Rest|راحة";
function ShareSession({ workout, index }: { workout: Workout; index: number }) {
  const { t, num } = useApp();
  const [preview, show] = useState(false);
  const text = [
    "Élan · " + workout.date,
    ...workout.sets
      .filter((s) => s.reps || s.seconds)
      .map(
        (s) =>
          t(exercise(s.exercise)?.name ?? s.exercise) +
          " · " +
          (s.exercise === "walk"
            ? num((s.seconds ?? 0) / 60) + " min"
            : s.seconds
              ? num(s.seconds) + " " + t("s|s|ث")
              : num(s.reps) + " " + t("rép.|reps|تكرارات")) +
          (s.load
            ? " · " +
              num(s.load) +
              " " +
              t(
                exercise(s.exercise)?.totalLoad
                  ? "kg au total|kg total|كغ إجمالي"
                  : "kg par main|kg per hand|كغ لكل يد",
              )
            : ""),
      ),
  ].join("\n");
  const label = t("Partager cette séance|Share this workout|شارك هذه الجلسة");
  return (
    <>
      <button className="shareOne" onClick={() => show(true)}>
        {label} {index || ""}
      </button>
      {preview && (
        <Modal title={label} close={() => show(false)}>
          <p style={{ whiteSpace: "pre-line", userSelect: "text" }}>{text}</p>
          {navigator.share ? (
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.share({ text });
                  show(false);
                } catch {}
              }}
            >
              {t("Choisir un destinataire|Choose recipient|اختر المستلم")}
            </button>
          ) : (
            <small>
              {t(
                "Sélectionnez ce texte pour le copier.|Select the text to copy it.|حدد النص لنسخه.",
              )}
            </small>
          )}
        </Modal>
      )}
    </>
  );
}
const gymAlternatives: Record<string, string[]> = {
  "leg press|presse à cuisses|ضغط الأرجل": [
    "legpress",
    "squat",
    "chair",
    "wide",
  ],
  "leg extension|extension des jambes": ["legextension", "leg"],
  "leg curl|ischios": ["legcurl", "hamstring", "hinge"],
  "chest press|bench press|développé couché|pec deck": [
    "barbench",
    "dbbench",
    "cablepress",
    "chestmachine",
    "floorpress",
    "wall",
    "pushup",
  ],
  "cable row|tirage horizontal|rowing machine": [
    "rowmachine",
    "seatedrow",
    "row",
    "barrow",
  ],
  "lat pulldown|tirage vertical|pull up|traction|عقلة": [
    "pulldown",
    "latband",
    "assisted",
    "pullup",
    "chinup",
    "row",
  ],
  "shoulder press|développé militaire": ["shouldermachine", "press"],
  "triceps pushdown|poulie triceps": ["pushdown", "triceps", "closepress"],
  "hip thrust|glute machine": ["bridge", "glute"],
  "abductor machine|abducteurs": ["abductor", "sideleg"],
  "ab machine|crunch|abdos": ["plank", "deadbug", "sitmarch"],
  "tapis de course|treadmill": ["walk", "warm"],
};
function DailyLog({ sessions }: { sessions: Workout[] }) {
  const { t, num } = useApp();
  const groups = new Map<string, Workout["sets"]>();
  for (const w of sessions)
    for (const set of w.sets) {
      if (!set.reps && !set.seconds) continue;
      if (!groups.has(set.exercise)) groups.set(set.exercise, []);
      groups.get(set.exercise)!.push(set);
    }
  if (!groups.size) return null;
  const count = sessions.reduce(
    (sum, w) => sum + w.sets.filter((s) => s.reps || s.seconds).length,
    0,
  );
  return (
    <section className="dailyLog">
      <h3>
        <Check />
        {t("Entraînement réalisé|Training completed|التمارين المنجزة")}
      </h3>
      <p>
        {num(sessions.length)}{" "}
        {t(
          sessions.length === 1
            ? "séance|workout|جلسة"
            : "séances|workouts|جلسات",
        )}{" "}
        · {num(count)}{" "}
        {t(count === 1 ? "série|set|مجموعة" : "séries|sets|مجموعات")}
      </p>
      {[...groups].map(([id, sets]) => (
        <div key={id} className="loggedExercise">
          <strong>{t(exercise(id)?.name || id)}</strong>
          <span>
            {num(sets.length)}{" "}
            {t(sets.length === 1 ? "série|set|مجموعة" : "séries|sets|مجموعات")}
          </span>
          <ol>
            {sets.map((s, i) => (
              <li key={i}>
                {num(
                  s.exercise === "walk"
                    ? (s.seconds ?? 0) / 60
                    : (s.seconds ?? s.reps),
                )}{" "}
                {t(
                  s.exercise === "walk"
                    ? "min|min|د"
                    : s.seconds
                      ? "s|s|ث"
                      : "rép.|reps|تكرارات",
                )}
                {s.load
                  ? " · " +
                    num(s.load) +
                    " " +
                    t(
                      exercise(id)?.totalLoad
                        ? "kg au total|kg total|كغ إجمالي"
                        : "kg par main|kg per hand|كغ لكل يد",
                    )
                  : ""}
              </li>
            ))}
          </ol>
        </div>
      ))}
      {sessions.map((w, i) => (
        <ShareSession
          key={w.id}
          workout={w}
          index={sessions.length > 1 ? i + 1 : 0}
        />
      ))}
    </section>
  );
}
export function Training({
  date,
  select,
  start,
}: {
  date: Date;
  select: (d: Date) => void;
  start: (list: string[]) => void;
}) {
  const { t, fmt, data, p, save, settings } = useApp();
  const [replace, set] = useState<number>(),
    [library, show] = useState(false),
    [target, to] = useState(""),
    [muscle, filterMuscle] = useState("");
  const [kind, pick] = useState(""),
    [search, query] = useState(""),
    [mine, compatible] = useState(false);
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[- ]/g, "");
  const trained = data.workouts.filter((w) =>
    w.sets.some((s) => s.reps || s.seconds),
  );
  const sessions = trained.filter((w) => w.date === key(date));
  const days = week(date),
    list = plan(data, date),
    choices = eligible(p);
  const change = (ids: string[]) =>
    save({ ...data, plans: { ...data.plans, [key(date)]: ids } });
  const shift = (n: number) => {
    const d = new Date(date);
    d.setDate(d.getDate() + n);
    select(d);
  };
  const equivalents =
    normalize(search).length >= 3
      ? Object.entries(gymAlternatives)
          .filter(([alias]) => normalize(alias).includes(normalize(search)))
          .flatMap(([, ids]) => ids)
      : [];
  const filtered = catalog.filter(
    (e) =>
      (!muscle || e.regions?.some((r) => muscles[r] === muscle)) &&
      (!kind || e.kind === kind) &&
      (!mine || choices.includes(e)) &&
      (equivalents.includes(e.id) ||
        normalize(
          e.name + " " + e.muscle + " " + e.gear.map((g) => gear[g]).join(" "),
        ).includes(normalize(search))),
  );
  const alternatives = choices.filter((e) => !list.includes(e.id));
  return (
    <div className="stack">
      <div className="row wrap scheduleHead">
        <h1>{t("Mon planning|My schedule|جدولي")}</h1>
        <button
          className="soft"
          onClick={settings}
          aria-label={t(
            "Profil et matériel|Profile and equipment|الملف والمعدات",
          )}
        >
          <Settings2 />
          <span>
            {t("Profil et matériel|Profile and equipment|الملف والمعدات")}
          </span>
        </button>
      </div>
      <VenueChoice />
      {p.venue === "gym" && (
        <small>
          {t(
            "Vérifiez les machines disponibles dans Profil et matériel.|Check available machines in Profile and equipment.|راجع الأجهزة المتاحة في الملف والمعدات.",
          )}
        </small>
      )}
      <div className="row wrap scheduleTabs">
        <button aria-pressed={!library} onClick={() => show(false)}>
          {t("Semaine|Week|الأسبوع")}
        </button>
        <button aria-pressed={library} onClick={() => show(true)}>
          {t("Exercices|Exercises|التمارين")}
        </button>
      </div>
      {library ? (
        <div className="stack">
          <input
            type="search"
            aria-label={t("Rechercher|Search|بحث")}
            placeholder={t(
              "Exercice, muscle ou matériel|Exercise, muscle or gear|تمرين أو عضلة أو معدات",
            )}
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          <div className="filterRow">
            <label>
              {t("Activité|Activity|النشاط")}
              <select value={kind} onChange={(e) => pick(e.target.value)}>
                <option value="">{t("Tout|All|الكل")}</option>
                {Object.entries(kinds).map(([v, k]) => (
                  <option key={v} value={v}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Groupe musculaire|Muscle group|المجموعة العضلية")}
              <select
                value={muscle}
                onChange={(e) => filterMuscle(e.target.value)}
              >
                <option value="">
                  {t("Tous les exercices|All exercises|كل التمارين")}
                </option>
                {Object.values(muscles).map((m) => (
                  <option key={m} value={m}>
                    {t(m)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="row wrap">
            <label className="choice">
              <input
                type="checkbox"
                checked={mine}
                onChange={(e) => compatible(e.target.checked)}
              />
              {t("Mon profil uniquement|Fits my profile|يناسب ملفي")}
            </label>
            <b>
              {filtered.length} / {catalog.length}
            </b>
          </div>
          {!!equivalents.length && (
            <small>
              {t(
                "Résultats et alternatives à la maison|Matches and home alternatives|نتائج وبدائل منزلية",
              )}
            </small>
          )}
          {!filtered.length && (
            <p>
              {t(
                "Aucun résultat. Essayez un autre filtre.|No results. Try a different filter.|لا توجد نتائج. جرب فلترًا آخر.",
              )}
            </p>
          )}
          <div className="library">
            {filtered.map((e) => (
              <section className="panel stack" key={e.id}>
                <Demo id={e.id} preview />
                <h3>{t(e.name)}</h3>
                <p>{t(e.tip)}</p>
                <small>
                  {t(e.muscle)} ·{" "}
                  {e.gear.map((g) => t(gear[g])).join(", ") ||
                    t("Sans matériel|Bodyweight|وزن الجسم")}{" "}
                  {e.optionalWeights &&
                    t(
                      " · Poids facultatifs| · Optional weights| · أوزان اختيارية",
                    )}
                  ·{" "}
                  {t(
                    e.hard
                      ? "Intermédiaire|Intermediate|متوسط"
                      : "Débutant|Beginner|مبتدئ",
                  )}
                </small>
                <button
                  className="soft"
                  disabled={!choices.includes(e)}
                  onClick={() => start([e.id])}
                >
                  {e.tracking && <Camera />}
                  {t(
                    !choices.includes(e)
                      ? "Hors profil|Outside profile|غير مناسب لملفك"
                      : e.timed
                        ? "Expliquer puis chronométrer|Explain then time|شرح ثم توقيت"
                        : e.tracking
                          ? "Expliquer puis suivre|Explain then track|شرح ثم تتبع"
                          : "Manuel|Manual|يدوي",
                  )}
                </button>
              </section>
            ))}
          </div>
        </div>
      ) : (
        <>
          {p.routine === "assessed" || teen(p) || p.venue === "gym" ? (
            <AssessmentButton onApplied={() => select(new Date())} />
          ) : (
            <WeekPlan date={date} />
          )}
          <div className="training">
            <section className="panel scheduleWeek">
              <div className="row">
                <button
                  className="icon"
                  aria-label={t(
                    "Semaine précédente|Previous week|الأسبوع السابق",
                  )}
                  onClick={() => shift(-7)}
                >
                  <ChevronLeft className="arrow" />
                </button>
                <strong>
                  {fmt(days[0], { day: "numeric", month: "short" })} –{" "}
                  {fmt(days[6], { day: "numeric", month: "short" })}
                </strong>
                <button
                  className="icon"
                  aria-label={t("Semaine suivante|Next week|الأسبوع القادم")}
                  onClick={() => shift(7)}
                >
                  <ChevronRight className="arrow" />
                </button>
              </div>
              {days.map((d) => {
                const ids = plan(data, d);
                const total = trained
                  .filter((w) => w.date === key(d))
                  .reduce(
                    (count, w) =>
                      count + w.sets.filter((s) => s.reps || s.seconds).length,
                    0,
                  );
                const complete = total > 0;
                const summary = complete
                  ? total +
                    " " +
                    t(total === 1 ? "série|set|مجموعة" : "séries|sets|مجموعات")
                  : ids.length
                    ? ids.length + " " + t("exercices|exercises|تمارين")
                    : t(rest);
                return (
                  <button
                    key={key(d)}
                    className="day"
                    aria-label={
                      fmt(d, { dateStyle: "full" }) +
                      " · " +
                      summary +
                      (complete ? " · " + t("Terminée|Completed|مكتمل") : "")
                    }
                    aria-pressed={key(date) === key(d)}
                    onClick={() => select(d)}
                  >
                    <strong>
                      <span>
                        {fmt(d, { weekday: "short" }).replace(".", "")}
                      </span>{" "}
                      {fmt(d, { day: "numeric" })}
                    </strong>
                    {complete ? (
                      <Check />
                    ) : !ids.length ? (
                      <Leaf />
                    ) : (
                      <span className="dayDot" />
                    )}
                    <span className="daySummary">{summary}</span>
                  </button>
                );
              })}
            </section>
            <section className="panel stack">
              <h2>
                {fmt(date, { weekday: "long", day: "numeric", month: "long" })}
              </h2>
              {sessions.length > 0 && (
                <>
                  <DailyLog sessions={sessions} />
                  <h3>
                    {t("Programme prévu|Planned workout|البرنامج المخطط")}
                  </h3>
                </>
              )}
              {reduced(data) && (
                <p>
                  {t(
                    "Séance allégée après votre dernier retour.|Lighter session based on your last feedback.|جلسة مخففة بناء على تقييمك السابق.",
                  )}
                </p>
              )}
              {!list.length && <p>{t(rest)}</p>}
              {!!list.length && (
                <button className="primary" onClick={() => start(list)}>
                  <Play />
                  {t("Commencer maintenant|Start now|ابدأ الآن")}
                </button>
              )}
              {list.map((id, i) => {
                const e = exercise(id),
                  rx = prescription(data, id);
                return (
                  <div className="row line" key={i}>
                    <div className="grow">
                      <strong>{t(e.name)}</strong>
                      <p>
                        {rx.sets} × {rx.reps / (id === "walk" ? 60 : 1)}
                        {id === "walk"
                          ? t(" min| min| د")
                          : e.timed && t(" s| s| ث")}{" "}
                        · {rx.rest} {t("s de repos|s rest|ث راحة")}
                      </p>
                    </div>
                    <button
                      className="icon"
                      aria-label={t("Remplacer|Replace|استبدال")}
                      onClick={() => set(i)}
                    >
                      <ArrowRightLeft />
                    </button>
                    <button
                      className="icon"
                      aria-label={t("Retirer|Remove|إزالة")}
                      onClick={() => change(list.filter((_, j) => i !== j))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                );
              })}
              {!!alternatives.length && (
                <button className="link" onClick={() => set(list.length)}>
                  {t("Ajouter un exercice|Add exercise|إضافة تمرين")}
                </button>
              )}
              {!!list.length && (
                <>
                  <div className="row wrap">
                    <button
                      className="soft"
                      disabled={list.length <= 1}
                      onClick={() =>
                        change(list.slice(0, Math.ceil(list.length / 2)))
                      }
                    >
                      {t("Raccourcir|Shorten|اختصار")}
                    </button>
                    <button onClick={() => change([])}>
                      {t("Passer ce jour|Skip this day|تخطي اليوم")}
                    </button>
                  </div>
                  <div className="row wrap">
                    <input
                      type="date"
                      aria-label={t("Nouvelle date|New date|تاريخ جديد")}
                      value={target}
                      onChange={(e) => to(e.target.value)}
                    />
                    <button
                      className="soft"
                      disabled={!target || target === key(date)}
                      onClick={async () => {
                        const dest = new Date(target + "T12:00");
                        if (
                          await save({
                            ...data,
                            plans: {
                              ...data.plans,
                              [target]: list,
                              [key(date)]: plan(data, dest),
                            },
                          })
                        ) {
                          select(dest);
                          to("");
                        }
                      }}
                    >
                      {t("Échanger les jours|Swap days|تبديل اليومين")}
                    </button>
                  </div>
                </>
              )}
            </section>
          </div>
        </>
      )}
      {replace !== undefined && (
        <Modal
          close={() => set(undefined)}
          title={t("Choisir un exercice|Choose exercise|اختر تمريناً")}
        >
          {!alternatives.length &&
            t(
              "Aucune alternative compatible|No compatible alternatives|لا بدائل مناسبة",
            )}
          {alternatives.map((e) => (
            <button
              className="soft"
              key={e.id}
              onClick={async () => {
                const ids = [...list];
                ids[replace] = e.id;
                if (await change(ids)) set(undefined);
              }}
            >
              {t(e.name)}
            </button>
          ))}
        </Modal>
      )}
    </div>
  );
}
export function Progress({
  today,
  start,
}: {
  today: Date;
  start: (ids: string[]) => void;
}) {
  const { id, t, fmt, data, save, ai } = useApp();
  const [note, show] = useState("");
  const last = data.workouts.at(-1);
  const trend = catalog
    .map((e) => ({
      e,
      results: data.workouts
        .map((w) => w.sets.filter((s) => s.exercise === e.id))
        .filter((sets) => sets.length)
        .slice(-4),
    }))
    .filter((r) => r.results.length);
  async function summary() {
    show("…");
    try {
      const { focus } = await api("insight", { id });
      const result: Record<string, string> = {
        sets:
          last!.sets.length +
          " " +
          t(
            "séries enregistrées. Comparez vos répétitions à charge égale.|sets logged. Compare reps at the same load.|مجموعات مسجلة. قارن التكرارات بنفس الوزن.",
          ),
        time:
          Math.round(last!.seconds / 60) +
          " " +
          t(
            "min enregistrées. Gardez du temps pour les pauses.|min recorded. Allow time for breaks.|دقائق مسجلة. خصص وقتاً للراحة.",
          ),
        slow: t(
          "Mouvement rapide détecté. Prenez votre temps.|Fast movement detected. Take your time.|رصدت حركة سريعة. خذ وقتك.",
        ),
        tired: t(
          "Fatigue signalée. La prochaine séance est allégée.|Fatigue reported. Your next session is lighter.|سجلت تعباً. الجلسة القادمة أخف.",
        ),
        hard: t(
          "Vous avez trouvé la séance difficile. Votre plan est allégé.|You found the workout difficult. Your plan is lighter.|وجدت التمرين صعباً. تم تخفيف الخطة.",
        ),
      };
      show(result[focus]);
    } catch {
      show(
        t(
          "Analyse indisponible. Réessayez.|Analysis unavailable. Retry.|التحليل غير متاح. أعد المحاولة.",
        ),
      );
    }
  }
  return (
    <div className="stack narrow">
      <h1>{t("Mes progrès|My progress|تقدمي")}</h1>
      <Weekly today={today} />
      <Strength today={today} start={start} />
      {ai && last && !last.pain && (
        <>
          <button className="soft" onClick={summary}>
            {t(
              "Analyser la dernière séance avec l’IA|Analyze latest session with AI|تحليل آخر جلسة بالذكاء الاصطناعي",
            )}
          </button>
          <small>
            {t(
              "Envoie durée, nombre de séries et retour au fournisseur IA.|Sends duration, set count and feedback to the AI provider.|يرسل المدة وعدد المجموعات والتقييم لمزود الذكاء الاصطناعي.",
            )}
          </small>
          {note}
        </>
      )}
      {!!trend.length && (
        <section className="panel stack">
          <h2>
            {t("Résultats par séance|Results per session|النتائج لكل جلسة")}
          </h2>
          {trend.map(({ e, results }) => (
            <div key={e.id} className="row wrap">
              <strong>{t(e.name)}</strong>
              <span dir="auto">
                {results
                  .map((sets) => {
                    const amount =
                      sets.reduce(
                        (n, set) => n + (set.seconds ?? set.reps),
                        0,
                      ) / (e.id === "walk" ? 60 : 1);
                    const loads = [
                      ...new Set(sets.map((set) => set.load ?? 0)),
                    ];
                    return (
                      amount +
                      " " +
                      (e.id === "walk"
                        ? "min"
                        : t(e.timed ? "s|s|ث" : "rép.|reps|تكرارات")) +
                      (loads.some(Boolean)
                        ? " · " + loads.join("/") + " kg"
                        : "")
                    );
                  })
                  .join(" → ")}
              </span>
            </div>
          ))}
        </section>
      )}
      <h2>{t("Historique|History|السجل")}</h2>
      {!last && (
        <p>
          {t(
            "Vos séances apparaîtront ici.|Your sessions will appear here.|ستظهر جلساتك هنا.",
          )}
        </p>
      )}
      {data.workouts
        .slice()
        .reverse()
        .map((w) => (
          <details className="panel" key={w.id}>
            <summary>
              {fmt(new Date(w.date + "T12:00"), { dateStyle: "long" })} ·{" "}
              {w.sets.length} {t("séries|sets|مجموعات")} ·{" "}
              {Math.floor(w.seconds / 60)} min {w.seconds % 60} {t("s|s|ث")}
            </summary>
            {w.sets.map((s, i) => (
              <p key={i}>
                {t(exercise(s.exercise)?.name || s.exercise)}{" "}
                {s.seconds === undefined && "× " + s.reps}{" "}
                {s.seconds !== undefined &&
                  (s.exercise === "walk"
                    ? " · " + s.seconds / 60 + " min"
                    : " · " + s.seconds + " " + t("secondes|seconds|ثوانٍ"))}
                {s.load && " · " + s.load + " " + t("kg|kg|كغ")}
              </p>
            ))}
            {w.pain &&
              t("Inconfort signalé|Discomfort reported|تم تسجيل انزعاج")}
            <button
              className="dangerText"
              onClick={() =>
                confirm(t(confirmDelete)) &&
                save({
                  ...data,
                  workouts: data.workouts.filter((s) => s.id !== w.id),
                })
              }
            >
              {t("Supprimer|Delete|حذف")}
            </button>
          </details>
        ))}
    </div>
  );
}

export function VenueChoice() {
  const { p, t, save, data } = useApp();
  return (
    <div
      className="venueChoice"
      role="group"
      aria-label={t("Lieu de la séance|Training location|مكان التمرين")}
    >
      {(["home", "gym"] as const).map((place) => (
        <button
          key={place}
          aria-pressed={(p.venue ?? "home") === place}
          onClick={() => {
            if (place !== (p.venue ?? "home"))
              void save({ ...data, profile: switchVenue(p, place) });
          }}
        >
          {place === "home" ? <House size={19} /> : <Dumbbell size={19} />}
          {t(
            place === "gym" ? "En salle|Gym|النادي" : "À la maison|Home|المنزل",
          )}
        </button>
      ))}
    </div>
  );
}
