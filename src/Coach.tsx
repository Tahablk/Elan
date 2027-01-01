import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Volume2 } from "lucide-react";
import { localCoach } from "./localCoach";
import { api, Modal, safety, useApp } from "./ui";
import { eligible, exercise, prescription } from "./library";
import { key } from "./data";
import { Speaker } from "./voice";
type Message = {
  role: "user" | "assistant";
  text: string;
  exercises?: string[];
  action?: "plan" | "explain" | "none";
};
export function Coach({
  close,
  start,
}: {
  close: () => void;
  start: (ids: string[]) => void;
}) {
  const { id, t, p, data, save, ai, speech } = useApp();
  const [messages, set] = useState<Message[]>([]),
    [text, input] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [consent, agree] = useState(false),
    [saved, mark] = useState(false);
  const speaker = useRef(
    new Speaker(
      p.lang,
      p.volume,
      p.cloud && speech,
      () =>
        fail(
          t(
            "Voix indisponible. Les explications restent affichées.|Voice unavailable. Instructions remain on screen.|الصوت غير متاح. التعليمات ظاهرة على الشاشة.",
          ),
        ),
      id,
    ),
  );
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => () => speaker.current.stop(), []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [messages, busy]);
  const available = eligible(p);
  async function send(value = text) {
    if (!value.trim() || busy || (ai && !consent)) return;
    const next: Message[] = [...messages, { role: "user", text: value.trim() }];
    set(next);
    input("");
    wait(true);
    fail("");
    mark(false);
    try {
      const result = ai
        ? await api("chat", {
            id,
            consent: true,
            messages: next
              .slice(-8)
              .map(({ role, text }) => ({ role, text: text.slice(0, 1200) })),
          })
        : localCoach(data, value, safety, messages.at(-1)?.exercises);
      if (
        !Array.isArray(result.exercises) ||
        result.exercises.some((x: string) => !available.some((e) => e.id === x))
      )
        throw Error();
      set([
        ...next,
        {
          role: "assistant",
          text: result.reply,
          exercises: result.exercises,
          action: result.action,
        },
      ]);
    } catch (e) {
      fail(
        t(
          String(e).includes("429")
            ? "Limite de messages atteinte. Réessayez plus tard, ou utilisez la bibliothèque.|Message limit reached. Try later, or use the library.|بلغت حد الرسائل. حاول لاحقاً أو استخدم المكتبة."
            : "Assistant indisponible. Réessayez. Les exercices restent accessibles.|Assistant unavailable. Retry. You can still use the exercises.|المساعد غير متاح. أعد المحاولة أو استخدم التمارين.",
        ),
      );
      input(value);
    } finally {
      wait(false);
    }
  }
  return (
    <Modal title={t("Mon assistant|My assistant|مساعدي")} close={close}>
      <p>
        {t(
          "Posez une question, découvrez un mouvement ou préparez une séance à partir des exercices disponibles.|Ask a question, learn a movement or prepare a session from the available exercises.|اسأل سؤالاً أو تعلم حركة أو حضّر جلسة من التمارين المتاحة.",
        )}
      </p>
      {!ai && (
        <small>
          {t(
            "Guide local gratuit. Les réponses suivent le catalogue. Vos questions restent sur cet appareil.|Free local guide. Answers come from the exercise library. Your questions stay on this device.|دليل محلي مجاني. الإجابات من مكتبة التمارين وتبقى الأسئلة على جهازك.",
          )}
        </small>
      )}
      {ai && (
        <>
          <label className="choice">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => agree(e.target.checked)}
            />
            {t(
              "J’accepte d’envoyer mes messages et la liste des exercices compatibles à OpenAI. Aucune vidéo n’est envoyée.|I agree to send my messages and compatible exercise list to OpenAI. No video is sent.|أوافق على إرسال رسائلي وقائمة التمارين المناسبة إلى OpenAI. لا يُرسل فيديو.",
            )}
          </label>
          <small>
            {t(
              "20 messages par jour, dans la limite du budget mensuel partagé. Évitez les informations personnelles ou médicales. Le chat n’est pas enregistré dans votre compte.|20 messages per day, subject to the shared monthly allowance. Avoid personal or medical details. Chat is not saved in your account.|20 رسالة يومياً ضمن الميزانية الشهرية المشتركة. تجنب التفاصيل الشخصية والطبية. لا تُحفظ الدردشة في حسابك.",
            )}
          </small>
        </>
      )}
      <div className="row wrap">
        {[
          "Une séance complète|A full-body session|جلسة لكل الجسم",
          "Explique les squats|Explain squats|اشرح القرفصاء",
          "Sans haltères|Without dumbbells|دون أثقال",
        ].map((q) => (
          <button
            className="soft"
            key={q}
            disabled={(ai && !consent) || busy}
            onClick={() => send(t(q))}
          >
            {t(q)}
          </button>
        ))}
      </div>
      <div
        className="chatMessages"
        role="log"
        aria-label={t("Conversation|Conversation|المحادثة")}
      >
        {messages.map((m, i) => (
          <article className={"chatMessage " + m.role} key={i}>
            <strong>{m.role === "user" ? t("Vous|You|أنت") : "Élan"}</strong>
            <p>{m.text}</p>
            {m.role === "assistant" && (
              <button
                className="soft"
                aria-label={t(
                  "Écouter la réponse|Listen to reply|استمع إلى الرد",
                )}
                onClick={() => {
                  speaker.current.stop();
                  if (!ai && m.action === "explain" && m.exercises?.length)
                    speaker.current.explain(m.exercises[0]);
                  else speaker.current.say(m.text, 3);
                }}
              >
                <Volume2 />
              </button>
            )}
            {!!m.exercises?.length && (
              <div className="stack">
                {m.exercises.map((x) => (
                  <button
                    className="soft"
                    key={x}
                    onClick={() => {
                      close();
                      start([x]);
                    }}
                  >
                    {t(exercise(x).name)} ·{" "}
                    {prescription(data, x).reps / (x === "walk" ? 60 : 1)}{" "}
                    {x === "walk"
                      ? "min"
                      : exercise(x).timed
                        ? t("s|s|ث")
                        : t("rép.|reps|تكرارات")}
                  </button>
                ))}
                {m.action === "plan" && (
                  <>
                    <button
                      className="primary"
                      onClick={() => {
                        close();
                        start(m.exercises!);
                      }}
                    >
                      {t(
                        "Expliquer puis commencer|Explain then start|شرح ثم بدء",
                      )}
                    </button>
                    <button
                      className="soft"
                      disabled={saved}
                      onClick={async () => {
                        if (
                          await save({
                            ...data,
                            plans: {
                              ...data.plans,
                              [key(new Date())]: m.exercises!,
                            },
                          })
                        )
                          mark(true);
                      }}
                    >
                      {t(
                        saved
                          ? "Séance enregistrée|Session saved|حُفظت الجلسة"
                          : "Remplacer la séance d’aujourd’hui|Replace today's session|استبدال جلسة اليوم",
                      )}
                    </button>
                  </>
                )}
              </div>
            )}
          </article>
        ))}
        {busy && (
          <p role="status">
            {t(
              "Élan prépare sa réponse…|Élan is preparing a reply…|إيلان يحضر الرد…",
            )}
          </p>
        )}
        <div ref={end} />
      </div>
      {error && <p role="alert">{error}</p>}
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <label>
          {t("Votre question|Your question|سؤالك")}
          <textarea
            rows={3}
            maxLength={1200}
            value={text}
            onChange={(e) => input(e.target.value)}
            placeholder={t(
              "Comment faire le tirage dos ?|How do I do a row?|كيف أؤدي تمرين التجديف؟",
            )}
          />
        </label>
        <button
          className="primary"
          disabled={(ai && !consent) || busy || !text.trim()}
        >
          <Send />
          {t("Envoyer|Send|إرسال")}
        </button>
      </form>
      <details>
        <summary>
          {t(
            "Choisir un exercice expliqué|Choose an explained exercise|اختر تمريناً مشروحاً",
          )}
        </summary>
        <div className="stack">
          {available.map((e) => (
            <button
              className="soft"
              key={e.id}
              onClick={() => {
                close();
                start([e.id]);
              }}
            >
              <MessageCircle />
              {t(e.name)}
            </button>
          ))}
        </div>
      </details>
    </Modal>
  );
}
