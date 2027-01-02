import { MuscleDashboard } from "./MuscleDashboard";
import { AssessmentButton } from "./Assessment";
import { Install, installPage } from "./Install";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Home,
  MessageCircle,
  Camera,
  Dumbbell,
  ChartNoAxesColumn,
  UsersRound,
  ChevronDown,
  ChevronRight,
  UserRound,
  Globe2,
  CalendarDays,
  Sun,
  Play,
  Clock3,
  Layers3,
  Leaf,
  Check,
  ArrowRight,
  Settings2,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { api, Context, Languages, Modal, useApp, type State } from "./ui";
import { key, week, type Data } from "./data";
import { goals, plan } from "./library";
import { Family } from "./Family";
import { Training, Progress, VenueChoice } from "./Training";
import { Coach } from "./Coach";
import { CameraCheck } from "./CameraView";
import { Access } from "./Access";
import { Settings } from "./Settings";
import { WorkoutScreen, recover } from "./Workout";
const tabs = [
  "Aujourd’hui|Today|اليوم",
  "Entraînement|Training|التدريب",
  "Famille|Family|العائلة",
  "Progrès|Progress|التقدم",
];
const icons = [Home, Dumbbell, UsersRound, ChartNoAxesColumn];
const load = async () => {
  const r = await fetch("/api/state?day=" + new Date().getDay());
  if (r.status === 401) {
    const reason = await r.json().catch(() => ({}));
    if (reason.access) return reason.access as string;
  }
  if (!r.ok) throw Error();
  return (await r.json()) as State;
};
function App() {
  const [access, gate] = useState("");
  const [state, set] = useState<State>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [profile, settings] = useState(false);
  useEffect(() => {
    if (location.search === "?auth=pending") {
      history.replaceState(null, "", "/");
      gate("pending");
      return;
    }
    load()
      .then((s) => {
        if (typeof s === "string") {
          const auth = new URLSearchParams(location.search).get("auth");
          history.replaceState(null, "", "/");
          gate(
            auth &&
              ["error", "delivery", "limited", "unavailable"].includes(auth)
              ? auth
              : s,
          );
          return;
        }
        set(s);
        if (location.search.includes("auth=error")) {
          fail("Google");
          history.replaceState(null, "", "/");
        }
      })
      .catch(() => fail("load"));
  }, []);
  useEffect(() => {
    if (!state) return;
    const l = state.data.profile.lang,
      el = document.documentElement;
    el.lang = l;
    el.dir = l === "ar" ? "rtl" : "ltr";
    el.style.fontSize = state.data.profile.large ? "119%" : "";
    const refresh = async () => {
      if (!busy && !document.querySelector("dialog[open]"))
        try {
          const next = await load();
          if (typeof next === "string" || next.id !== state.id)
            location.reload();
          else if (next.revision > state.revision)
            set((s) => (s && s.revision >= next.revision ? s : next));
        } catch {}
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 45000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [state, busy]);
  if (access) return <Access initial={access} />;
  if (!state)
    return (
      <main>
        {error ? (
          <button onClick={() => location.reload()}>
            Réessayer / Retry / إعادة المحاولة
          </button>
        ) : (
          "Élan…"
        )}
      </main>
    );
  async function save(data: Data) {
    if (!state || busy) return false;
    wait(true);
    try {
      const { revision } = await api(
        "state",
        { data, id: state.id, revision: state.revision },
        "PUT",
      );
      set({ ...state, data, revision });
      return true;
    } catch (e) {
      fail(String(e));
      return false;
    } finally {
      wait(false);
    }
  }
  return (
    <Context.Provider
      value={{ ...state, save, settings: () => settings(true) }}
    >
      <Shell />
      {profile && <Settings close={() => settings(false)} />}
      {error && <Problem error={error} clear={() => fail("")} />}
    </Context.Provider>
  );
}
function Problem({ error, clear }: { error: string; clear: () => void }) {
  const { t } = useApp();
  return (
    <Modal title={t("Attention|Attention|تنبيه")} close={clear}>
      {error.includes("409") || error.includes("403") ? (
        <>
          <p>
            {t(
              "Une autre session a changé les données. Rechargez pour voir la version enregistrée. Les modifications en cours seront perdues.|Another session changed the data. Reload for the saved version. Unsaved changes will be lost.|تغيرت البيانات في جلسة أخرى. أعد التحميل لرؤية النسخة المحفوظة. ستفقد التغييرات الحالية.",
            )}
          </p>
          <button className="primary" onClick={() => location.reload()}>
            {t("Recharger|Reload|تحديث")}
          </button>
        </>
      ) : (
        <p>
          {t(
            "Échec de la demande. Vérifiez la connexion et réessayez.|Request failed. Check your connection and retry.|تعذر الطلب. تحقق من الاتصال وحاول مجدداً.",
          )}
        </p>
      )}
    </Modal>
  );
}
function Shell() {
  const { id, t, l, p, save, data, settings, fmt, google, signed } = useApp();
  const [draft, restore] = useState(() => {
    const w = recover(id);
    return w && !data.workouts.some((s) => s.id === w.id) ? w : undefined;
  });
  function exitSession() {
    try {
      sessionStorage.removeItem("elan-" + id);
    } catch {}
    restore(undefined);
    start(undefined);
  }
  const [checkCamera, check] = useState(false);
  const [coach, chat] = useState(false);
  const [tab, go] = useState(0),
    [language, setLang] = useState(false),
    [session, start] = useState<string[]>(),
    [date, select] = useState(new Date());
  const [today, setToday] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setToday(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  function move(n: number, d = today) {
    select(d);
    go(n);
    window.scrollTo(0, 0);
  }
  const nav = (
    <nav>
      {tabs.map((s, i) => {
        const Icon = icons[i];
        return (
          <button
            key={s}
            onClick={() => move(i)}
            aria-current={tab === i ? "page" : undefined}
          >
            <Icon />
            {t(s)}
          </button>
        );
      })}
    </nav>
  );
  const list = plan(data, today),
    done = data.workouts.some((w) => w.date === key(today) && w.sets.length);
  const weekDays = week(today);
  const completed = weekDays.filter((d) =>
    data.workouts.some((w) => w.date === key(d) && w.sets.length),
  ).length;
  return (
    <>
      <header>
        <div className="bar row">
          <button className="brand" onClick={() => move(0)}>
            <img src="/mark.svg" alt="" />
            Élan
          </button>
          {nav}
          <div className="row tools">
            <button
              aria-label={t("Langue|Language|اللغة")}
              onClick={() => setLang(true)}
            >
              <Globe2 />
              {l.toUpperCase()}
              <ChevronDown size={16} />
            </button>
            <button
              className="avatar"
              aria-label={t("Mon profil|My profile|ملفي")}
              onClick={settings}
            >
              {p.name ? p.name[0].toUpperCase() : <UserRound />}
            </button>
          </div>
        </div>
      </header>
      <main>
        {tab === 0 ? (
          <>
            <div className="row greeting">
              <h1>
                {t("Bonjour|Hello|مرحباً")}
                {p.name ? " " + p.name : ""}
                {l === "fr" ? " !" : "!"} <Sun />
              </h1>
              <button className="todayLink" onClick={() => move(1, today)}>
                <CalendarDays />
                {fmt(today, { weekday: "long", day: "numeric", month: "long" })}
              </button>
            </div>
            {!signed && google && (
              <a className="button primary loginBar" href="/api/login">
                <UserRound />
                {t(
                  "Continuer avec Google|Continue with Google|الدخول باستخدام جوجل",
                )}
              </a>
            )}
            <VenueChoice />
            <div className="homeFocus">
              <MuscleDashboard onApplied={() => move(1, today)} />
              <section className="hero">
                <div className="heroText">
                  <span className="badge">
                    <Dumbbell size={20} />
                    {t("Séance du jour|Today’s workout|تمرين اليوم")}
                  </span>
                  <h2>
                    {done
                      ? t("Séance enregistrée|Workout logged|تم تسجيل التمرين")
                      : list.length
                        ? list.includes("walk")
                          ? t("Marche rapide|Brisk walk|مشي سريع")
                          : p.routine === "assessed"
                            ? t(
                                "Programme personnalisé|Personalized training|برنامج شخصي",
                              )
                            : p.routine === "fourThree"
                              ? t(goals.strength)
                              : t(goals[p.goal])
                        : t("Journée de repos|Recovery day|يوم راحة")}
                  </h2>
                  {!!list.length && !done ? (
                    <div className="meta">
                      <span>
                        <Clock3 />
                        {p.minutes} {t("min|min|د")}
                      </span>
                      <span>
                        <Layers3 />
                        {list.length} {t("exercices|exercises|تمارين")}
                      </span>
                      <span>
                        <ChartNoAxesColumn />
                        {p.experience
                          ? t("Intermédiaire|Intermediate|متوسط")
                          : t("Débutant|Beginner|مبتدئ")}
                      </span>
                    </div>
                  ) : (
                    <p>
                      {t(
                        "Prenez le temps de récupérer.|Take time to recover.|خذ وقتك للراحة.",
                      )}
                    </p>
                  )}
                  <button
                    className="primary start"
                    onClick={() =>
                      done ? move(3) : list.length ? start(list) : move(1)
                    }
                  >
                    {!done && !!list.length && (
                      <Play fill="currentColor" size={21} />
                    )}{" "}
                    {done
                      ? t("Voir mes progrès|View progress|عرض التقدم")
                      : list.length
                        ? t("Commencer|Start workout|ابدأ التمرين")
                        : t("Mon planning|My schedule|جدولي")}
                    <ChevronRight className="arrow" />
                  </button>
                </div>
              </section>
            </div>
            <div className="quickActions">
              <button className="link" onClick={() => chat(true)}>
                <MessageCircle />
                {t("Mon assistant|My assistant|مساعدي")}
              </button>
              <button className="link" onClick={() => check(true)}>
                <Camera />
                {t("Tester la caméra|Test camera|اختبار الكاميرا")}
              </button>
              <button className="link" onClick={settings}>
                <Settings2 />
                {t("Mon programme|My plan|برنامجي")}
              </button>
            </div>
            <AssessmentButton onApplied={() => move(1, today)} />
            <div className="cards">
              <section className="panel">
                <button className="heading" onClick={() => move(1)}>
                  <span className="tile">
                    <CalendarDays />
                  </span>
                  {t("Ma semaine|My week|أسبوعي")}
                  <ChevronRight className="arrow" />
                </button>
                <div className="week">
                  {weekDays.map((d) => {
                    const trained = data.workouts.some(
                        (w) => w.date === key(d) && w.sets.length,
                      ),
                      planned = plan(data, d).length > 0;
                    return (
                      <button
                        key={key(d)}
                        className={key(d) === key(today) ? "current" : ""}
                        onClick={() => move(1, d)}
                        aria-label={
                          fmt(d, { dateStyle: "long" }) +
                          " " +
                          t(
                            trained
                              ? "Terminée|Completed|مكتمل"
                              : planned
                                ? tabs[1]
                                : "Repos|Rest|راحة",
                          )
                        }
                      >
                        <small>
                          {fmt(d, { weekday: "short" }).replace(".", "")}
                        </small>
                        <strong>{fmt(d, { day: "numeric" })}</strong>
                        {trained ? (
                          <Check />
                        ) : planned ? (
                          <Dumbbell />
                        ) : (
                          <Leaf />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="row footer">
                  <span>
                    {completed}{" "}
                    {t(
                      completed === 1
                        ? "jour actif|active day|يوم نشط"
                        : "jours actifs|active days|أيام نشطة",
                    )}
                  </span>
                  <button className="link" onClick={() => move(1)}>
                    {t("Voir le planning|View schedule|عرض الجدول")}
                    <ArrowRight className="arrow" />
                  </button>
                </div>
                {(p.routine === "assessed" ||
                  p.routine === "fourThree" ||
                  p.weight ||
                  data.measurements.length > 0) && (
                  <button className="soft wide" onClick={() => move(3)}>
                    <ChartNoAxesColumn />
                    {t(
                      weekDays.some((d) =>
                        data.measurements.some((m) => m.date === key(d)),
                      )
                        ? "Bilan de la semaine|Weekly review|حصيلة الأسبوع"
                        : "Bilan et pesée de la semaine|Weekly review and weigh-in|حصيلة الأسبوع والوزن",
                    )}
                  </button>
                )}
              </section>
            </div>
          </>
        ) : tab === 1 ? (
          <Training
            key={data.workouts.at(-1)?.id}
            date={date}
            select={select}
            start={start}
          />
        ) : tab === 2 ? (
          <Family today={today} start={start} />
        ) : (
          <Progress today={today} start={start} />
        )}
      </main>
      {coach && <Coach close={() => chat(false)} start={start} />}
      {checkCamera && <CameraCheck close={() => check(false)} />}
      {language && (
        <Modal close={() => setLang(false)} title={t("Langue|Language|اللغة")}>
          <Languages
            language={l}
            change={async (lang) => {
              if (
                await save({
                  ...data,
                  profile: {
                    ...p,
                    lang,
                    voice: p.voice === p.lang ? lang : p.voice,
                  },
                })
              )
                setLang(false);
            }}
          />
        </Modal>
      )}
      {(session || draft) && (
        <WorkoutScreen
          draft={draft}
          ids={session || [draft?.sets[0]?.exercise || "warm"]}
          close={exitSession}
          saved={(day) => {
            exitSession();
            move(1, new Date(day + "T12:00"));
          }}
        />
      )}
    </>
  );
}
const root = createRoot(document.getElementById("root")!);
function renderLocation() {
  const review = /^#review=([a-f0-9]{64})$/.exec(location.hash)?.[1];
  if (review) history.replaceState(null, "", "/");
  root.render(
    review ? (
      <Access key={review} initial="review" review={review} />
    ) : installPage ? (
      <Install />
    ) : (
      <App />
    ),
  );
}
renderLocation();
window.addEventListener("hashchange", renderLocation);
if (import.meta.env.PROD && "serviceWorker" in navigator)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
