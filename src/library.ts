import { curl, type Tracking } from "./movement.js";
import { key, type Data, type Profile } from "./data.js";
export const gear: Record<string, string> = {
  chair: "Chaise stable|Stable chair|كرسي ثابت",
  dumbbell: "Haltères|Dumbbells|أثقال يدوية",
  band: "Élastique|Resistance band|شريط مقاومة",
  bar: "Barre de traction|Pull-up bar|عارضة عقلة",
  wall: "Mur|Wall|حائط",
};
export const limits: Record<string, string> = {
  seated: "Exercices assis uniquement|Seated exercises only|تمارين الجلوس فقط",
  knee: "Genoux|Knees|الركبتان",
  arm: "Bras et épaules|Arms and shoulders|الذراع والكتف",
  back: "Dos|Back|الظهر",
  balance: "Équilibre|Balance|التوازن",
};
export const goals = {
  strength: "Renforcement musculaire|Strength training|تقوية العضلات",
  mobility: "Mobilité|Mobility|المرونة",
  fitness: "Forme générale|General fitness|لياقة عامة",
  balance: "Gestion du poids|Weight management|إدارة الوزن",
};
export type Exercise = {
  id: string;
  name: string;
  tip: string;
  gear: string[];
  avoid: string[];
  muscle: string;
  tracking?: Tracking;
  hard?: boolean;
  optionalWeights?: boolean;
  timed?: boolean;
  manualOnly?: boolean;
};
const legs = "Cuisses|Thighs|الفخذان",
  arms = "Biceps|Biceps|العضلة ذات الرأسين",
  shoulders = "Épaules|Shoulders|الكتفان";
