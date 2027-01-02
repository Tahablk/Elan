import { checkRegion } from "./assessment";
import { key, type Data } from "./data";
import { exercise } from "./library";
import { muscles, type Region } from "./more";

export const tiers = [
  { color: "#e06460", name: "À travailler|Needs training|بحاجة إلى تدريب" },
  { color: "#efbd2f", name: "En route|Getting started|بداية" },
  { color: "#27a271", name: "Actif|Active|نشط" },
  { color: "#9360ce", name: "Régulier|Consistent|منتظم" },
  { color: "#29b8df", name: "Diamant|Diamond|ماسي" },
] as const;

// Work in local calendar dates across DST changes. Each of the four
// seven-day periods can contribute only once per muscle, even on retest.
export function muscleLevels(data: Data, today = new Date()) {
  const periods = new Map<string, number>();
  for (let i = 0; i < 28; i++) {
    const day = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - i,
      12,
    );
    periods.set(key(day), Math.floor(i / 7));
  }
  const regions = Object.keys(muscles) as Region[];
  const activity = new Map(regions.map((r) => [r, new Set<number>()] as const));
  for (const check of [
    ...(data.checks ?? []),
    ...Object.values(data.assessmentDraft ?? {}),
  ]) {
    if (!check) continue;
    const period = periods.get(check.date);
    const r = checkRegion(check);
    if (
      period !== undefined &&
      r &&
      exercise(check.exercise)?.regions?.includes(r)
    )
      activity.get(r)?.add(period);
  }
  for (const w of data.workouts) {
    const period = periods.get(w.date);
    if (period === undefined) continue;
    for (const set of w.sets) {
      const e = exercise(set.exercise);
      if (!set.reps || !e || e.timed || e.kind === "mobility") continue;
      for (const r of e.regions ?? []) activity.get(r)?.add(period);
    }
  }
  return Object.fromEntries(
    regions.map((r) => [r, activity.get(r)!.size]),
  ) as Record<Region, number>;
}
