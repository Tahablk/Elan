import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { X } from "lucide-react";
import { tr, type Data, type Lang } from "./data";
export type State = {
  id: string;
  data: Data;
  revision: number;
  google: boolean;
  ai: boolean;
  signed: boolean;
  speech: boolean;
};
type AppState = State & {
  save: (data: Data) => Promise<boolean>;
  settings: () => void;
};
export const Context = createContext<AppState>(null!);
export function useApp() {
  const app = useContext(Context),
    p = app.data.profile,
    l = p.lang;
  return {
    ...app,
    p,
    l,
    t: (s: string) => tr(l, s),
    num: (n: number) => n.toLocaleString(l),
    fmt: (d: Date, options: Intl.DateTimeFormatOptions) =>
      d.toLocaleDateString(l, options),
  };
}
export async function api(path: string, body: unknown, method = "POST") {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error(String(r.status));
  if (r.status !== 204) return r.json();
}
export function Modal({
  close,
  children,
  title,
  locked = false,
}: {
  close: () => void;
  children: ReactNode;
  title: string;
  locked?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useApp();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
    >
      <div className="dialogHead row">
        <h2>{title}</h2>
        {!locked && (
          <button
            className="icon"
            aria-label={t("Fermer|Close|إغلاق")}
            onClick={close}
          >
            <X />
          </button>
        )}
      </div>
      <div className="stack">{children}</div>
    </dialog>
  );
}
export function Languages({
  language,
  change,
}: {
  language: Lang;
  change: (l: Lang) => void;
}) {
  return (
    <div className="row wrap">
      {(["fr", "en", "ar"] as const).map((l, i) => (
        <button
          key={l}
          className={language === l ? "primary" : "soft"}
          onClick={() => change(l)}
          lang={l}
        >
          {["Français", "English", "العربية"][i]}
        </button>
      ))}
    </div>
  );
}
export const privacy =
  "La caméra analyse vos mouvements sur cet appareil. Aucune vidéo enregistrée ou envoyée. Le suivi peut se tromper et ne garantit pas votre sécurité.|The camera analyzes movement on this device. No video is stored or sent. Tracking can make mistakes and cannot guarantee your safety.|تُحلل الحركة على جهازك دون حفظ الفيديو أو إرساله. قد يخطئ التتبع ولا يضمن سلامتك.";
export const safety =
  "Arrêtez en cas de douleur ou de vertige. Demandez un avis médical. En cas de douleur thoracique persistante, de malaise grave ou de difficulté à respirer, appelez les urgences locales.|Stop for pain or dizziness. Seek medical advice. For persistent chest pain, severe symptoms or trouble breathing, call local emergency services.|توقف عند الألم أو الدوار واستشر طبيباً. عند ألم صدر مستمر أو أعراض خطيرة أو صعوبة في التنفس اتصل بالطوارئ المحلية.";
export const confirmDelete =
  "Supprimer définitivement ?|Delete permanently?|حذف نهائي؟";