export const catalog: Exercise[] = [
  {
    id: "pushup",
    name: "Pompes au sol|Floor push-up|ضغط أرضي",
    muscle: "Pectoraux|Chest|الصدر",
    gear: [],
    avoid: ["arm", "back", "knee", "balance"],
    hard: true,
    tip: "Mains sous les épaules, corps aligné, bras tendus. Pliez les coudes pour descendre, puis poussez pour revenir. Respirez sans bloquer. Choisissez les pompes au mur si c’est trop difficile.|Hands under shoulders, body aligned, arms straight. Bend elbows to lower, then push back up. Keep breathing. Choose wall push-ups if this is too difficult.|ضع اليدين تحت الكتفين والجسم مستقيماً والذراعين ممدودتين. اثن المرفقين للنزول ثم ادفع للعودة. تنفس باستمرار واختر ضغط الحائط إذا كان صعباً.",
    tracking: {
      pose: "pushup",
      joints: [11, 13, 15],
      start: 145,
      travel: -55,
      view: "side",
    },
  },
  {
    id: "triceps",
    name: "Extension triceps en arrière|Triceps kickback|مد الذراع للخلف",
    muscle: "Triceps|Triceps|العضلة ثلاثية الرؤوس",
    gear: ["chair"],
    optionalWeights: true,
    avoid: ["arm", "back", "balance"],
    tip: "Une main sur une chaise calée au mur. Penchez le buste depuis les hanches. Gardez le bras libre près du buste et le coude plié. Tendez l’avant-bras vers l’arrière, puis repliez doucement. Changez de bras à la série suivante.|Brace one hand on a chair secured against a wall. Hinge forward at your hips. Keep the free upper arm beside your torso, elbow bent. Straighten the forearm behind you, then bend slowly. Switch arms next set.|ضع يداً على كرسي مثبت عند الحائط وانحن من الوركين. أبق العضد الحر بجانب الجسم والمرفق مثنياً. مد الساعد للخلف ثم اثنه ببطء. بدّل الذراع في المجموعة التالية.",
    tracking: {
      pose: "triceps",
      joints: [11, 13, 15],
      start: 110,
      travel: 55,
      view: "side",
    },
  },
  {
    id: "press",
    name: "Développé épaules|Shoulder press|ضغط الكتفين",
    muscle: shoulders,
    gear: [],
    optionalWeights: true,
    avoid: ["arm", "back", "balance"],
    tip: "Debout ou assis sur une chaise stable. Mains près des épaules, coudes pliés. Poussez les mains vers le haut dans une amplitude confortable, puis revenez doucement. Gardez le buste immobile et respirez.|Stand or sit on a stable chair. Hands near shoulders, elbows bent. Press your hands overhead within a comfortable range, then return slowly. Keep your torso still and breathe.|قف أو اجلس على كرسي ثابت. اليدان قرب الكتفين والمرفقان مثنيان. ادفع اليدين للأعلى بمدى مريح ثم عد ببطء. أبق الجذع ثابتاً وتنفس.",
    tracking: {
      pose: "press",
      joints: [11, 13, 15],
      start: 115,
      travel: 50,
      view: "front",
    },
  },
  {
    id: "hamstring",
    name: "Flexion du genou debout|Standing hamstring curl|ثني الركبة واقفاً",
    muscle: "Ischio-jambiers|Hamstrings|خلف الفخذ",
    gear: ["chair"],
    avoid: ["knee", "balance", "back"],
    tip: "Tenez une chaise calée au mur. Gardez les cuisses côte à côte. Pliez le genou côté caméra pour monter le talon derrière vous, puis reposez le pied. Changez de jambe à la série suivante. Ne coincez pas de poids entre les pieds.|Hold a chair secured against a wall. Keep thighs side by side. Bend the near knee to lift your heel behind you, then lower the foot. Switch legs next set. Do not hold a weight between your feet.|أمسك كرسياً مثبتاً عند الحائط. أبق الفخذين متجاورين. اثن الركبة القريبة لرفع الكعب خلفك ثم اخفض القدم. بدّل الساق في المجموعة التالية ولا تمسك ثقلاً بين القدمين.",
    tracking: {
      pose: "hamstring",
      joints: [23, 25, 27],
      start: 150,
      travel: -65,
      view: "side",
    },
  },
  {
    id: "hinge",
    name: "Charnière de hanches|Hip hinge / Romanian deadlift|انحناء الوركين",
    muscle: "Ischio-jambiers|Hamstrings|خلف الفخذ",
    gear: [],
    optionalWeights: true,
    avoid: ["back", "balance", "knee"],
    tip: "Debout, genoux légèrement pliés. Reculez les hanches en inclinant le buste, dos dans sa position naturelle. Gardez les mains près des jambes. Arrêtez à une amplitude confortable, puis redressez-vous. Inutile de toucher le sol.|Stand with knees slightly bent. Push hips back as your torso tilts, keeping your back in its natural position. Keep hands close to legs. Stop within a comfortable range and stand again. You do not need to touch the floor.|قف والركبتان مثنيتان قليلاً. أرجع الوركين مع إمالة الجذع وحافظ على الوضع الطبيعي للظهر. أبق اليدين قرب الساقين ثم قف بعد مدى مريح. لا حاجة للمس الأرض.",
    tracking: {
      pose: "hinge",
      joints: [11, 23, 25],
      start: 150,
      travel: -50,
      view: "side",
    },
  },
  {
    id: "row",
    name: "Tirage dos avec appui|Supported bent-over row|تجديف الظهر مع مسند",
    muscle: "Dos et dorsaux|Back and lats|الظهر والعضلات العريضة",
    gear: ["chair"],
    optionalWeights: true,
    avoid: ["arm", "back", "balance"],
    tip: "Une main sur une chaise calée au mur, penchez-vous depuis les hanches. Laissez l’autre bras descendre. Tirez le coude vers la hanche sans tourner le buste, puis redescendez lentement. Changez de bras à la série suivante. Sans poids, répétez le geste pour l’apprendre.|Support one hand on a chair secured against a wall and hinge forward. Let the other arm hang down. Pull that elbow toward your hip without twisting, then lower slowly. Switch arms next set. Without weight, practice the movement to learn it.|ضع يداً على كرسي مثبت عند الحائط وانحن من الوركين. دع الذراع الأخرى تتدلى. اسحب المرفق نحو الورك دون لف الجسم ثم اخفض ببطء. بدّل الذراع في المجموعة التالية. دون وزن تدرب على تعلم الحركة.",
    tracking: {
      pose: "row",
      joints: [11, 13, 15],
      start: 145,
      travel: -65,
      view: "side",
    },
  },
  {
    id: "hang",
    name: "Suspension avec pieds en appui|Feet-supported hang|تعلق مع دعم القدمين",
    muscle: "Dos et prise|Back and grip|الظهر والقبضة",
    gear: ["bar"],
    avoid: ["arm", "back", "balance"],
    hard: true,
    timed: true,
    manualOnly: true,
    tip: "Utilisez une barre solidement installée et accessible sans sauter. Gardez les pieds au sol pour soutenir une partie du poids. Saisissez la barre, bras au-dessus de la tête, sans balancer. Relâchez en reprenant appui sur les pieds. La caméra vérifie seulement la visibilité des bras, pas la prise ni la solidité de la barre.|Use a securely installed bar you can reach without jumping. Keep feet on the floor to support part of your weight. Grip the bar with arms overhead without swinging. Release by taking weight through your feet. The camera checks arm visibility only, not your grip or the bar's security.|استخدم عارضة مثبتة جيداً تصل إليها دون قفز. أبق القدمين على الأرض لدعم جزء من الوزن. أمسك العارضة والذراعان فوق الرأس دون تأرجح. انقل الوزن إلى القدمين قبل الإفلات. تتحقق الكاميرا من ظهور الذراعين فقط وليس القبضة أو ثبات العارضة.",
    tracking: {
      pose: "hang",
      joints: [11, 13, 15],
      start: 145,
      travel: -55,
      view: "front",
      measure: "hold",
    },
  },
  {
    id: "bridge",
    name: "Pont fessier|Glute bridge|جسر الحوض",
    muscle: "Fessiers|Glutes|الأرداف",
    gear: [],
    avoid: ["back", "knee", "balance"],
    tip: "Allongez-vous sur le dos, genoux pliés et pieds à plat. Poussez dans les pieds pour soulever le bassin sans cambrer le dos. Redescendez doucement. Respirez pendant le mouvement.|Lie on your back with knees bent and feet flat. Press through the feet to lift your hips without arching your back. Lower gently. Breathe throughout.|استلق على ظهرك والركبتان مثنيتان والقدمان مسطحتان. ادفع بالقدمين لرفع الحوض دون تقويس الظهر ثم اخفض ببطء وتنفس.",
    tracking: {
      pose: "bridge",
      joints: [11, 23, 25],
      start: 135,
      travel: 38,
      view: "side",
    },
  },

  {
    id: "warm",
    name: "Marche douce sur place|Gentle march in place|مشي خفيف في المكان",
    tip: "Marchez lentement, près d’un appui stable. Respirez librement.|March slowly near a stable support. Breathe freely.|امش ببطء قرب مسند ثابت وتنفس بحرية.",
    gear: [],
    avoid: ["balance", "knee"],
    muscle: legs,
  },
  {
    id: "chair",
    name: "Lever de chaise|Chair stand|النهوض من الكرسي",
    tip: "Calez la chaise contre un mur. Pieds à plat, levez-vous et rasseyez-vous doucement.|Brace the chair against a wall. Keep feet flat, stand and sit slowly.|ثبت الكرسي عند الحائط. أبق قدميك مسطحتين وقف ثم اجلس ببطء.",
    gear: ["chair"],
    avoid: ["knee", "back", "balance"],
    muscle: legs,
    tracking: {
      pose: "chair",
      joints: [23, 25, 27],
      start: 116,
      measure: "stand",
      travel: 52,
      view: "side",
    },
  },
  {
    id: "curl",
    name: "Curl biceps|Biceps curl|ثني المرفقين",
    tip: "Bras le long du corps, paumes vers l’avant. Pliez les coudes puis redescendez lentement.|Start with arms down, palms forward. Bend the elbows and slowly lower.|ابدأ والذراعان للأسفل والكفان للأمام. اثن المرفقين ثم اخفض ببطء.",
    gear: [],
    optionalWeights: true,
    avoid: ["arm", "back", "balance"],
    muscle: arms,
    tracking: curl,
  },
  {
    id: "knee",
    name: "Montée de genou|Standing knee lift|رفع الركبة",
    tip: "Près d’un appui, levez le genou côté caméra puis reposez le pied. Changez de côté à la série suivante.|Near a support, lift the near knee and lower. Switch sides next set.|قرب مسند ارفع الركبة الأقرب للكاميرا ثم اخفضها. بدّل الجهة في المجموعة التالية.",
    gear: [],
    avoid: ["knee", "back", "balance"],
    muscle: legs,
    tracking: {
      pose: "knee",
      joints: [11, 23, 25],
      start: 150,
      travel: -53,
      view: "side",
    },
  },
  {
    id: "wall",
    name: "Pompes au mur|Wall push-up|ضغط الحائط",
    tip: "Mains au mur à hauteur de poitrine. Pliez les coudes en gardant le corps aligné, puis poussez.|Place hands on the wall at chest height. Bend elbows with body aligned, then push back.|ضع يديك على الحائط بمستوى الصدر. اثن المرفقين مع استقامة الجسم ثم ادفع.",
    gear: ["wall"],
    avoid: ["arm", "back", "balance"],
    muscle: "Pectoraux|Chest|الصدر",
    tracking: {
      pose: "wall",
      joints: [11, 13, 15],
      start: 145,
      travel: -55,
      view: "side",
    },
  },
  {
    id: "leg",
    name: "Extension du genou assis|Seated knee extension|مد الركبة جالساً",
    tip: "Assis droit, tendez la jambe côté caméra, puis revenez. Alternez à chaque série.|Sit tall, extend the near leg and return. Switch legs each set.|اجلس باستقامة ومد الساق الأقرب للكاميرا ثم أعدها. بدّل الساق في كل مجموعة.",
    gear: ["chair"],
    avoid: ["knee"],
    muscle: legs,
    tracking: {
      pose: "leg",
      joints: [23, 25, 27],
      start: 112,
      measure: "extend",
      travel: 54,
      view: "side",
    },
  },
  {
    id: "band",
    name: "Curl avec élastique|Band curl|ثني الذراع بالشريط",
    tip: "Vérifiez la bande et bloquez-la sous les pieds. Pliez les coudes puis descendez lentement.|Inspect the band and secure it underfoot. Curl the arms and lower slowly.|افحص الشريط وثبته أسفل القدمين. اثن المرفقين ثم اخفض ببطء.",
    gear: ["band"],
    avoid: ["arm", "back", "balance"],
    muscle: arms,
    tracking: { ...curl, pose: "band", travel: -74 },
  },
  {
    id: "raise",
    name: "Élévation latérale|Lateral raise|رفع جانبي",
    tip: "Levez les bras sur les côtés sans dépasser les épaules. Redescendez lentement.|Raise arms out to the sides up to shoulder level. Lower slowly.|ارفع الذراعين جانباً حتى مستوى الكتفين ثم اخفض ببطء.",
    gear: [],
    optionalWeights: true,
    avoid: ["arm", "balance", "back"],
    muscle: shoulders,
    tracking: {
      pose: "raise",
      joints: [23, 11, 13],
      start: 35,
      travel: 58,
      view: "front",
    },
  },
  {
    id: "squat",
    optionalWeights: true,
    name: "Squat|Squat|قرفصاء",
    tip: "Pieds à largeur de hanches, reculez le bassin dans une amplitude confortable. Redressez-vous.|Feet hip-width apart, sit hips back within a comfortable range. Stand up.|باعد القدمين بعرض الوركين. أرجع الحوض بمدى مريح ثم قف.",
    gear: [],
    avoid: ["knee", "balance", "back"],
    muscle: legs,
    tracking: {
      pose: "squat",
      joints: [23, 25, 27],
      start: 150,
      measure: "squat",
      travel: -59,
      view: "side",
    },
  },
  {
    id: "roll",
    name: "Cercles des épaules|Shoulder rolls|تدوير الكتفين",
    tip: "Assis ou debout, dessinez de petits cercles lents avec les épaules.|Seated or standing, slowly roll your shoulders in small circles.|جلوساً أو وقوفاً حرّك كتفيك في دوائر صغيرة ببطء.",
    gear: [],
    avoid: ["arm"],
    muscle: shoulders,
  },
  {
    id: "ankle",
    name: "Flexion des chevilles|Seated ankle pumps|تحريك الكاحلين",
    tip: "Assis, talons au sol, levez les pointes des pieds puis reposez-les.|Sit with heels on the ground. Lift the toes and lower.|اجلس والكعبان على الأرض وارفع أصابع القدمين ثم اخفضها.",
    gear: ["chair"],
    avoid: [],
    muscle: "Mollets|Calves|السمانة",
  },
];
export const exercise = (id: string) => catalog.find((e) => e.id === id)!;
export const eligible = (p: Profile) =>
  catalog.filter(
    (e) =>
      (!p.limits.includes("seated") ||
        (p.gear.includes("chair") &&
          ["ankle", "leg", "roll", "curl", "press"].includes(e.id))) &&
      !p.avoid.includes(e.id) &&
      e.gear.every((g) => p.gear.includes(g)) &&
      !e.avoid.some((a) => p.limits.includes(a)) &&
      (!e.hard || p.experience),
  );
