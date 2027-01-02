import type { StartPose, Observation, Point } from "./movement";

const armsDown =
  "Bras le long du corps.|Rest your arms at your sides.|ضع ذراعيك بجانب جسمك.";
const standing =
  "Debout de profil, pieds au sol.|Stand sideways with feet on the floor.|قف جانبياً والقدمان على الأرض.";
const sitting =
  "Assis de profil, genoux pliés et pieds au sol.|Sit sideways with knees bent and feet down.|اجلس جانبياً واثن ركبتيك وضع القدمين على الأرض.";
export const startHints: Record<StartPose, string> = {
  barbench:
    "De profil, allongé sur le banc, mains au-dessus de la poitrine.|Side view, lie on the bench with hands above your chest.|استلق على المقعد من الجانب واليدان فوق الصدر.",
  cablepress:
    "De profil, buste droit et poignées près de la poitrine.|Side view, chest upright, handles near your chest.|من الجانب، الجذع مستقيم والمقبضان قرب الصدر.",
  curl: armsDown,
  band: armsDown,
  raise: armsDown,
  squat: standing,
  knee: standing,
  hinge: standing,
  chair: sitting,
  leg: sitting,
  sithinge: sitting,
  sitcalf: sitting,
  calf: standing,
  sidelean:
    "Assis de face, buste droit et bras relâchés.|Sit facing the camera, upright with arms relaxed.|اجلس أمام الكاميرا باستقامة وأرخ ذراعيك.",
  hamstring:
    "Debout de profil, tenez votre appui.|Stand sideways and hold your support.|قف جانبياً وأمسك بالدعامة.",
  press:
    "Mains près des épaules, coudes pliés.|Hands near your shoulders, elbows bent.|قرّب يديك من كتفيك واثن المرفقين.",
  row: "Buste incliné, bras libre vers le sol.|Lean forward with your free arm hanging down.|أمل جذعك للأمام واترك ذراعك الحرة تتدلى.",
  triceps:
    "Buste incliné, coude plié contre le corps.|Lean forward, elbow bent beside your body.|أمل جذعك للأمام واثن المرفق بجانب جسمك.",
  pushup:
    "Corps aligné, bras tendus sous les épaules.|Keep your body in line, arms straight under shoulders.|حافظ على استقامة جسمك ومد ذراعيك تحت كتفيك.",
  wall: "Bras tendus, mains contre le mur à hauteur de poitrine.|Reach straight to the wall at chest height.|مد ذراعيك إلى الحائط على مستوى الصدر.",
  bridge:
    "Sur le dos, hanches au sol et genoux pliés.|Lie on your back, hips down, knees bent.|استلق على ظهرك واثن ركبتيك مع إبقاء الوركين على الأرض.",
  hang: "Pieds au sol, bras au-dessus de la tête.|Keep feet on the floor and arms overhead.|أبق قدميك على الأرض وذراعيك فوق رأسك.",
};

