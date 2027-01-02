import { useRef, useState } from "react";
import { ArrowRight, Check, ChevronDown, Settings2 } from "lucide-react";
import { Anatomy } from "./Anatomy";
import { Assessment } from "./Assessment";
import { testGroups, checkRegion } from "./assessment";
import { eligible, exercise } from "./library";
import { muscles, type Region } from "./more";
import type { CheckResult } from "./data";
import { useApp } from "./ui";

const regions = Object.keys(muscles) as Region[];
const feelings = {
  easy: "Facile|Easy|سهل",
  ok: "Adapté|Comfortable|مناسب",
  hard: "Difficile|Difficult|صعب",
};
export function MuscleDashboard() {
  const { p, t, data, settings, num, fmt } = useApp();
  const groups = testGroups(eligible(p));
  const history = data.checks ?? [];
  const levels = new Map<Region, CheckResult>();
  for (const c of history) {
    const r = checkRegion(c);
    if (
      r &&
      exercise(c.exercise) &&
      (!levels.has(r) || levels.get(r)!.date <= c.date)
    )
      levels.set(r, c);
  }
  for (const r of regions) {
    const c = data.assessmentDraft?.[r];
    if (
      c &&
      exercise(c.exercise) &&
      (!levels.has(r) || levels.get(r)!.date < c.date)
    )
      levels.set(r, c);
  }
  const [picked, pick] = useState<Region>();
  const index = useRef<HTMLDetailsElement>(null);
  const [testing, test] = useState<Region>();
  const region =
    picked ??
    groups.find((g) => !levels.has(g.region))?.region ??
    groups[0]?.region ??
    "chest";
  const group = groups.find((g) => g.region === region);
  const c = levels.get(region);
  const previous =
    c &&
    history
      .filter(
        (old) =>
          checkRegion(old) === region &&
          old.exercise === c.exercise &&
          old.date < c.date &&
          old.effort === c.effort &&
          (old.reps === c.reps || old.load === c.load),
      )
      .at(-1);
  const delta =
    c && previous
      ? c.load === previous.load
        ? c.reps - previous.reps
        : Math.round((c.load - previous.load) * 10) / 10
      : undefined;
  const reps = t("rép.|reps|تكرارات");
  const value = (entry: CheckResult) =>
    entry.load
      ? num(entry.reps) + " × " + num(entry.load) + " kg"
      : num(entry.reps) + " " + reps;
  const available = (r: Region) => groups.some((g) => g.region === r);
  const status = (r: Region) =>
    levels.has(r)
      ? value(levels.get(r)!)
      : available(r)
        ? t("À tester|Untested|لم يختبر")
        : t("Voir le profil|Check profile|راجع الملف");
  return (
    <section className="muscleDashboard">
      <div className="row">
        <h2>{t("Mes niveaux|My benchmarks|مستوياتي")}</h2>
        <span className="coverage">
          <Check size={17} />
          {num(levels.size)} / {num(regions.length)}
        </span>
      </div>
      <div className="coverageBar" aria-hidden="true">
        {regions.map((r, i) => (
          <i key={r} className={i < levels.size ? "checked" : ""} />
        ))}
      </div>
      <div className="muscleFocus">
        <Anatomy
          region={region}
          select={pick}
          score={(r) => (levels.has(r) ? 4 : 0)}
        />
        <div className="levelDetail">
          <select
            aria-label={t("Muscle|Muscle|عضلة")}
            value={region}
            onChange={(e) => pick(e.target.value as Region)}
          >
            {regions.map((r) => (
              <option key={r} value={r}>
                {t(muscles[r])}
              </option>
            ))}
          </select>
          {c ? (
            <div className="benchmark" role="status">
              <strong dir="auto">{value(c)}</strong>
              <span>{t(exercise(c.exercise).name)}</span>
              <small>
                {t(feelings[c.effort])} ·{" "}
                {fmt(new Date(c.date + "T12:00"), {
                  day: "numeric",
                  month: "short",
                })}
              </small>
              {previous && delta !== undefined && (
                <small>
                  {delta > 0 ? "+" : ""}
                  {num(delta)} {previous.load === c.load ? reps : "kg"}{" "}
                  {t("à effort égal|at the same effort|بنفس الجهد")}
                </small>
              )}
            </div>
          ) : (
            <p>
              {group
                ? t(
                    "Choisissez un exercice et notez votre premier résultat.|Choose an exercise and record your first result.|اختر تمرينًا وسجّل أول نتيجة.",
                  )
                : t(
                    "Vérifiez votre matériel et vos limites.|Review equipment and movement limits.|راجع المعدات والقيود.",
                  )}
            </p>
          )}
          <button
            className="primary"
            onClick={() => (group ? test(region) : settings())}
          >
            {group ? (
              <>
                {t(
                  c
                    ? "Refaire le test|Retest|إعادة الاختبار"
                    : "Tester|Test|اختبار",
                )}
                <ArrowRight className="arrow" size={18} />
              </>
            ) : (
              <>
                <Settings2 size={18} />
                {t("Profil|Profile|الملف")}
              </>
            )}
          </button>
        </div>
      </div>
      <details className="muscleIndex" ref={index}>
        <summary>
          {t("Tous les muscles|All muscles|كل العضلات")}{" "}
          <ChevronDown size={20} />
        </summary>
        <small>
          {t(
            "Dernier test par zone. Les résultats se comparent sur le même exercice.|Last check by area. Compare results on the same exercise.|آخر اختبار لكل منطقة. قارن النتائج لنفس التمرين.",
          )}
        </small>
        <div>
          {regions.map((r) => (
            <button
              key={r}
              data-region={r}
              onClick={() => {
                pick(r);
                if (available(r)) test(r);
                else settings();
              }}
            >
              <span>{t(muscles[r])}</span>
              <small>
                {levels.has(r) && <Check size={15} />}
                {status(r)}
              </small>
            </button>
          ))}
        </div>
      </details>
      {testing && (
        <Assessment
          single={testing}
          close={() => test(undefined)}
          applied={() => {
            test(undefined);
            if (index.current) index.current.open = false;
          }}
        />
      )}
    </section>
  );
}
