import { useEffect, useState, useRef, useCallback } from "react";
import { RefreshCw, UserRound, CircleCheck } from "lucide-react";
import { useApp, api } from "./ui";
import { type FamilyState, key } from "./data";
import { exercise } from "./library";

export function Family({ today }: { today: Date }) {
  const { id, p, signed, google, t, fmt, num } = useApp();
  const [family, setFamily] = useState<FamilyState>();
  const [name, setName] = useState(p.name.slice(0, 40));
  const [code, setCode] = useState("");
  const [invite, setInvite] = useState("");
  const [viewer, setViewer] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"share" | "follow">();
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
    setCode("");
    setViewer("");
    setInvite("");
    setProblem("");
  }
  async function act(
    action: "create" | "preview" | "share" | "revoke",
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
      if (action === "create") setInvite(result.code);
      else if (action === "preview") setViewer(result.label);
      else {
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
  const header = <h1>{t("Famille|Family|العائلة")}</h1>;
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
      {family?.following.map((person) => (
        <section className="panel stack" key={person.id}>
          <h2>
            <bdi>{person.name}</bdi>
          </h2>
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
                      {set.seconds
                        ? num(set.seconds) + " " + t("s|s|ث")
                        : num(set.reps) + " " + t("rép.|reps|تكرارات")}
                      {set.load
                        ? " · " + num(set.load) + " " + t("kg|kg|كغ")
                        : ""}
                    </strong>
                  </div>
                ))}
              </details>
            ))}
          </div>
          <button disabled={busy} onClick={() => act("revoke", person.id)}>
            {t("Ne plus suivre|Stop following|إلغاء المتابعة")}
          </button>
        </section>
      ))}
      {family?.sharing.map((person) => (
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
            <h2>{mode === "share" ? share : follow}</h2>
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
            {mode === "follow" ? (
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
                  onClick={() => act("create")}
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
                      {t(
                        "Ce proche verra vos 30 dernières séances enregistrées, y compris les prochaines. Il verra dates, durées, exercices, répétitions et charges. Vos vidéos et notes restent privées. Arrêtez le partage à tout moment.|This person can view your last 30 saved workouts, including future sessions. They see dates, duration, exercises, reps and weights. Video and notes stay private. Stop sharing anytime.|سيرى هذا الشخص آخر ٣٠ جلسة محفوظة بما فيها الجلسات القادمة والتواريخ والمدد والتمارين والتكرارات والأوزان. تبقى الملاحظات والفيديو خاصة ويمكنك إيقاف المشاركة متى شئت.",
                      )}
                    </p>
                    <button
                      className="primary"
                      disabled={busy || !name.trim()}
                      onClick={() => act("share")}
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
