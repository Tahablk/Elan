import { Equipment, Slider } from "./Controls";
import { useState, useRef, useEffect } from "react";
import {
  api,
  confirmDelete,
  Languages,
  Modal,
  privacy,
  safety,
  useApp,
} from "./ui";
import { tr, key, week, type Profile } from "./data";
import {
  catalog,
  eligible,
  exercise,
  gear,
  profileNote,
  switchVenue,
  goals,
  limits,
  plan,
} from "./library";
import { Speaker } from "./voice";
export function Settings({ close }: { close: () => void }) {
  const { data, p, id, google, signed, speech, save } = useApp();
  const [draft, set] = useState({ ...p }),
    [step, next] = useState(0),
    [extra, add] = useState(""),
    [weights, setWeights] = useState(p.weights),
    [notice, message] = useState("");
  const sample = useRef<Speaker | null>(null);
  useEffect(
    () => () => sample.current?.stop(),
    [step, draft.voice, draft.volume],
  );
  const update = (patch: Partial<Profile>) => set({ ...draft, ...patch });
  const t = (s: string) => tr(draft.lang, s);
  function choices(
    k: "gear" | "limits" | "avoid",
    options: Record<string, string>,
  ) {
    return (
      <div className="wrap">
        {Object.entries(options).map(([v, label]) => (
          <label key={v} className="choice">
            <input
              type="checkbox"
              checked={draft[k].includes(v)}
              onChange={(e) =>
                update({
                  [k]: e.target.checked
                    ? [...draft[k], v]
                    : draft[k].filter((i) => i !== v),
                })
              }
            />
            {t(label)}
          </label>
        ))}
      </div>
    );
  }
  const custom = draft.gear.filter((g) => !(g in gear));
  const parsed = weights;
  const valid = parsed.length <= 50 && parsed.every((w) => w > 0 && w <= 600);
  const fresh = {
    ...data,
    measurements:
      draft.weight && draft.weight !== p.weight
        ? [
            ...data.measurements.filter((m) => m.date !== key(new Date())),
            { date: key(new Date()), weight: draft.weight },
          ]
        : data.measurements,
    profile: { ...draft, weights: parsed, setup: true },
    plans: data.plans,
  };
  const steps = [
    "Mon profil|My profile|ملفي",
    "Planning et matériel|Schedule and equipment|الجدول والمعدات",
    "Mouvements|Movement|الحركة",
    "Mon programme|My plan|برنامجي",
  ];
  async function remove(history: boolean) {
    if (!confirm(t(confirmDelete))) return;
    if (history) {
      if (
        await save({
          ...data,
          workouts: [],
          measurements: [],
          checks: [],
          assessmentDraft: null,
          profile: {
            ...p,
            weight: null,
            testedExercises: [],
            routine: p.routine === "assessed" ? "custom" : p.routine,
          },
        })
      )
        close();
      return;
    }
    try {
      await api("account", { id }, "DELETE");
      location.reload();
    } catch {
      message(t("Réessayez|Retry|حاول مجدداً"));
    }
  }
  return (
    <Modal title={t(steps[step]) + " · " + (step + 1) + "/4"} close={close}>
      <div className="stack" dir={draft.lang === "ar" ? "rtl" : "ltr"}>
        {step === 0 && (
          <>
            <div className="identity">
              <div className="initial">
                {draft.name.trim().charAt(0).toUpperCase() || "É"}
              </div>
              <div>
                <h3>{draft.name || t("Mon profil|My profile|ملفي")}</h3>
                <span>{t(goals[draft.goal])}</span>
                <p>
                  {draft.weight ? draft.weight + " kg · " : ""}
                  {data.workouts.filter((w) => w.sets.length).length}{" "}
                  {t("séances|workouts|جلسات")}
                </p>
              </div>
            </div>
            <Languages
              language={draft.lang}
              change={(lang) =>
                update({
                  lang,
                  voice: draft.voice === draft.lang ? lang : draft.voice,
                })
              }
            />
            <label>
              {t("Prénom|First name|الاسم")}
              <input
                maxLength={50}
                value={draft.name}
                onChange={(e) => update({ name: e.target.value })}
              />
            </label>
            <fieldset>
              <legend>
                {t(
                  "Genre et photo d’accueil *|Gender and home photo *|الجنس وصورة الصفحة الرئيسية *",
                )}
              </legend>
              <div className="wrap">
                {(
                  [
                    ["woman", "Femme|Woman|امرأة"],
                    ["man", "Homme|Man|رجل"],
                    [null, "Non précisé|Unspecified|غير محدد"],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    type="button"
                    className={draft.gender === v ? "primary" : "soft"}
                    key={label}
                    aria-pressed={draft.gender === v}
                    onClick={() => update({ gender: v })}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
            </fieldset>
            {(["age", "height"] as const).map((field) => {
              const label = t(
                field === "age"
                  ? "Âge|Age|العمر"
                  : "Taille (cm)|Height (cm)|الطول (سم)",
              );
              return (
                <div key={field}>
                  <label className="choice">
                    <input
                      type="checkbox"
                      checked={draft[field] !== null}
                      onChange={(e) =>
                        update({
                          [field]: e.target.checked
                            ? field === "age"
                              ? 50
                              : 170
                            : null,
                        })
                      }
                    />
                    {label} *
                  </label>
                  {draft[field] !== null && (
                    <Slider
                      label={label}
                      value={draft[field]!}
                      change={(n) => update({ [field]: n })}
                      min={field === "age" ? 16 : 1}
                      max={field === "age" ? 120 : 300}
                    />
                  )}
                </div>
              );
            })}
            <label className="choice">
              <input
                type="checkbox"
                checked={draft.weight !== null}
                onChange={() =>
                  update({
                    weight:
                      draft.weight === null
                        ? (data.measurements.at(-1)?.weight ?? 70)
                        : null,
                  })
                }
              />
              {t("Suivre mon poids|Track my weight|تتبع وزني")}
            </label>
            {draft.weight !== null && (
              <Slider
                label={t("Poids (kg)|Body weight (kg)|الوزن (كغ)")}
                value={draft.weight}
                step={0.1}
                min={1}
                max={Math.max(200, draft.weight)}
                change={(weight) => update({ weight })}
                unit="kg"
              />
            )}
            <small>{t("* Facultatif|* Optional|* اختياري")}</small>
            <label>
              {t("Objectif|Goal|الهدف")}
              <select
                value={draft.goal}
                onChange={(e) =>
                  update({ goal: e.target.value as Profile["goal"] })
                }
              >
                {Object.entries(goals).map(([k, v]) => (
                  <option key={k} value={k}>
                    {t(v)}
                  </option>
                ))}
              </select>
            </label>
            <label className="choice">
              <input
                type="checkbox"
                checked={draft.experience}
                onChange={() => update({ experience: !draft.experience })}
              />
              {t(
                "Je pratique régulièrement|I exercise regularly|أتمرن بانتظام",
              )}
            </label>
            <small>{t(profileNote(draft))}</small>
            <details open={p.setup}>
              <summary>
                {t(
                  "Voix et accessibilité|Voice and accessibility|الصوت وإمكانية الوصول",
                )}
              </summary>
              <div className="stack">
                <label>
                  {t("Voix du coach|Coach voice|صوت المدرب")}
                  <select
                    value={draft.voice}
                    onChange={(e) =>
                      update({ voice: e.target.value as Profile["voice"] })
                    }
                  >
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                    <option value="ar">العربية</option>
                  </select>
                </label>
                <label>
                  {t("Volume|Volume|مستوى الصوت")}{" "}
                  {Math.round(draft.volume * 100)}%
                  <input
                    type="range"
                    dir="ltr"
                    min="0"
                    max="1"
                    step=".05"
                    value={draft.volume}
                    onChange={(e) => update({ volume: +e.target.value })}
                  />
                </label>
                {speech && (
                  <label className="choice">
                    <input
                      type="checkbox"
                      checked={draft.cloud}
                      onChange={() => update({ cloud: !draft.cloud })}
                    />
                    {t(
                      "Si nécessaire, envoyer les phrases à Google Cloud pour la voix|If needed, send cues to Google Cloud for speech|عند الحاجة أرسل العبارات إلى جوجل كلاود للنطق",
                    )}
                  </label>
                )}
                <button
                  className="soft"
                  disabled={!draft.volume}
                  onClick={() => {
                    sample.current?.stop();
                    sample.current = new Speaker(
                      draft.voice,
                      draft.volume,
                      false,
                      () =>
                        message(
                          t(
                            "Voix indisponible|Voice unavailable|الصوت غير متاح",
                          ),
                        ),
                    );
                    sample.current.explain("warm");
                  }}
                >
                  {t(
                    "Tester la voix du coach|Test coach voice|تجربة صوت المدرب",
                  )}
                </button>
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={draft.large}
                    onChange={() => update({ large: !draft.large })}
                  />
                  {t("Texte agrandi|Large text|نص كبير")}
                </label>
              </div>
            </details>
          </>
        )}
        {step === 1 && (
          <>
            <fieldset className="stack">
              <legend>
                {t("Où vous entraînez-vous ?|Where do you train?|أين تتمرن؟")}
              </legend>
              <div className="wrap testOptions">
                {(["home", "gym"] as const).map((place) => (
                  <button
                    key={place}
                    aria-pressed={(draft.venue ?? "home") === place}
                    onClick={() => set(switchVenue(draft, place))}
                  >
                    {t(
                      place === "gym"
                        ? "En salle|Gym|النادي"
                        : "À la maison|Home|المنزل",
                    )}
                  </button>
                ))}
              </div>
              <small>
                {t(
                  "Vérifiez le matériel ci-dessous. Chaque lieu garde sa liste.|Check the equipment below. Each location remembers its list.|راجع المعدات أدناه. يحتفظ كل مكان بقائمته.",
                )}
              </small>
            </fieldset>
            {draft.routine === "assessed" && (
              <label className="choice">
                <input
                  type="checkbox"
                  checked
                  onChange={() => update({ routine: "custom" })}
                />
                {t(
                  "Programme personnalisé actif. Décochez pour revenir au planning libre.|Personalized plan active. Uncheck to return to a custom schedule.|البرنامج الشخصي نشط. أزل التحديد للعودة للجدول العادي.",
                )}
              </label>
            )}
            {draft.routine === "fourThree" && (
              <p>
                {t(
                  "4 jours de renforcement et 3 de marche. Modifier les jours rétablit le planning libre.|4 strength days and 3 walks. Changing days restores a custom schedule.|٤ أيام قوة و٣ للمشي. تغيير الأيام يعيد الجدول العادي.",
                )}
              </p>
            )}
            <h3>{t("Jours d’entraînement|Training days|أيام التدريب")}</h3>
            <div className="wrap">
              {week(new Date()).map((d) => (
                <button
                  key={d.getDay()}
                  aria-pressed={draft.days.includes(d.getDay())}
                  onClick={() =>
                    update({
                      routine:
                        draft.routine === "assessed" ? "assessed" : "custom",
                      days: draft.days.includes(d.getDay())
                        ? draft.days.filter((n) => n !== d.getDay())
                        : [...draft.days, d.getDay()],
                    })
                  }
                >
                  {d.toLocaleDateString(draft.lang, { weekday: "short" })}
                </button>
              ))}
            </div>
            <label>
              {t(
                "Durée souhaitée (min)|Preferred duration (min)|المدة المفضلة (د)",
              )}
              <select
                value={draft.minutes}
                onChange={(e) => update({ minutes: +e.target.value })}
              >
                {[5, 10, 15, 20, 30, 45, 60].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <h3>{t("Mon matériel|My equipment|معداتي")}</h3>
            {choices("gear", {
              ...gear,
              ...Object.fromEntries(custom.map((s) => [s, s])),
            })}
            <div className="row">
              <input
                aria-label={t("Matériel|Equipment|معدات")}
                placeholder={t("Autre matériel|Other equipment|معدات أخرى")}
                maxLength={40}
                value={extra}
                onChange={(e) => add(e.target.value)}
              />
              <button
                className="soft"
                disabled={!extra.trim() || draft.gear.includes(extra.trim())}
                onClick={() => {
                  update({ gear: [...draft.gear, extra.trim()] });
                  add("");
                }}
              >
                {t("Ajouter|Add|إضافة")}
              </button>
            </div>
            {draft.gear.includes("dumbbell") && (
              <Equipment values={weights} change={setWeights} />
            )}
            {!valid && (
              <p>{t("Vérifiez les poids|Check the weights|تحقق من الأوزان")}</p>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <h3>
              {t("Limitations à respecter|Movement limitations|قيود الحركة")}
            </h3>
            {choices("limits", limits)}
            {draft.limits.includes("seated") &&
              !draft.gear.includes("chair") && (
                <button
                  className="soft"
                  onClick={() => update({ gear: [...draft.gear, "chair"] })}
                >
                  {t(
                    "Ajouter une chaise stable pour les exercices assis|Add a stable chair for seated exercises|أضف كرسياً ثابتاً لتمارين الجلوس",
                  )}
                </button>
              )}
            <details>
              <summary>
                {t("Mouvements à éviter|Movements to avoid|حركات أتجنبها")}
              </summary>
              {choices(
                "avoid",
                Object.fromEntries(catalog.map((e) => [e.id, e.name])),
              )}
            </details>
            <label>
              {t("Amplitude de détection|Tracking range|مدى التتبع")}
              <select
                value={draft.range}
                onChange={(e) => update({ range: +e.target.value })}
              >
                <option value={0.85}>{t("Souple|Gentle|مرن")}</option>
                <option value={1}>{t("Normale|Standard|عادي")}</option>
                <option value={0.7}>{t("Réduite|Reduced|محدود")}</option>
              </select>
            </label>
            <p>{t(privacy)}</p>
            <p>{t(safety)}</p>
          </>
        )}
        {step === 3 && (
          <>
            <p>
              {t(
                "Ajustez chaque séance dans Entraînement. Les séances modifiées sont conservées et filtrées selon votre matériel.|Edit each session in Training. Edited dates are kept and filtered by equipment.|عدّل كل جلسة في التدريب. نحفظ الجلسات المعدلة حسب المعدات المتاحة.",
              )}
            </p>
            {!eligible(draft).length && (
              <p>
                {t(
                  "Aucun mouvement compatible.|No matching movements.|لا توجد حركات مناسبة.",
                )}
              </p>
            )}
            {week(new Date()).map((d) => (
              <div key={d.getDay()}>
                <strong>
                  {d.toLocaleDateString(draft.lang, { weekday: "long" })}
                </strong>
                <p>
                  {plan(fresh, d)
                    .map((v) => t(exercise(v).name))
                    .join(" · ") || t("Repos|Rest|راحة")}
                </p>
              </div>
            ))}
          </>
        )}
        {notice && <p role="status">{notice}</p>}
        <div className="row">
          {step > 0 && (
            <button className="soft" onClick={() => next(step - 1)}>
              {t("Retour|Back|رجوع")}
            </button>
          )}
          <button
            className="primary grow"
            disabled={
              !valid ||
              (draft.age !== null &&
                (draft.age < 16 ||
                  draft.age > 120 ||
                  !Number.isInteger(draft.age))) ||
              (draft.height !== null &&
                (draft.height <= 0 || draft.height > 300)) ||
              (draft.weight !== null &&
                (draft.weight <= 0 || draft.weight > 600))
            }
            onClick={async () => {
              if (step < 3) next(step + 1);
              else if (await save(fresh)) close();
              document.querySelector("dialog")?.scrollTo(0, 0);
            }}
          >
            {t(
              step === 3 ? "Enregistrer|Save|حفظ" : "Continuer|Continue|متابعة",
            )}
          </button>
        </div>
        {step === 0 && (
          <>
            <hr />
            <p>
              {signed
                ? t(
                    "Compte Google connecté|Signed in with Google|متصل بحساب جوجل",
                  )
                : t(
                    "Profil invité lié à ce navigateur. Connectez-vous pour synchroniser. Un compte existant ouvre son propre historique.|Guest profile tied to this browser. Sign in to sync. Existing accounts open their own history.|ملف ضيف مرتبط بهذا المتصفح. سجّل الدخول للمزامنة. يفتح الحساب الموجود سجله الخاص.",
                  )}
            </p>
            {signed ? (
              <button
                className="soft"
                onClick={async () => {
                  await api("logout", {});
                  location.reload();
                }}
              >
                {t("Se déconnecter|Sign out|تسجيل الخروج")}
              </button>
            ) : google ? (
              <a className="button soft" href="/api/login">
                {t(
                  "Continuer avec Google|Continue with Google|الدخول باستخدام جوجل",
                )}
              </a>
            ) : (
              <small>
                {t(
                  "Connexion Google non configurée sur ce serveur.|Google sign-in is not configured on this server.|تسجيل الدخول بجوجل غير مهيأ على الخادم.",
                )}
              </small>
            )}
            <details>
              <summary>
                {t(
                  "Données et confidentialité|Data and privacy|البيانات والخصوصية",
                )}
              </summary>
              <p>
                {t(
                  "Assistant de bien-être, sans fonction médicale. Consultez un professionnel pour vos besoins spécifiques.|Wellness assistant without medical functions. Consult a professional about individual needs.|مساعد للياقة دون وظائف طبية. استشر مختصاً لاحتياجاتك الشخصية.",
                )}
              </p>
              <p>{t(privacy)}</p>
              <button className="dangerText" onClick={() => remove(true)}>
                {t("Effacer mon historique|Clear my history|مسح السجل")}
              </button>
              <button className="dangerText" onClick={() => remove(false)}>
                {t("Supprimer mon compte|Delete my account|حذف الحساب")}
              </button>
            </details>
          </>
        )}
      </div>
    </Modal>
  );
}
