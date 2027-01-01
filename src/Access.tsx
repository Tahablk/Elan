import { useEffect, useState } from "react";
import { Check, Mail, ShieldCheck, UserRound, X } from "lucide-react";
import { Languages, api } from "./ui";
import { tr, type Lang } from "./data";

const messages: Record<string, string> = {
  login:
    "Connectez-vous avec Google. Le responsable approuve votre premier accès, puis reçoit un avis lors de vos prochaines connexions. Il verra votre prénom. Vous choisissez de partager vos séances.|Sign in with Google. The owner approves your first access, then receives a notice when you sign in again. The owner sees your first name. Workout sharing is optional.|سجّل الدخول عبر جوجل. يوافق المسؤول على دخولك الأول ثم يتلقى إشعاراً عند تسجيل الدخول مرة أخرى. يرى اسمك الأول ومشاركة التمارين اختيارية.",
  pending:
    "La demande a été envoyée. Laissez cette page ouverte. Votre séance sera accessible dès que le responsable acceptera. La demande expire dans 15 minutes.|Request sent. Leave this page open. Your training will open once the owner approves. The request expires in 15 minutes.|أُرسل الطلب. اترك هذه الصفحة مفتوحة حتى يوافق المسؤول. تنتهي صلاحية الطلب بعد 15 دقيقة.",
  denied: "Demande refusée.|Request denied.|رُفض الطلب.",
  expired:
    "Ce lien a expiré ou a déjà été utilisé.|This link has expired or has already been used.|انتهت صلاحية الرابط أو استُخدم من قبل.",
  error:
    "Connexion Google interrompue. Réessayez.|Google sign-in interrupted. Try again.|توقف تسجيل الدخول. حاول مرة أخرى.",
  delivery:
    "Envoi impossible. Contactez le responsable.|Could not send the approval email. Contact the owner.|تعذر إرسال البريد. اتصل بالمسؤول.",
  unavailable:
    "Connexion momentanément indisponible. Contactez le responsable.|Sign-in is unavailable. Contact the owner.|تسجيل الدخول غير متاح. اتصل بالمسؤول.",
  limited:
    "Trop de demandes. Réessayez dans 15 minutes.|Too many requests. Try again in 15 minutes.|طلبات كثيرة. أعد المحاولة بعد 15 دقيقة.",
  approved:
    "Demande approuvée. Vous pouvez fermer cette page.|Approved. You can close this page.|تمت الموافقة. يمكنك إغلاق الصفحة.",
  review:
    "Vérifiez l’adresse et la référence avec votre proche avant d’accepter.|Check the email and reference with your family member before approving.|تحقق من البريد والرمز مع قريبك قبل الموافقة.",
};
type Detail = { email: string; existing: boolean; reference: string };
export function Access({
  initial,
  review,
}: {
  initial: string;
  review?: string;
}) {
  const [lang, change] = useState<Lang>("fr");
  const [status, set] = useState(initial);
  const [detail, show] = useState<Detail>();
  const [ref, reference] = useState("");
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  const t = (s: string) => tr(lang, s);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);
  useEffect(() => {
    if (status !== "pending" && status !== "review") return;
    let active = true;
    let timer: number;
    async function check() {
      try {
        if (review) {
          const info = await api("review", { review });
          if (active) show(info);
          return;
        }
        const result = await api("access", { day: new Date().getDay() });
        if (!active) return;
        if (result.status === "approved") return location.replace("/");
        set(result.status);
        if (result.status !== "pending") return;
        reference(result.reference);
        fail(false);
      } catch (e) {
        if (!active) return;
        if (review)
          return set(String(e).includes("410") ? "expired" : "unavailable");
        fail(true);
      }
      timer = window.setTimeout(check, 4500);
    }
    check();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [status, review]);
  async function decide(answer: boolean) {
    wait(true);
    try {
      await api("review", { review, answer });
      set(answer ? "approved" : "denied");
    } catch (e) {
      set(String(e).includes("410") ? "expired" : "unavailable");
    } finally {
      wait(false);
    }
  }
  const pending = status === "pending",
    deciding = status === "review";
  const code = detail?.reference || ref;
  return (
    <main className="access">
      <div className="brand">
        <img src="/mark.svg" alt="" />
        Élan
      </div>
      <section className="stack">
        {pending ? <Mail size={38} /> : <ShieldCheck size={38} />}
        <h1>
          {t(
            pending
              ? "En attente d’accord|Awaiting approval|بانتظار الموافقة"
              : review
                ? detail?.existing === false
                  ? "Nouveau compte|New account|حساب جديد"
                  : "Connexion|Sign-in|تسجيل الدخول"
                : "Mon entraînement|My training|تدريبي",
          )}
        </h1>
        {detail && <strong dir="ltr">{detail.email}</strong>}
        <p role="status">{t(messages[status] || messages.error)}</p>
        {code && (
          <strong dir="ltr" className="familyCode">
            {code}
          </strong>
        )}
        {failed && <p>{t("Reconnexion…|Reconnecting…|إعادة الاتصال…")}</p>}
        {deciding && detail && (
          <>
            <button
              className="primary"
              disabled={busy}
              onClick={() => decide(true)}
            >
              <Check />
              {t("Autoriser|Approve|موافقة")}
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => decide(false)}
            >
              <X />
              {t("Refuser|Deny|رفض")}
            </button>
          </>
        )}
        {!review && !pending && status !== "unavailable" && (
          <a className="button primary" href="/api/login">
            <UserRound />
            {t(
              "Continuer avec Google|Continue with Google|الدخول باستخدام جوجل",
            )}
          </a>
        )}
        {review && !deciding && (
          <a className="button soft" href="/">
            {t("Retour à Élan|Back to Élan|العودة إلى إيلان")}
          </a>
        )}
      </section>
      <Languages language={lang} change={change} />
    </main>
  );
}
