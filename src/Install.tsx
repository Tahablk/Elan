import { useEffect, useState } from "react";
import { Share, EllipsisVertical, Download, CheckCircle2 } from "lucide-react";
import { tr, type Lang } from "./data";
import { Languages } from "./ui";

type Prompt = Event & {
  prompt: () => Promise<void | { outcome: string }>;
  userChoice?: Promise<{ outcome: "accepted" | "dismissed" }>;
};
export const installPage = location.pathname.replace(/\/$/, "") === "/install";
let promptEvent: Prompt | undefined;
if (installPage)
  window.addEventListener("beforeinstallprompt", (event) => {
    if (typeof (event as Prompt).prompt !== "function") return;
    event.preventDefault();
    promptEvent = event as Prompt;
    window.dispatchEvent(new Event("elan-install-ready"));
  });

export function Install() {
  const [lang, setLang] = useState<Lang>("fr");
  const t = (message: string) => tr(lang, message);
  const [installed, done] = useState(false);
  const apple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const iosChrome = apple && /CriOS/i.test(navigator.userAgent);
  const desktop =
    !apple &&
    !/Android|Mobile/i.test(navigator.userAgent) &&
    !matchMedia("(pointer:coarse) and (max-width: 700px)").matches;
  const edge = /Edg\//.test(navigator.userAgent);
  const [ready, setReady] = useState(!!promptEvent);
  const [help, show] = useState(apple || !promptEvent);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  useEffect(() => {
    const available = () => {
      setReady(true);
      show(false);
    };
    if (
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone
    ) {
      location.replace("/");
      return;
    }
    const complete = () => done(true);
    window.addEventListener("elan-install-ready", available);
    if (promptEvent) available();
    window.addEventListener("appinstalled", complete);
    return () => {
      window.removeEventListener("elan-install-ready", available);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);
  async function install() {
    const request = promptEvent;
    if (request) {
      promptEvent = undefined;
      setReady(false);
      try {
        const result = await request.prompt();
        if ((result || (await request.userChoice))?.outcome === "accepted") {
          done(true);
          return;
        }
      } catch {}
    }
    show(true);

    requestAnimationFrame(() =>
      document.getElementById("install-help")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      }),
    );
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
    } catch {
      const input = document.createElement("input");
      input.value = location.href;
      document.body.append(input);
      input.select();
      const ok = document.execCommand("copy");
      input.remove();
      setCopied(ok);
    }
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
              {desktop
                ? t(
                    "Élan sur votre ordinateur|Élan on your computer|إيلان على الكمبيوتر",
                  )
                : t(
                    "Élan sur votre téléphone|Élan on your phone|إيلان على هاتفك",
                  )}
            </h2>
            <p>
              {t(
                "Ajoutez l’icône Élan pour ouvrir vos séances en un geste.|Add the Élan icon to open your workouts with one tap.|أضف أيقونة إيلان لفتح تمارينك بلمسة واحدة.",
              )}
            </p>
            {!apple && ready && (
              <button className="primary wide" onClick={install}>
                <Download />
                {t("Installer Élan|Install Élan|ثبّت إيلان")}
              </button>
            )}
            {help && (
              <div className="installHelp" id="install-help">
                <strong>
                  {desktop
                    ? edge
                      ? "Microsoft Edge · PC"
                      : "Chrome · PC"
                    : apple
                      ? iosChrome
                        ? "Chrome · iPhone / iPad"
                        : "Safari · iPhone / iPad"
                      : "Chrome · Android"}
                </strong>
                <ol>
                  {desktop ? (
                    <>
                      <li>
                        {t(
                          "Ouvrez le menu en haut à droite.|Open the menu at the top right.|افتح القائمة أعلى المتصفح.",
                        )}
                      </li>
                      <li>
                        {t(
                          edge
                            ? "Autres outils → Applications → Installer ce site en tant qu’application.|More tools → Apps → Install this site as an app.|المزيد من الأدوات ← التطبيقات ← تثبيت هذا الموقع كتطبيق."
                            : "Caster, enregistrer et partager → Installer la page en tant qu’application.|Cast, save and share → Install page as app.|البث والحفظ والمشاركة ← تثبيت الصفحة كتطبيق.",
                        )}
                      </li>
                      <li>
                        {t(
                          "Si Élan est déjà installé, ouvrez-le depuis vos applications.|If Élan is already installed, open it from your apps.|إذا كان إيلان مثبتاً افتحه من التطبيقات.",
                        )}
                      </li>
                    </>
                  ) : apple ? (
                    <>
                      <li>
                        <Share />{" "}
                        {t(
                          iosChrome
                            ? "Dans Chrome, touchez Partager à droite de la barre d’adresse.|In Chrome, tap Share to the right of the address bar.|اضغط على مشاركة يمين شريط العنوان في كروم."
                            : "Dans Safari, touchez Partager.|In Safari, tap Share.|في سفاري اضغط مشاركة.",
                        )}
                      </li>
                      <li>
                        {t(
                          "Faites défiler puis touchez « Sur l’écran d’accueil ».|Scroll down and tap Add to Home Screen.|مرّر ثم اضغط على إضافة إلى الشاشة الرئيسية.",
                        )}
                      </li>
                      <li>
                        {t(
                          "Activez « Ouvrir comme app web » si proposé, puis touchez Ajouter.|Enable Open as Web App if offered, then tap Add.|فعّل الفتح كتطبيق ويب إن ظهر، ثم اضغط إضافة.",
                        )}
                      </li>
                    </>
                  ) : (
                    <>
                      <li>
                        <EllipsisVertical />{" "}
                        {t(
                          "Dans Chrome, ouvrez le menu en haut à droite.|In Chrome, open the top right menu.|افتح قائمة كروم أعلى المتصفح.",
                        )}
                      </li>
                      <li>
                        {t(
                          "Touchez « Installer et créer un raccourci » ou « Ajouter à l’écran d’accueil ».|Tap Install and create shortcut or Add to Home screen.|اختر التثبيت وإنشاء اختصار أو الإضافة إلى الشاشة الرئيسية.",
                        )}
                      </li>
                      <li>
                        {t(
                          "Touchez Installer ou Ajouter et confirmez.|Tap Install or Add and confirm.|اضغط تثبيت أو إضافة وأكّد.",
                        )}
                      </li>
                    </>
                  )}
                </ol>
                {!desktop && (
                  <small>
                    {t(
                      apple
                        ? "Option absente ? Ouvrez le lien dans Safari et vérifiez « Modifier les actions » dans Partager.|Missing the option? Open in Safari and check Edit Actions in Share.|إذا لم يظهر الخيار افتح الرابط في سفاري واختر تعديل الإجراءات ضمن مشاركة."
                        : "Depuis une messagerie, copiez le lien et collez-le dans Chrome.|From a messaging app, copy this link and paste it into Chrome.|من تطبيق المراسلة انسخ الرابط والصقه في كروم.",
                    )}
                  </small>
                )}
                <button className="soft wide" onClick={copyLink}>
                  {t(
                    copied
                      ? "Lien copié|Link copied|تم نسخ الرابط"
                      : "Copier le lien|Copy link|نسخ الرابط",
                  )}
                </button>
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
