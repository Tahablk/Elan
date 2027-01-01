import { useEffect, useState } from "react";
import { Smartphone, Share, EllipsisVertical } from "lucide-react";
import { tr, type Lang } from "./data";

type Prompt = Event & { prompt: () => Promise<unknown> };
let promptEvent: Prompt | undefined;
let installed = false;
// The install event can arrive before the first account request returns.
window.addEventListener("beforeinstallprompt", (event) => {
  if (typeof (event as Prompt).prompt !== "function") return;
  event.preventDefault();
  promptEvent = event as Prompt;
});
window.addEventListener("appinstalled", () => {
  installed = true;
  promptEvent = undefined;
});

export function Install({ lang }: { lang: Lang }) {
  const t = (message: string) => tr(lang, message);
  const [help, setHelp] = useState(false);
  const standalone = () =>
    installed ||
    matchMedia("(display-mode: standalone)").matches ||
    !!(navigator as Navigator & { standalone?: boolean }).standalone;
  const [hidden, hide] = useState(standalone);
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const phone =
    apple ||
    /Android/.test(navigator.userAgent) ||
    matchMedia("(pointer:coarse), (max-width:880px)").matches;
  useEffect(() => {
    const mode = matchMedia("(display-mode: standalone)");
    const change = () => hide(standalone());
    window.addEventListener("appinstalled", change);
    mode.addEventListener?.("change", change);
    return () => {
      window.removeEventListener("appinstalled", change);
      mode.removeEventListener?.("change", change);
    };
  }, []);
  if (hidden || !phone) return null;
  async function add() {
    const request = promptEvent;
    if (request) {
      promptEvent = undefined;
      setHelp(false);
      try {
        await request.prompt();
        return;
      } catch {
        setHelp(true);
        return;
      }
    }
    setHelp(!help);
  }
  return (
    <div className="installApp">
      <button className="soft wide" aria-expanded={help} onClick={add}>
        <Smartphone />
        {t(
          "Ajouter Élan à l’écran d’accueil|Add Élan to home screen|أضف إيلان إلى الشاشة الرئيسية",
        )}
      </button>
      {help && (
        <div className="installHelp">
          <strong>
            {apple ? "Safari · iPhone / iPad" : "Chrome · Android"}
          </strong>
          <ol>
            <li>
              {apple ? (
                <>
                  <Share />
                  {t(
                    "Dans Safari, touchez Partager.|In Safari, tap Share.|في سفاري، اضغط على مشاركة.",
                  )}
                </>
              ) : (
                <>
                  <EllipsisVertical />
                  {t(
                    "Dans Chrome, ouvrez le menu.|In Chrome, open the menu.|افتح القائمة في كروم.",
                  )}
                </>
              )}
            </li>
            <li>
              {t(
                "Choisissez « Sur l’écran d’accueil » ou « Installer ».|Choose Add to Home Screen or Install.|اختر الإضافة إلى الشاشة الرئيسية أو التثبيت.",
              )}
            </li>
            <li>
              {t(
                apple
                  ? "Activez « Ouvrir comme app web » si proposé, puis touchez Ajouter.|Turn on Open as Web App if shown, then tap Add.|فعّل الفتح كتطبيق ويب إن ظهر، ثم اضغط على إضافة."
                  : "Confirmez, puis touchez l’icône Élan sur votre téléphone.|Confirm, then tap the Élan icon on your phone.|أكّد ثم افتح أيقونة إيلان على هاتفك.",
              )}
            </li>
          </ol>
          <small>
            {t(
              "Une connexion Internet reste nécessaire.|An internet connection is still required.|يلزم الاتصال بالإنترنت.",
            )}
          </small>
        </div>
      )}
    </div>
  );
}
