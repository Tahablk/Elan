export type VoiceLang = "fr" | "en" | "ar";
export const instructionUrl = (language: VoiceLang, id: string) =>
  `/voice/${language}/${id}.mp3`;
export class Speaker {
  private generation = 0;
  private seen = new Map<string, number>();
  private audio?: HTMLAudioElement;
  private queue: { text: string; priority: number }[] = [];
  private busy = -1;
  constructor(
    private language: VoiceLang,
    public volume: number,
    private cloud: boolean,
    private unavailable: () => void,
    private id?: string,
  ) {}
  stop() {
    this.generation++;
    this.queue = [];
    this.busy = -1;
    this.seen.clear();
    this.audio?.pause();
    window.speechSynthesis?.cancel();
  }
  explain(exercise: string) {
    this.stop();
    const token = this.generation;
    const audio = new Audio(instructionUrl(this.language, exercise));
    this.audio = audio;
    audio.volume = this.volume;
    void audio.play().catch(() => {
      if (token === this.generation) this.unavailable();
    });
  }
  say(text: string, priority = 1, cooldown = 3500) {
    if (!this.volume || Date.now() - (this.seen.get(text) ?? 0) < cooldown)
      return;
    if (priority > this.busy && this.busy >= 0) this.stop();
    this.seen.set(text, Date.now());
    this.queue = this.queue.filter((q) => q.priority > priority);
    this.queue.push({ text, priority });
    if (this.busy < 0) void this.next();
  }
  private async next() {
    const item = this.queue.shift();
    if (!item) {
      this.busy = -1;
      return;
    }
    this.busy = item.priority;
    const token = this.generation;
    const finish = (failed = false) => {
      if (this.generation === token) {
        if (failed) this.unavailable();
        void this.next();
      }
    };
    const synth = window.speechSynthesis;
    const voice = synth
      ?.getVoices()
      .filter((v) => v.lang.startsWith(this.language))
      .sort((a, b) => Number(b.localService) - Number(a.localService))[0];
    if (voice || (!this.cloud && synth)) {
      const msg = new SpeechSynthesisUtterance(item.text);
      msg.volume = this.volume;
      msg.lang = { fr: "fr-FR", en: "en-US", ar: "ar-SA" }[this.language];
      msg.rate = 0.88;
      if (voice) msg.voice = voice;
      msg.onend = () => finish();
      msg.onerror = () => finish(true);
      synth.speak(msg);
    } else if (this.cloud) {
      try {
        const response = await fetch("/api/speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: this.id,
            lang: this.language,
            text: item.text,
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (!response.ok) throw Error();
        const { audio } = await response.json();
        if (this.generation !== token) return;
        this.audio = new Audio("data:audio/mp3;base64," + audio);
        this.audio.volume = this.volume;
        this.audio.onended = () => finish();
        this.audio.onerror = () => finish(true);
        await this.audio.play();
      } catch {
        finish(true);
      }
    } else finish(true);
  }
}
