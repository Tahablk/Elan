import { tiers } from "./muscleLevels";
import { muscles, type Region } from "./more";
import { useApp } from "./ui";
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
export function Anatomy({
  region,
  select,
  score,
}: {
  region: Region;
  select: (r: Region) => void;
  score: (r: Region) => number;
}) {
  const { t } = useApp();
  return (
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
                  n = score(r);
                return (
                  <path
                    key={r}
                    d={path}
                    data-muscle={r}
                    data-level={n}
                    fill={tiers[n].color}
                    stroke={region === r ? "#112f32" : "white"}
                    strokeWidth={region === r ? "1.65" : ".8"}
                    onClick={() => select(r)}
                  >
                    <title>
                      {t(muscles[r])} · {t(tiers[n].name)}
                    </title>
                  </path>
                );
              })}
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}

export function LevelMark({ level }: { level: number }) {
  return (
    <i
      className={level === 4 ? "levelMark diamond" : "levelMark"}
      style={{ background: tiers[level].color }}
      aria-hidden="true"
    />
  );
}
export function LevelKey() {
  const { t, num } = useApp();
  return (
    <details className="levelKey">
      <summary>
        <span>{t("Semaines actives|Active weeks|أسابيع النشاط")}</span>
        {tiers.map((tier, n) => (
          <span key={n} title={t(tier.name)}>
            <LevelMark level={n} />
            {num(n)}
          </span>
        ))}
      </summary>
      <p>
        {t(
          "Sur les 28 derniers jours, chaque période de 7 jours avec un test ou une série de renforcement compte une fois par zone. La couleur indique la régularité. Le test indique les répétitions et la charge.|Over the last 28 days, each 7-day period with a test or strength set counts once per area. Color shows consistency. Tests show reps and load.|خلال آخر ٢٨ يوما تحتسب كل فترة من ٧ أيام فيها اختبار أو مجموعة تقوية مرة واحدة لكل منطقة. يوضح اللون الانتظام ويبين الاختبار التكرارات والوزن.",
        )}
      </p>
      <div>
        {tiers.map((tier, n) => (
          <span key={n}>
            <LevelMark level={n} />
            {num(n)} · {t(tier.name)}
          </span>
        ))}
      </div>
    </details>
  );
}