// Each reference is in the camera view requested for the exercise. Keep it
// separate from the mirrored live coordinates so either side can face the lens.
type XY = [number, number];
type Figure = {
  head: XY;
  body: string;
  arms: string;
  legs: string;
  props?: string;
  marks: XY[];
};
const upright: Figure = {
  head: [68, 22],
  body: "M68 41L67 107",
  arms: "M68 46L70 79L76 111",
  legs: "M67 107L68 151L66 194L83 194",
  marks: [
    [67, 107],
    [68, 151],
    [66, 194],
  ],
};
const front: Figure = {
  head: [72, 22],
  body: "M72 44V107",
  arms: "M54 46L47 79L43 111M90 46L97 79L101 111",
  legs: "M63 107L59 151L55 194H45M81 107L85 151L89 194H99",
  marks: [
    [54, 46],
    [47, 79],
    [43, 111],
    [90, 46],
    [97, 79],
    [101, 111],
  ],
};
const seated: Figure = {
  head: [45, 29],
  body: "M45 51V116",
  arms: "M45 54L50 87L78 108",
  legs: "M45 116H91V194H109",
  props: "M20 194V72M20 128H75V194",
  marks: [
    [45, 116],
    [91, 116],
    [91, 194],
  ],
};
const leaning: Figure = {
  head: [112, 43],
  body: "M94 61L46 108",
  arms: "M94 61L96 95L97 126",
  legs: "M46 108L64 150L50 194H67",
  props: "M119 194V104H139V194",
  marks: [
    [94, 61],
    [96, 95],
    [97, 126],
  ],
};
function figure(id: StartPose, sit: boolean): Figure {
  switch (id) {
    case "barbench":
      return {
        head: [24, 71],
        body: "M46 72H129",
        arms: "M49 71L49 43V15",
        legs: "M129 72H172V111H192",
        props: "M10 85H143M26 85V115M127 85V115",
        marks: [
          [49, 71],
          [49, 43],
          [49, 15],
        ],
      };
    case "cablepress":
      return {
        ...(sit ? seated : upright),
        arms: sit ? "M45 51L39 81L66 68" : "M68 46L62 76L89 63",
        marks: sit
          ? [
              [45, 51],
              [39, 81],
              [66, 68],
            ]
          : [
              [68, 46],
              [62, 76],
              [89, 63],
            ],
      };
    case "curl":
      return sit
        ? {
            ...seated,
            arms: "M45 54L48 86L52 117",
            marks: [
              [45, 54],
              [48, 86],
              [52, 117],
            ],
          }
        : front;
    case "band":
      return { ...front, props: "M43 111L55 194H89L101 111" };
    case "raise":
      return front;
    case "press":
      return {
        ...front,
        ...(sit
          ? {
              props: "M36 193V68H108V193M36 122H108",
              legs: "M63 107L51 137V185H40M81 107L93 137V185H104",
            }
          : {}),
        arms: "M54 46L23 61V29M90 46L121 61V29",
        marks: [
          [54, 46],
          [23, 61],
          [23, 29],
          [90, 46],
          [121, 61],
          [121, 29],
        ],
      };
    case "hang":
      return {
        ...front,
        head: [72, 52],
        body: "M72 74V123",
        props: "M16 10H128",
        arms: "M54 76L47 43L42 11M90 76L97 43L102 11",
        legs: "M63 124L59 158L55 194H45M81 124L85 158L89 194H99",
        marks: [
          [42, 11],
          [102, 11],
        ],
      };
    case "row":
      return leaning;
    case "triceps":
      return {
        ...leaning,
        arms: "M94 61L66 82L84 111",
        marks: [
          [94, 61],
          [66, 82],
          [84, 111],
        ],
      };
    case "wall":
      return {
        ...upright,
        head: [61, 22],
        body: "M56 45L48 107",
        legs: "M48 107L40 151L30 194H45",
        props: "M129 14V196",
        arms: "M56 45L90 48L124 51",
        marks: [
          [56, 45],
          [90, 48],
          [124, 51],
        ],
      };
    case "sidelean":
      return {
        ...front,
        legs: "M63 107L51 126V194H40M81 107L93 126V194H104",
        props: "M36 193V68H108V193M36 122H108",
        marks: [
          [54, 46],
          [90, 46],
          [63, 107],
          [81, 107],
        ],
      };
    case "calf":
      return {
        ...upright,
        marks: [
          [68, 151],
          [66, 194],
          [83, 194],
        ],
        props: "M116 194V88H141V194",
        arms: "M68 46L89 69L119 85",
      };
    case "sitcalf":
      return {
        ...seated,
        marks: [
          [91, 116],
          [91, 194],
          [109, 194],
        ],
      };
    case "sithinge":
      return {
        ...seated,
        marks: [
          [45, 51],
          [45, 116],
          [91, 116],
        ],
      };
    case "chair":
    case "leg":
      return seated;
    case "hamstring":
      return {
        ...upright,
        props: "M116 194V88H141V194",
        arms: "M68 46L89 69L119 85",
      };
    case "hinge":
    case "knee":
      return {
        ...upright,
        marks: [
          [68, 46],
          [67, 107],
          [68, 151],
        ],
      };
    case "squat":
      return upright;
    case "pushup":
      return {
        head: [26, 20],
        body: "M46 31L121 64",
        arms: "M46 31V67L47 103",
        legs: "M121 64L166 84L210 103H222",
        marks: [
          [46, 31],
          [46, 67],
          [47, 103],
        ],
      };
    case "bridge":
      return {
        head: [22, 85],
        body: "M46 89H117",
        arms: "M46 89L80 99H116",
        legs: "M117 89L159 44L193 100H213",
        marks: [
          [46, 89],
          [117, 89],
          [159, 44],
        ],
      };
  }
}
export function PoseGuide({
  pose,
  seated,
  label,
  center,
}: {
  pose: StartPose;
  seated: boolean;
  label: string;
  center: boolean;
}) {
  const ref = figure(pose, seated);
  const floor = pose === "pushup" || pose === "bridge" || pose === "barbench";
  const face =
    pose === "sidelean" ||
    pose === "press" ||
    pose === "hang" ||
    pose === "raise" ||
    pose === "band" ||
    (pose === "curl" && !seated);
  const [x, y] = ref.head;
  return (
    <div
      className={
        "poseGuide" + (center ? " centered" : "") + (floor ? " floor" : "")
      }
      data-pose={pose}
    >
      <svg
        viewBox={floor ? "0 0 235 122" : "0 0 144 208"}
        role="img"
        aria-label={label}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {ref.props && (
          <path d={ref.props} stroke="white" opacity=".8" strokeWidth="5" />
        )}
        <path d={ref.legs} strokeWidth="15" />
        <path d={ref.body} strokeWidth={face ? 36 : 25} />
        {face && (
          <path
            d={pose === "hang" ? "M54 76H90" : "M54 46H90"}
            strokeWidth="14"
          />
        )}
        {(pose === "row" || pose === "triceps") && (
          <path d="M94 61L123 101" strokeWidth="10" opacity=".68" />
        )}
        <circle cx={x} cy={y} r={14} fill="currentColor" strokeWidth="2" />
        {!face && (
          <path
            d={`M${x + (pose === "pushup" ? -10 : 10)} ${y - 3}l${pose === "pushup" ? -8 : 8} 7h${pose === "pushup" ? 9 : -9}`}
            strokeWidth="4"
            fill="currentColor"
          />
        )}
        <path d={ref.arms} strokeWidth="16" stroke="#092623" opacity=".6" />
        <path d={ref.arms} strokeWidth="11" />
        {ref.marks.map(([cx, cy], i) => (
          <circle
            key={i}
            cx={cx}
            cy={cy}
            r="5.3"
            stroke="#092623"
            strokeWidth="2"
            fill="white"
          />
        ))}
      </svg>
    </div>
  );
}

