import { totals } from "./Review";
import { useEffect, useState, useRef, useCallback } from "react";
import { RefreshCw, UserRound, CircleCheck } from "lucide-react";
import { useApp, api } from "./ui";
import { type FamilyState, key } from "./data";
import { eligible, exercise } from "./library";

export function Family({
  today,
  start,
}: {
  today: Date;
  start: (ids: string[]) => void;
}) {
  const { id, p, signed, google, t, fmt, num, data } = useApp();
  const [family, setFamily] = useState<FamilyState>();
  const [name, setName] = useState(p.name.slice(0, 40));
  const [code, setCode] = useState("");
  const [invite, setInvite] = useState("");
  const [viewer, setViewer] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"share" | "follow" | "friend" | "monitor">();
  const [mutual, twoWay] = useState(false);
  const own = totals(data.workouts, today);
  const allowed = new Set(eligible(p).map((e) => e.id));
  const [selected, select] = useState("");
  const friendText = t(
    "Vous partagerez tous les deux vos 30 dernières séances et les prochaines, avec exercices, charges et répétitions. Le poids du corps reste privé. Chacun peut arrêter le partage.|Both of you will share your latest 30 workouts and future workouts, including exercises, loads and reps. Body weight stays private. Either can stop sharing.|ستتشاركان آخر ٣٠ جلسة والجلسات القادمة بما فيها التمارين والأثقال والتكرارات. وزن الجسم خاص ويمكن إلغاء المشاركة.",
  );
  const request = useRef(0);
  const refresh = useCallback(async () => {
    if (!signed || document.hidden) return;
    const seq = ++request.current;
    try {
      const data = await api("family", { id, action: "list" });
      if (seq === request.current) {
        setFamily(data);
        setProblem((prev) => (prev === "refresh" ? "" : prev));
      }
    } catch {
      if (seq === request.current) {
        setFamily(undefined);
        setProblem("refresh");
      }
    }
  }, [id, signed]);
  useEffect(() => {
    if (!signed || busy) return;
    void refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ++request.current;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refresh, signed, busy]);
  function choose(next?: typeof mode) {
    setMode(next);
    twoWay(false);
    setCode("");
    setViewer("");
    setInvite("");
    setProblem("");
  }
  async function act(
    action:
      | "create"
      | "preview"
      | "share"
      | "revoke"
      | "inviteFriend"
      | "acceptFriend"
      | "monitor",
    link?: string,
  ) {
    setBusy(true);
    setProblem("");
    try {
      const result = await api("family", {
        id,
        action,
        code,
        label: name.trim(),
        link,
      });
      if (action === "create" || action === "inviteFriend")
        setInvite(result.code);
      else if (action === "preview") {
        setViewer(result.label);
        twoWay(!!result.friend);
      } else {
        setFamily(result);
        choose();
      }
    } catch (e) {
      if (e instanceof Error && e.message === "404") {
        setProblem("expired");
        setViewer("");
      } else setProblem("offline");
    } finally {
      setBusy(false);
    }
  }
  const follow = t(
    "Suivre un proche|Follow a family member|متابعة أحد أفراد العائلة",
  );
  const share = t("Partager mes séances|Share my workouts|مشاركة جلساتي");
  const header = (
    <h1>{t("Famille et amis|Family and friends|العائلة والأصدقاء")}</h1>
  );
  if (!signed)
    return (
      <section className="panel stack">
        {header}
        <p>
          {t(
            "Connectez-vous avec votre propre compte Google pour partager ou suivre des séances.|Sign in with your own Google account to share or follow workouts.|سجّل الدخول بحسابك في جوجل لمشاركة الجلسات أو متابعتها.",
          )}
        </p>
        {google && (
          <a className="button primary" href="/api/login">
            <UserRound />
            {t(
              "Continuer avec Google|Continue with Google|الدخول باستخدام جوجل",
            )}
          </a>
        )}
      </section>
    );
  return (
    <div className="family stack">
      <div className="row wrap">
        {header}
        <button className="soft" disabled={busy} onClick={refresh}>
          <RefreshCw size={18} />
          {t("Actualiser|Refresh|تحديث")}
        </button>
      </div>
      {(problem === "offline" || problem === "refresh") && (
        <p role="alert">
          {t(
            "Vérifiez votre connexion et réessayez.|Check your connection and try again.|تحقق من الاتصال وحاول مجددًا.",
          )}
        </p>
      )}
      {!mode && family?.roster && (
        <section className="panel stack roster">
          <strong>
            {t("Espace coach|Coach dashboard|لوحة المدرب")} ·{" "}
            {family.roster.filter((r) => r.link).length} /{" "}
            {family.roster.length}
          </strong>
          <small>
            {t(
              "Tous les comptes connectés. Seules les séances partagées sont visibles.|All registered accounts. Only shared workouts are visible.|جميع الحسابات. تظهر الجلسات المشتركة فقط.",
            )}
          </small>
          {family.roster.map((person, i) => {
            const entry = family.following.find((f) => f.id === person.link);
            return (
              <div key={i} className="row wrap">
                <bdi>{person.name}</bdi>
                {entry ? (
                  <button
                    className="soft"
                    aria-pressed={selected === entry.id}
                    onClick={() =>
                      select(selected === entry.id ? "" : entry.id)
                    }
                  >
                    {totals(entry.workouts, today).workouts}{" "}
                    {t("cette semaine|this week|هذا الأسبوع")}
                  </button>
                ) : (
                  <small>{t("Privé|Private|خاص")}</small>
                )}
              </div>
            );
          })}
        </section>
      )}
      {family?.monitor === "available" && !mode && (
        <button className="soft" onClick={() => choose("monitor")}>
          {t("Partager avec mon coach|Share with coach|مشاركة مع مدربي")}
        </button>
      )}
      {!mode && (
        <div className="row wrap friendActions">
          <button className="primary grow" onClick={() => choose("friend")}>
            {t("Ajouter un ami|Add a friend|إضافة صديق")}
          </button>
          <button className="soft grow" onClick={() => choose("share")}>
            {t("Saisir un code|Enter code|إدخال رمز")}
          </button>
        </div>
      )}
      {!mode &&
        family?.following
          .filter(
            (f) =>
              !family.following.some((a) => a.id === selected) ||
              f.id === selected,
          )
          .map((person) => (
            <section className="panel stack" key={person.id}>
              <h2>
                <bdi>{person.name}</bdi>
              </h2>
              <small>
                {t(
                  person.friend
                    ? "Ami · Partage mutuel|Friend · Mutual sharing|صديق · مشاركة متبادلة"
                    : "Suivi|Following|متابعة",
                )}
              </small>
              <div className="compare">
                <strong>{t("Cette semaine|This week|هذا الأسبوع")}</strong>
                <b>{t("Moi|Me|أنا")}</b>
                <bdi>{person.name}</bdi>
                {["days", "count", "minutes"].map((field, i) => (
                  <div key={field}>
                    <span>
                      {t(
                        [
                          "Jours actifs|Active days|أيام النشاط",
                          "Séries|Sets|المجموعات",
                          "Minutes|Minutes|الدقائق",
                        ][i],
                      )}
                    </span>
                    <b>{own[field as "days" | "count" | "minutes"]}</b>
                    <b>
                      {
                        totals(person.workouts, today)[
                          field as "days" | "count" | "minutes"
                        ]
                      }
                    </b>
                  </div>
                ))}
              </div>
              {person.workouts.some((w) => w.date === key(today)) ? (
                <strong className="wrap">
                  <CircleCheck color="var(--teal)" />
                  {t(
                    "Séance enregistrée aujourd’hui|Trained today|تم تسجيل جلسة اليوم",
                  )}
                </strong>
              ) : (
                <p>
                  {t(
                    "Aucune séance enregistrée aujourd’hui|No saved workout today|لا توجد جلسة مسجلة اليوم",
                  )}
                </p>
              )}
              <div>
                {person.workouts.map((workout, i) => (
                  <details key={i} open={i === 0}>
                    <summary>
                      {fmt(new Date(workout.date + "T12:00:00"), {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}{" "}
                      · {num(Math.floor(workout.seconds / 60))} {t("min|min|د")}{" "}
                      {num(workout.seconds % 60)} {t("s|s|ث")}
                    </summary>
                    {workout.sets.map((set, j) => (
                      <div className="row wrap" key={j}>
                        <span>
                          {t(exercise(set.exercise)?.name ?? set.exercise)}
                        </span>
                        <strong>
                          {set.exercise === "walk"
                            ? num((set.seconds ?? 0) / 60) + " min"
                            : set.seconds
                              ? num(set.seconds) + " " + t("s|s|ث")
                              : num(set.reps) + " " + t("rép.|reps|تكرارات")}
                          {set.load
                            ? " · " + num(set.load) + " " + t("kg|kg|كغ")
                            : ""}
                        </strong>
                      </div>
                    ))}
                    {(() => {
                      const ids = [
                        ...new Set(workout.sets.map((s) => s.exercise)),
                      ];
                      const list = ids.filter((id) => allowed.has(id));
                      return (
                        <button
                          className="soft wide"
                          disabled={!list.length}
                          onClick={() => start(list)}
                        >
                          {t(
                            "Essayer les exercices compatibles|Try compatible exercises|جرب التمارين المناسبة",
                          )}{" "}
                          · {list.length}/{ids.length}
                        </button>
                      );
                    })()}
                  </details>
                ))}
              </div>
              <button disabled={busy} onClick={() => act("revoke", person.id)}>
                {t(
                  person.friend
                    ? "Retirer cet ami|Remove friend|إزالة الصديق"
                    : "Ne plus suivre|Stop following|إلغاء المتابعة",
                )}
              </button>
            </section>
          ))}
      {!mode &&
        family?.sharing.map((person) => (
          <section className="panel row wrap" key={person.id}>
            <strong>
              {t(
                "Vous partagez vos séances avec|Sharing your workouts with|تشارك جلساتك مع",
              )}{" "}
              <bdi>{person.name}</bdi>
            </strong>
            <button
              disabled={busy}
              className="dangerText"
              onClick={() => act("revoke", person.id)}
            >
              {t("Arrêter le partage|Stop sharing|إيقاف المشاركة")}
            </button>
          </section>
        ))}
      <section className="panel stack">
        {!mode ? (
          <>
            <p>
              {t(
                "Chaque personne utilise son propre compte. Vous décidez qui peut consulter vos séances.|Everyone uses a separate account. You choose who can see your workouts.|لكل شخص حسابه الخاص. أنت تختار من يرى جلساتك.",
              )}
            </p>
            <div className="row wrap">
              <button className="primary grow" onClick={() => choose("share")}>
                {share}
              </button>
              <button className="soft grow" onClick={() => choose("follow")}>
                {follow}
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>
              {mode === "friend"
                ? t("Ajouter un ami|Add a friend|إضافة صديق")
                : mode === "monitor"
                  ? t("Mon coach|My coach|مدربي")
                  : mode === "share"
                    ? share
                    : follow}
            </h2>
            {mode === "friend" && (
              <>
                <p>{friendText}</p>
                <small>
                  {t(
                    "Donnez le code uniquement à cet ami. Il choisit Saisir un code dans Famille.|Give this code only to your friend. They choose Enter code in Family.|أعط الرمز لهذا الصديق فقط ليختار إدخال رمز في العائلة.",
                  )}
                </small>
              </>
            )}
            {mode === "follow" && (
              <p>
                {t(
                  "Donnez ce code à un seul proche. Sur son téléphone, il choisit Famille puis Partager mes séances. Créez un nouveau code pour chaque personne.|Give the code to one person. On their phone, they choose Family then Share my workouts. Create a new code for each person.|أعط الرمز لشخص واحد ليختار العائلة ثم مشاركة جلساتي على هاتفه. أنشئ رمزًا جديدًا لكل شخص.",
                )}
              </p>
            )}
            {!invite && (
              <label>
                {t("Votre prénom|Your first name|اسمك الأول")}
                <input
                  autoComplete="given-name"
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
            )}
            {mode === "monitor" ? (
              <>
                <p>
                  {t(
                    "L’administrateur qui approuve les connexions verra vos 30 dernières séances et les prochaines, dates, exercices, charges et répétitions. Vous pouvez retirer cet accès à tout moment. Poids du corps et notes privés.|The sign-in approver can see your last 30 workouts and future sessions, dates, exercises, loads and reps. Revoke at any time. Body weight and notes stay private.|سيرى مسؤول الدخول آخر ٣٠ جلسة والجلسات التالية والتواريخ والتمارين والأثقال والتكرارات. يمكنك الإلغاء متى شئت. الوزن والملاحظات خاصة.",
                  )}
                </p>
                <button
                  className="primary"
                  disabled={!name.trim() || busy}
                  onClick={() => act("monitor")}
                >
                  {t("Autoriser le suivi|Allow monitoring|السماح بالمتابعة")}
                </button>
              </>
            ) : mode === "follow" || mode === "friend" ? (
              <>
                {invite && (
                  <div className="cue" role="status">
                    <strong dir="ltr" className="familyCode">
                      {invite.match(/.{4}/g)?.join(" ")}
                    </strong>
                    <p>
                      {t(
                        "Code à usage unique, valable 15 minutes.|One use, valid for 15 minutes.|رمز لمرة واحدة صالح لمدة ١٥ دقيقة.",
                      )}
                    </p>
                  </div>
                )}
                <button
                  className="primary"
                  disabled={busy || !name.trim()}
                  onClick={() =>
                    act(mode === "friend" ? "inviteFriend" : "create")
                  }
                >
                  {t(
                    invite
                      ? "Remplacer le code|Replace code|استبدال الرمز"
                      : "Créer un code|Create code|إنشاء رمز",
                  )}
                </button>
              </>
            ) : (
              <>
                <label>
                  {t(
                    "Code reçu de votre proche|Code from your family member|رمز من قريبك",
                  )}
                  <input
                    dir="ltr"
                    disabled={busy}
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={code}
                    onChange={(e) => {
                      setCode(
                        e.target.value.replace(/[\s-]/g, "").toUpperCase(),
                      );
                      setViewer("");
                      setProblem("");
                    }}
                  />
                </label>
                {problem === "expired" && (
                  <p role="alert">
                    {t(
                      "Code invalide ou expiré. Demandez un nouveau code.|Invalid or expired code. Ask for a new code.|الرمز غير صالح أو منتهي. اطلب رمزًا جديدًا.",
                    )}
                  </p>
                )}
                {viewer ? (
                  <>
                    <p>
                      {mutual
                        ? friendText
                        : t(
                            "Ce proche verra vos 30 dernières séances enregistrées, y compris les prochaines. Il verra dates, durées, exercices, répétitions et charges. Vos vidéos et notes restent privées. Arrêtez le partage à tout moment.|This person can view your last 30 saved workouts, including future sessions. They see dates, duration, exercises, reps and weights. Video and notes stay private. Stop sharing anytime.|سيرى هذا الشخص آخر ٣٠ جلسة محفوظة بما فيها الجلسات القادمة والتواريخ والمدد والتمارين والتكرارات والأوزان. تبقى الملاحظات والفيديو خاصة ويمكنك إيقاف المشاركة متى شئت.",
                          )}
                    </p>
                    <button
                      className="primary"
                      disabled={busy || !name.trim()}
                      onClick={() => act(mutual ? "acceptFriend" : "share")}
                    >
                      {t("Partager avec|Share with|المشاركة مع")}{" "}
                      <bdi>{viewer}</bdi>
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={
                      busy || !name.trim() || !/^[A-F0-9]{12}$/.test(code)
                    }
                    onClick={() => act("preview")}
                  >
                    {t("Vérifier le code|Check code|التحقق من الرمز")}
                  </button>
                )}
              </>
            )}
            <button disabled={busy} onClick={() => choose()}>
              {t(invite ? "Terminé|Done|تم" : "Annuler|Cancel|إلغاء")}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
