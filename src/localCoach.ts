import { baseRegions } from "./more";
import { type Data, tr } from "./data";
import {
  trainingSession,
  catalog,
  eligible,
  exercise,
  prescription,
} from "./library";

const topics: [RegExp, string[]][] = [
  [/hamstring|ischio|خلف الفخذ/, ["hamstring", "hinge"]],
  [/squat|flexion des jambes|قرفصاء/, ["squat", "chair"]],
  [/leg curl|flexion du genou debout/, ["hamstring"]],
  [/bicep|curl|ثني المرفق/, ["curl", "band"]],
  [/tricep|kickback|ثلاثية|الذراع للخلف/, ["triceps"]],
  [/lateral|جانبي/, ["raise"]],
  [/shoulder|epaule|كتف|كتاف/, ["press", "raise"]],
  [/floor push ?up|pompes? au sol/, ["pushup"]],
  [/pompe|push ?up|chest|pectora|ضغط ارضي|صدر/, ["wall", "pushup"]],
  [/\bhang(?:ing)?\b|suspension|تعلق/, ["hang"]],
  [/hinge|deadlift|charniere|انحناء/, ["hinge"]],
  [/tirage|\brows?\b|dorsaux|\bback\b|\bdos\b|lats|تجديف|ظهر/, ["row"]],
  [/bridge|pont|glute|fessier|جسر|ارداف/, ["bridge"]],
  [
    /legs?|jambes?|cuisses?|ساق|رجل|فخذ/,
    ["squat", "chair", "hamstring", "leg"],
  ],
  [/arms?|bras|ذراع/, ["curl", "triceps"]],
  [/chair stand|lever de chaise/, ["chair"]],
  [/chair|assis|seated|كرسي|جلوس/, ["leg", "ankle", "roll"]],
  [/warm|echauff|احماء/, ["warm", "roll", "ankle"]],
];
export type LocalAnswer = {
  reply: string;
  exercises: string[];
  action: "none" | "plan" | "explain";
};
export function localCoach(
  data: Data,
  question: string,
  safety: string,
  previous: string[] = [],
): LocalAnswer {
  const t = (s: string) => tr(data.profile.lang, s);
  const q = question
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[-’']/g, " ");
  const answer = (
    line: string,
    exercises: string[] = [],
    action: LocalAnswer["action"] = "none",
  ) => ({ reply: t(line), exercises, action });
  if (
    /pain|hurt|dizz|blessure|douleur|vertige|mal au|mal a|malaise|chest tight|breathless|injur|الم |وجع|دوار|دوخة|اصابة|تنفس/.test(
      q,
    )
  )
    return answer(safety);
  const available = eligible(data.profile);
  const allowed = new Set(available.map((e) => e.id));
  const pick = (ids: readonly string[]) => ids.filter((id) => allowed.has(id));
  const unavailable =
    "Je ne trouve pas cet exercice dans votre sélection. Vérifiez le matériel et les restrictions de votre profil.|This exercise is outside your current selection. Check your profile equipment and restrictions.|هذا التمرين خارج اختياراتك الحالية. راجع المعدات والقيود في ملفك.";
  if (/camera|tracking|cadrage|كاميرا/.test(q))
    return answer(
      "Ouvrez un exercice avec le symbole caméra. Écoutez les consignes, puis touchez Démarrer avec caméra. Restez seul dans le cadre et gardez la position de départ jusqu’au signal.|Open an exercise with a camera icon. Listen, then tap Start with camera. Stay alone in view and hold the starting position until tracking is active.|اختر تمريناً بعلامة الكاميرا. استمع ثم اضغط ابدأ بالكاميرا. ابق وحدك في الإطار واثبت في وضع البداية حتى يبدأ التتبع.",
    );
  const direct = catalog
    .filter(
      (e) =>
        !baseRegions[e.id] &&
        e.name
          .split("|")
          .some(
            (n) =>
              n.length >= 5 &&
              q.includes(
                n
                  .toLowerCase()
                  .normalize("NFD")
                  .replace(/\p{M}/gu, "")
                  .replace(/[-’']/g, " "),
              ),
          ),
    )
    .sort((a, b) => b.name.length - a.name.length)[0];
  const topic = direct
    ? ([null, [direct.id]] as const)
    : topics.find(([pattern]) => pattern.test(q));
  const plan =
    /seance|programme|workout|session|full body|entrainement|routine|plan|جلسة|برنامج|تدريب/.test(
      q,
    );
  const noWeights =
    /sans poids|sans haltere|without (weights|dumbbells)|no weights|دون اثقال|بدون اوزان/.test(
      q,
    );
  const follow =
    /how many|combien|reps|sets|series|more|autre|again|encore|how do i|كم |مرة|تكرار/.test(
      q,
    );
  const requested = topic?.[1] ?? (follow && previous.length ? previous : []);
  if (topic || requested.length) {
    const ids = pick(requested);
    if (!ids.length) return answer(unavailable);
    if (plan && ids.length > 1)
      return answer(
        "Voici une séance ciblée. Touchez un exercice pour le découvrir.|Here is a focused session. Tap any exercise to learn it.|إليك جلسة مركزة. اختر تمريناً لمعرفة طريقة أدائه.",
        ids,
        "plan",
      );
    const e = exercise(ids[0]),
      rx = prescription(data, e.id);
    const description =
      t(e.name) +
      " · " +
      rx.sets +
      " × " +
      rx.reps / (e.id === "walk" ? 60 : 1) +
      " " +
      t(
        e.id === "walk"
          ? "min|min|د"
          : e.timed
            ? "secondes|seconds|ثوانٍ"
            : "répétitions|reps|تكرارات",
      ) +
      "\n" +
      t(e.tip);
    return { reply: description, exercises: ids, action: "explain" };
  }
  if (plan && !noWeights && (data.profile.venue || data.profile.age != null)) {
    const session = trainingSession(data, new Date());
    if (!session.length) return answer(unavailable);
    return answer(
      "Voici une séance adaptée à votre matériel.|Here is a session with your available equipment.|هذه جلسة تناسب معداتك.",
      session,
      "plan",
    );
  }
  if (plan || noWeights) {
    const ids = pick([
      "warm",
      "squat",
      "wall",
      "row",
      "curl",
      "hinge",
      "leg",
      "roll",
      "ankle",
      "press",
      "bridge",
    ]).slice(0, 5);
    if (!ids.length) return answer(unavailable);
    return answer(
      "Voici une séance selon votre profil. Commencez sans poids. Touchez chaque mouvement pour écouter les étapes, ou lancez la séance.|Here is a session for your profile. Start without weights. Tap a movement to hear the steps, or start the session.|إليك جلسة حسب ملفك. ابدأ دون أوزان. اختر حركة لسماع الشرح أو ابدأ الجلسة.",
      ids,
      "plan",
    );
  }
  return answer(
    "Je peux expliquer un exercice du catalogue, proposer une séance ou expliquer la caméra. Essayez « tirage dos », « jambes » ou « séance complète ».|I can explain a library exercise, suggest a session or help with the camera. Try “row”, “legs” or “full-body session”.|يمكنني شرح تمرين أو اقتراح جلسة أو مساعدتك في الكاميرا. جرّب «تجديف» أو «جلسة لكل الجسم».",
  );
}
