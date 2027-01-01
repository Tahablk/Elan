import { extra } from "./more";
import { startHints } from "./PoseGuide";

// Short captions are timed to what is visible in each demonstration.
// The full equipment and safety instructions remain next to the player.
const lower = "Redescendez lentement.|Lower slowly.|اخفض ببطء.";
const rise = "Redressez-vous doucement.|Stand tall again.|اعتدل بهدوء.";
const foot =
  "Reposez doucement le pied.|Lower your foot slowly.|أعد القدم إلى الأرض برفق.";
const steps: Record<string, [string, string, string]> = {
  pushup: [
    startHints.pushup,
    "Pliez les coudes, corps aligné.|Bend your elbows. Stay straight.|اثن المرفقين وأبق جسمك مستقيماً.",
    "Repoussez le sol.|Push the floor away.|ادفع الأرض بيديك.",
  ],
  wall: [
    "Mains au mur, pieds à plat.|Hands on the wall, feet flat.|ضع يديك على الحائط وقدميك على الأرض.",
    "Pliez les coudes vers le bas.|Bend your elbows downward.|اثن المرفقين لأسفل.",
    "Repoussez le mur.|Push away from the wall.|ادفع الحائط بيديك.",
  ],
  chair: [
    "Assis, pieds à plat.|Sit with both feet flat.|اجلس والقدمان على الأرض.",
    "Penchez-vous et levez-vous.|Lean forward and stand up.|مِل للأمام ثم قف.",
    "Rasseyez-vous doucement.|Sit back down slowly.|اجلس ببطء.",
  ],
  squat: [
    "Pieds écartés, bien à plat.|Feet hip-width apart and flat.|باعد القدمين بعرض الوركين.",
    "Reculez les hanches et descendez.|Sit your hips back and down.|أرجع الوركين للخلف وانزل.",
    rise,
  ],
  triceps: [
    startHints.triceps,
    "Gardez le coude fixe. Tendez le bras.|Keep the elbow still. Straighten the arm.|ثبّت المرفق ومدّ الذراع.",
    "Repliez doucement le coude.|Bend your elbow slowly.|اثن المرفق ببطء.",
  ],
  press: [
    startHints.press,
    "Poussez les mains vers le haut.|Press both hands up.|ادفع اليدين للأعلى.",
    "Revenez aux épaules.|Return to shoulder level.|أعد اليدين لمستوى الكتفين.",
  ],
  hamstring: [
    "Tenez la chaise. Genoux côte à côte.|Hold the chair. Keep knees together.|أمسك بالكرسي وقرّب الركبتين.",
    "Montez le talon derrière vous.|Lift your heel behind you.|ارفع الكعب خلفك.",
    foot,
  ],
  hinge: [
    "Debout, genoux un peu pliés.|Stand with knees slightly bent.|قف مع ثني الركبتين قليلاً.",
    "Hanches en arrière, buste en avant.|Hips back, chest forward.|أرجع الوركين ومِل للأمام.",
    rise,
  ],
  row: [
    startHints.row,
    "Tirez le coude vers la hanche.|Draw the elbow toward your hip.|اسحب المرفق نحو الورك.",
    lower,
  ],
  hang: [
    "Pieds à plat, sous la barre.|Stand under the bar, feet flat.|قف تحت العارضة وقدماك على الأرض.",
    "Saisissez la barre. Pieds au sol.|Grip the bar. Keep feet down.|أمسك بالعارضة وأبق القدمين على الأرض.",
    "Reprenez appui avant de lâcher.|Stand firmly before letting go.|استند كليًا إلى القدمين قبل الإفلات.",
  ],
  bridge: [
    startHints.bridge,
    "Poussez sur les pieds. Levez le bassin.|Press through your feet. Lift your hips.|اضغط بالقدمين وارفع الحوض.",
    lower,
  ],
  warm: [
    "Debout près d’un appui.|Stand near a support.|قف قرب مسند.",
    "Levez puis reposez un pied.|Lift one foot, then set it down.|ارفع قدمًا ثم أعدها للأرض.",
    "Changez de pied.|Switch feet.|بدّل القدم.",
  ],
  roll: [
    "Relâchez les épaules.|Relax your shoulders.|أرخِ الكتفين.",
    "Roulez les épaules vers le haut.|Roll your shoulders forward and up.|حرّك الكتفين للأمام ثم للأعلى.",
    "Vers l’arrière, puis vers le bas.|Roll back and down.|للخلف ثم للأسفل.",
  ],
  ankle: [
    "Assis, talons au sol.|Sit with heels on the floor.|اجلس والكعبان على الأرض.",
    "Levez les pointes des pieds.|Lift your toes.|ارفع مقدّمة القدمين.",
    "Reposez les pointes.|Lower your toes.|أنزل مقدّمة القدمين.",
  ],
  leg: [
    "Assis, genoux pliés.|Sit tall with knees bent.|اجلس واثن الركبتين.",
    "Tendez une jambe devant vous.|Straighten one leg in front.|مدّ ساقًا للأمام.",
    foot,
  ],
  knee: [
    "Debout près d’un appui.|Stand near a support.|قف قرب مسند.",
    "Levez un genou devant vous.|Lift one knee in front.|ارفع ركبة واحدة للأمام.",
    foot,
  ],
  raise: [
    startHints.raise,
    "Écartez les bras jusqu’aux épaules.|Lift arms out to shoulder level.|ارفع الذراعين جانبًا لمستوى الكتفين.",
    lower,
  ],
  band: [
    "Élastique bloqué sous les pieds.|Secure the band under both feet.|ثبّت الشريط تحت القدمين.",
    "Pliez les coudes près du corps.|Bend elbows close to your sides.|اثن المرفقين قرب الجذع.",
    lower,
  ],
  curl: [
    "Bras baissés, paumes vers l’avant.|Arms down, palms forward.|الذراعان للأسفل والكفان للأمام.",
    "Pliez les coudes près du corps.|Bend elbows close to your sides.|اثن المرفقين قرب الجذع.",
    lower,
  ],
};
for (const move of extra) {
  const lines = move.tip.split("|").map((x) => x.split(". "));
  steps[move.id] = [0, 1, 2].map((n) => lines.map((x) => x[n]).join("|")) as [
    string,
    string,
    string,
  ];
}
export const demoSteps = (id: string) => steps[id];
export function demoAsset(id: string, seated: boolean, weighted: boolean) {
  if (id === "walk") return "warm";
  return (
    id +
    (seated && ["curl", "roll", "press"].includes(id) ? "-seat" : "") +
    (weighted ? "-load" : "")
  );
}
export function sample(id: string, time: number) {
  const cycle = id === "walk" || id === "warm" || id === "roll";
  const hold = id === "hang" ? 3600 : 950;
  const start = 1700,
    travel = cycle ? 2450 : 2150;
  const back = start + travel + (cycle ? 0 : hold);
  const duration = back + travel + 700;
  const local = time % duration;
  const step = local < start ? 0 : local < back ? 1 : 2;
  const part = (from: number) =>
    Math.max(0, Math.min(1, (local - from) / travel));
  // A roll and a marching step have a distinct second half. Other exercises
  // retrace the same joint path, easing into the held pose at both ends.
  const ease = (v: number) => v * v * (3 - 2 * v);
  const pose = cycle
    ? (part(start) + part(back)) / 2
    : ease(part(start)) - ease(part(back));
  return { step, frame: Math.round(47 * pose) };
}
