import { useEffect, useState } from "react";
import { Share, EllipsisVertical, Download, CheckCircle2 } from "lucide-react";
import { tr, type Lang } from "./data";
import { Languages } from "./ui";

type Prompt = Event & {
  prompt: () => Promise<{ outcome?: string } | undefined>;
};
export const installPage = location.pathname.replace(/\/$/, "") === "/install";
let promptEvent: Prompt | undefined;
if (installPage)
  window.addEventListener("beforeinstallprompt", (event) => {
    if (typeof (event as Prompt).prompt !== "function") return;
    event.preventDefault();
    promptEvent = event as Prompt;
  });

export function Install() {
  const [lang, setLang] = useState<Lang>("fr");
  const t = (message: string) => tr(lang, message);
  const [installed, done] = useState(false);
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const [help, show] = useState(apple);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  useEffect(() => {
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    ) {
      location.replace("/");
      return;
    }
    const complete = () => done(true);
    window.addEventListener("appinstalled", complete);
    return () => window.removeEventListener("appinstalled", complete);
  }, []);
  async function install() {
    const request = promptEvent;
    if (request) {
      promptEvent = undefined;
      try {
        const result = await request.prompt();
        if (result?.outcome === "accepted") return;
      } catch {}
    }
    show(true);
  }
  return (
    <main className="access installer stack">
      <img className="installIcon" src="/192.png" alt="" />
      <h1>Élan</h1>
      <section className="panel stack">
        {installed ? (
          <>
            <CheckCircle2 />
            <h2>{t("Élan est installé|Élan is installed|تم تثبيت إيلان")}</h2>
            <p>
              {t(
                "Ouvrez Élan avec la nouvelle icône sur votre téléphone.|Open Élan from the new icon on your phone.|افتح إيلان من الأيقونة الجديدة على هاتفك.",
              )}
            </p>
          </>
        ) : (
          <>
            <h2>
              {t("Élan sur votre téléphone|Élan on your phone|إيلان على هاتفك")}
            </h2>
            <p>
              {t(
                "Ajoutez l’icône Élan pour ouvrir vos séances en un geste.|Add the Élan icon to open your workouts with one tap.|أضف أيقونة إيلان لفتح تمارينك بلمسة واحدة.",
              )}
            </p>
            {!apple && (
              <button className="primary wide" onClick={install}>
                <Download />
                {t("Installer Élan|Install Élan|ثبّت إيلان")}
              </button>
            )}
            {help && (
              <div className="installHelp">
                <strong>
                  {apple ? "Safari · iPhone / iPad" : "Chrome · Android"}
                </strong>
                <ol>
                  <li>
                    {apple ? (
                      <>
                        <Share />{" "}
                        {t(
                          "Dans Safari, touchez Partager.|In Safari, tap Share.|في سفاري، اضغط على مشاركة.",
                        )}
                      </>
                    ) : (
                      <>
                        <EllipsisVertical />{" "}
                        {t(
                          "Dans Chrome, ouvrez le menu.|In Chrome, open the menu.|افتح قائمة كروم.",
                        )}
                      </>
                    )}
                  </li>
                  <li>
                    {t(
                      apple
                        ? "Choisissez « Sur l’écran d’accueil ».|Choose Add to Home Screen.|اختر الإضافة إلى الشاشة الرئيسية."
                        : "Choisissez « Installer et créer un raccourci » ou « Ajouter à l’écran d’accueil ».|Choose Install and create shortcut or Add to Home screen.|اختر التثبيت وإنشاء اختصار أو الإضافة إلى الشاشة الرئيسية.",
                    )}
                  </li>
                  <li>
                    {t(
                      apple
                        ? "Activez « Ouvrir comme app web » si proposé, puis touchez Ajouter.|Turn on Open as Web App if shown, then tap Add.|فعّل الفتح كتطبيق ويب إن ظهر، ثم اضغط على إضافة."
                        : "Touchez Installer et confirmez.|Tap Install and confirm.|اضغط على تثبيت وأكّد.",
                    )}
                  </li>
                </ol>
                <small>
                  {t(
                    "Si ce lien s’ouvre dans une messagerie, ouvrez-le dans le navigateur du téléphone.|If this link opened in a messaging app, open it in your phone’s browser.|إذا فتحت الرابط في تطبيق الرسائل، فافتحه في متصفح الهاتف.",
                  )}
                </small>
              </div>
            )}
          </>
        )}
        <a className="button soft" href="/">
          {t("Ouvrir Élan|Open Élan|افتح إيلان")}
        </a>
      </section>
      <Languages language={lang} change={setLang} />
    </main>
  );
}
