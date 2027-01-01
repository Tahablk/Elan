import { test } from "node:test";
import assert from "node:assert/strict";
import { Speaker } from "../src/voice";
test("French and Arabic audio dispatch, cooldown, interruption, mute and queue", () => {
  const spoken: { text: string; lang: string; onend: () => void }[] = [];
  const synth = {
    getVoices: () => [{ lang: "ar-SA" }, { lang: "fr-FR" }],
    speak: (v: (typeof spoken)[number]) => spoken.push(v),
    cancel: () => {},
  };
  Object.assign(globalThis, {
    window: { speechSynthesis: synth },
    SpeechSynthesisUtterance: class {
      constructor(public text: string) {}
    },
  });
  const s = new Speaker("ar", 0.8, false, () => assert.fail());
  s.say("ابدأ");
  s.say("ابدأ");
  assert.equal(spoken[0].lang, "ar-SA");
  s.say("التالي");
  assert.equal(spoken.length, 1);
  s.say("قف", 4);
  assert.equal(spoken.at(-1)?.text, "قف");
  s.stop();
  const fr = new Speaker("fr", 1, false, () => assert.fail());
  fr.say("Bonjour");
  fr.say("Deux");
  assert.equal(spoken.at(-1)?.lang, "fr-FR");
  spoken.at(-1)?.onend();
  assert.equal(spoken.at(-1)?.text, "Deux");
  fr.volume = 0;
  fr.say("Trois");
  assert.equal(spoken.length, 4);
});
