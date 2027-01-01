import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { useApp } from "./ui";
import { workingLoad } from "./library";

type SliderProps = {
  label: string;
  value: number;
  change: (v: number) => void;
  max: number;
  min?: number;
  step?: number;
  unit?: string;
  compact?: boolean;
};
export function Slider({
  label,
  value,
  change,
  max,
  min = 0,
  step = 1,
  unit = "",
  compact,
}: SliderProps) {
  const { num, t } = useApp();
  const v = Math.max(min, Math.min(max, value));
  const adjust = (by: number) =>
    change(Math.max(min, Math.min(max, Math.round((v + by) * 100) / 100)));
  return (
    <div className="adjust">
      {!compact && (
        <div className="row wrap">
          <span>{label}</span>
          <strong dir="auto">
            {num(v)} {unit}
          </strong>
        </div>
      )}
      <div className="rail" dir="ltr">
        <button
          type="button"
          className="soft"
          aria-label={t("Diminuer|Decrease|خفض") + " · " + label}
          disabled={v <= min}
          onClick={() => adjust(-step)}
        >
          <Minus />
        </button>
        <input
          aria-label={label}
          aria-valuetext={num(v) + " " + unit}
          type="range"
          min={min}
          max={max}
          step={step}
          value={v}
          onChange={(e) => change(+e.target.value)}
        />
        <button
          type="button"
          className="soft"
          aria-label={t("Augmenter|Increase|زيادة") + " · " + label}
          disabled={v >= max}
          onClick={() => adjust(step)}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}
export const presetWeights = [2, 5, 7, 10, 15, 20, 22, 25, 30, 35, 40, 45, 50];
export const customWeightMax = 80;
export function Bells({
  selected,
  choose,
  options = [],
}: {
  selected: number[];
  choose: (kg: number) => void;
  options?: number[];
}) {
  const weights = [...new Set([...presetWeights, ...options])].sort(
    (a, b) => a - b,
  );
  return (
    <div className="bells" dir="ltr">
      {weights.map((kg) => {
        const h = Math.min(19, 5 + Math.sqrt(kg) * 2);
        return (
          <button
            type="button"
            key={kg}
            aria-pressed={selected.includes(kg)}
            onClick={() => choose(kg)}
          >
            <svg viewBox="0 0 64 42" aria-hidden="true">
              <rect
                x="3"
                y="18"
                width="58"
                height="6"
                rx="3"
                fill="currentColor"
              />
              {[6, 14, 42, 50].map((x) => (
                <rect
                  key={x}
                  x={x}
                  y={21 - h + (x === 6 || x === 50 ? 3 : 0)}
                  width="8"
                  height={h * 2 - (x === 6 || x === 50 ? 6 : 0)}
                  rx="3"
                  fill="currentColor"
                  opacity={x === 6 || x === 50 ? 0.72 : 1}
                />
              ))}
              <path d="M24 20h16" stroke="white" opacity=".65" />
            </svg>
            <span>{kg} kg</span>
          </button>
        );
      })}
    </div>
  );
}
export function Equipment({
  values,
  change,
}: {
  values: number[];
  change: (v: number[]) => void;
}) {
  const { t } = useApp();
  const [custom, set] = useState(1);
  const toggle = (v: number) =>
    change(
      values.includes(v)
        ? values.filter((x) => x !== v)
        : [...values, v].sort((a, b) => a - b),
    );
  return (
    <div className="stack">
      <strong>
        {t("Mes haltères · par main|My dumbbells · per hand|أثقال كل يد")}
      </strong>
      <Bells options={values} selected={values} choose={toggle} />
      <details>
        <summary>{t("Autre poids|Another weight|وزن آخر")}</summary>
        <Slider
          label={t("Poids disponible|Available weight|الوزن المتاح")}
          value={custom}
          change={set}
          min={0.1}
          max={customWeightMax}
          step={0.1}
          unit="kg"
        />
        <button
          className="soft wide"
          disabled={values.includes(custom) || values.length >= 50}
          onClick={() => toggle(custom)}
        >
          {t("Ajouter|Add|إضافة")}
        </button>
      </details>
    </div>
  );
}
export function LoadHint({ id }: { id: string }) {
  const { data, t, num } = useApp();
  const hint = workingLoad(data, id);
  if (!hint) return null;
  return (
    <div className="loadHint">
      <strong>
        {t(
          hint.tested
            ? "Dernier test|Last check|آخر اختبار"
            : "Dernière charge|Last load|آخر وزن",
        )}{" "}
        · {num(hint.last)} kg
      </strong>
      <p>
        {t(
          hint.difficult
            ? "Réduisez la charge ou reposez-vous.|Reduce the load or rest.|خفف الوزن أو استرح."
            : hint.next
              ? "Deux semaines faciles. Si vous êtes à l’aise, essayez|Two easy weeks. If comfortable, try|أسبوعان سهلان. إن كنت مرتاحا جرب"
              : hint.ready
                ? "Gardez la charge et ajoutez une répétition si c’est facile.|Keep the load and add a rep if easy.|احتفظ بالوزن وأضف تكرارا إن كان سهلا."
                : "Gardez une charge confortable.|Use a comfortable load.|اختر وزنا مريحا.",
        )}{" "}
        {hint.next ? num(hint.next) + " kg" : ""}
      </p>
    </div>
  );
}