export function reduced(d: Data) {
  const w = d.workouts.at(-1);
  return (
    !!w &&
    (w.tired ||
      w.pain ||
      ["hard", "unsure"].includes(w.difficulty) ||
      !w.sets.length)
  );
}
export function plan(d: Data, date: Date) {
  const p = d.profile,
    available = eligible(p),
    saved = d.plans[key(date)];
  if (saved) return saved.filter((id) => available.some((e) => e.id === id));
  if (!p.days.includes(date.getDay())) return [];
  const gentle = ["warm", "roll", "ankle"];
  const warm = available.find((e) => gentle.includes(e.id));
  const pool = available.filter((e) => e !== warm && !e.manualOnly);
  const priority = (e: Exercise) =>
    Number(
      p.goal === "mobility"
        ? gentle.includes(e.id) || ["leg", "knee"].includes(e.id)
        : e.tracking != null,
    );
  pool.sort((a, b) => priority(b) - priority(a));
  const n = Math.min(
    pool.length,
    Math.max(1, Math.floor(p.minutes / 3) - (reduced(d) ? 1 : 0)),
  );
  const offset = p.days.indexOf(date.getDay()) % Math.max(1, pool.length);
  const rotated = [...pool.slice(offset), ...pool.slice(0, offset)];
  const selected: Exercise[] = [];
  const groups = new Set<string>();
  for (const e of rotated)
    if (!groups.has(e.muscle)) {
      selected.push(e);
      groups.add(e.muscle);
    }
  for (const e of rotated) if (!selected.includes(e)) selected.push(e);
  return [...(warm ? [warm] : []), ...selected.slice(0, n)].map((e) => e.id);
}
export function prescription(d: Data, id: string) {
  if (exercise(id)?.timed) return { sets: 2, reps: 10, rest: 60 };
  const history = d.workouts
    .filter((w) => w.sets.some((s) => s.exercise === id))
    .slice(-2);
  const lighter = reduced(d) || history.at(-1)?.ratings?.[id] === "hard";
  const rest = lighter ? 75 : 45;
  if (["warm", "roll", "ankle"].includes(id))
    return { sets: 1, reps: lighter ? 6 : 10, rest };
  const ready =
    history.length === 2 &&
    history.every(
      (w) =>
        !w.tired &&
        !w.pain &&
        (w.ratings?.[id] ?? w.difficulty) === "easy" &&
        !["hard", "unsure"].includes(w.difficulty) &&
        w.sets.some((s) => s.exercise === id && s.reps >= 8),
    );
  return {
    sets: lighter || d.profile.minutes <= 10 ? 1 : 2,
    reps: lighter ? 5 : ready ? 10 : d.profile.experience ? 9 : 8,
    rest,
  };
}