const segments = [
  [11, 12],
  [11, 23],
  [12, 24],
  [23, 24],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
  [27, 31],
  [28, 32],
];
const visible = (p: Point) =>
  p?.visibility !== undefined &&
  p.visibility >= 0.7 &&
  p.x > 0 &&
  p.x < 1 &&
  p.y > 0 &&
  p.y < 1;
// Render the normalized landmarks with the camera's native aspect ratio.
// "meet" keeps the entire image visible, matching object-fit: contain.
export function LiveSkeleton({
  frame,
  ratio,
}: {
  frame: Observation;
  ratio: number;
}) {
  const points = frame.landmarks;
  return (
    <svg
      className="liveSkeleton"
      aria-hidden="true"
      viewBox={`0 0 ${100 * ratio} 100`}
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g transform={`scale(${ratio} 1)`}>
        {points &&
          segments.map(
            ([a, b]) =>
              visible(points[a]) &&
              visible(points[b]) && (
                <line
                  key={b + "-" + a}
                  x1={points[a].x * 100}
                  y1={points[a].y * 100}
                  x2={points[b].x * 100}
                  y2={points[b].y * 100}
                  stroke="white"
                  opacity=".7"
                  strokeWidth="2"
                  vectorEffect="non-scaling-stroke"
                />
              ),
          )}
        <polyline
          points={frame.joints
            .map((a) => [a.x * 100, a.y * 100].join(","))
            .join(" ")}
          stroke="currentColor"
          strokeWidth="5"
          vectorEffect="non-scaling-stroke"
        />
        {frame.joints.map((a, i) => (
          <line
            key={i}
            x1={a.x * 100}
            y1={a.y * 100}
            x2={a.x * 100 + 0.01}
            y2={a.y * 100}
            stroke="white"
            strokeWidth="10"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
