import { z } from "zod";
const date = z.iso.date();
const name = z.string().trim().max(100);
const id = z.string().regex(/^[a-zA-Z0-9-]{1,60}$/);
const list = z.array(name).max(100);
const weight = z.number().positive().max(600);
const profile = z.object({
  name,
  routine: z.enum(["custom", "fourThree", "assessed"]).optional(),
  testedExercises: z.array(id).max(32).optional(),
  gender: z.enum(["woman", "man"]).nullable().default(null),
  venue: z.enum(["home", "gym"]).optional(),
  otherGear: list.optional(),
  age: z.number().int().min(16).max(120).nullable(),
  height: z.number().positive().max(300).nullable(),
  weight: weight.nullable(),
  setup: z.boolean(),
  lang: z.enum(["fr", "en", "ar"]),
  voice: z.enum(["fr", "en", "ar"]),
  volume: z.number().min(0).max(1),
  cloud: z.boolean(),
  large: z.boolean(),
  range: z.number().min(0.65).max(1),
  goal: z.enum(["strength", "mobility", "fitness", "balance"]),
  experience: z.boolean(),
  days: z.array(z.number().int().min(0).max(6)).max(7),
  minutes: z.number().int().min(5).max(60),
  gear: list,
  weights: z.array(weight).max(50),
  avoid: list,
  limits: list,
});
const set = z.object({
  exercise: id,
  reps: z.number().int().min(0).max(500),
  load: weight.optional(),
  seconds: z.number().int().min(0).max(7200).optional(),
});
const workout = z.object({
  id,
  date,
  seconds: z.number().int().nonnegative(),
  sets: z.array(set).max(150),
  ratings: z.record(id, z.enum(["easy", "ok", "hard"])).optional(),
  difficulty: z.enum(["easy", "ok", "hard", "unsure"]),
  tired: z.boolean(),
  pain: z.boolean(),
  observations: list,
});
const check = z.object({
  region: id.optional(),
  date,
  exercise: id,
  load: weight.or(z.literal(0)),
  reps: z.number().int().min(1).max(15),
  effort: z.enum(["easy", "ok", "hard"]),
  afterWorkout: id.nullable().optional(),
});
export type CheckResult = z.infer<typeof check>;
export type AssessmentDraft = Record<string, CheckResult | null>;
export const schema = z.object({
  profile,
  plans: z.record(date, z.array(id).max(30)),
  workouts: z.array(workout),
  checks: z.array(check).optional(),
  assessmentDraft: z.record(id, check.nullable()).nullable().optional(),
  measurements: z.array(z.object({ date, weight })),
});
export type Data = z.infer<typeof schema>;
export type Profile = Data["profile"];
export type Lang = Profile["lang"];
export type Workout = z.infer<typeof workout>;
export const tr = (l: Lang, s: string) =>
  s.split("|")[{ fr: 0, en: 1, ar: 2 }[l]] ?? s.split("|")[0];
export function initial(day: number): Data {
  return {
    profile: {
      name: "",
      gender: null,
      age: null,
      height: null,
      weight: null,
      setup: false,
      lang: "fr",
      voice: "fr",
      volume: 0.85,
      cloud: false,
      large: false,
      range: 0.85,
      goal: "strength",
      experience: false,
      days: [day, (day + 2) % 7, (day + 4) % 7],
      minutes: 15,
      gear: ["chair", "dumbbell", "wall"],
      weights: [],
      avoid: [],
      limits: [],
    },
    plans: {},
    workouts: [],
    measurements: [],
  };
}
export function key(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function week(d: Date) {
  const first = new Date(d);
  first.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return Array.from(
    { length: 7 },
    (_, i) =>
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12),
  );
}

// Family responses deliberately omit account IDs, profile fields and private notes.
export const sharedWorkout = workout
  .pick({ date: true, seconds: true })
  .extend({
    sets: z.array(
      set.pick({ exercise: true, reps: true, seconds: true, load: true }),
    ),
  });
export type FamilyLink = { id: string; name: string };
export type FamilyState = {
  roster?: { name: string; link: string | null }[];
  monitor?: string;
  sharing: FamilyLink[];
  following: (FamilyLink & {
    friend?: boolean;
    workouts: z.infer<typeof sharedWorkout>[];
  })[];
};

export const teen = (p: Profile) => p.age != null && p.age < 18;
export const older = (p: Profile) => (p.age ?? 0) >= 65;

// Keep automatic teen strength sessions separated, including Sunday to Monday.
export function trainingDays(p: Profile) {
  if (!teen(p) || p.goal === "mobility") return p.days;
  const days: number[] = [];
  for (const day of [1, 2, 3, 4, 5, 6, 0]) {
    if (
      p.days.includes(day) &&
      !days.some((prev) => [1, 6].includes(Math.abs(prev - day)))
    )
      days.push(day);
  }
  return days;
}
