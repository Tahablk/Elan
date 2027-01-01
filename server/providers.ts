import { z } from "zod";
import { type Workout } from "../src/data.js";
import { AI_MODEL, type Settle } from "./budget.js";
const env = process.env;
export async function ask<T extends z.ZodType>(
  schema: T,
  prompt: string,
  instructions?: string,
  settle?: Settle,
) {
  if (!env.OPENAI_API_KEY) throw Error("Missing configuration");
  const model = AI_MODEL;
  if (
    Buffer.byteLength(
      JSON.stringify({ prompt, instructions, schema: z.toJSONSchema(schema) }),
    ) > 40000
  )
    throw Error("Request too long");
  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(30000),
    headers: {
      Authorization: "Bearer " + env.OPENAI_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      ...(instructions ? { instructions } : {}),
      reasoning: { effort: "none" },
      service_tier: "default",
      store: false,
      max_output_tokens: 1400,
      input: [
        {
          role: "user",
          content: [{ type: "input_text", text: prompt }],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "result",
          strict: true,
          schema: z.toJSONSchema(schema, { target: "draft-7" }),
        },
      },
    }),
  });
  if (!res.ok) throw Error("Provider unavailable");
  const body = await res.json();
  if (settle) await settle(body.usage);
  const raw = body.output?.find((x: { type: string }) => x.type === "message")
    ?.content?.[0]?.text;
  return schema.parse(JSON.parse(raw)) as z.output<T>;
}
// Only select observations that can be independently verified from the session.
export async function insight(w: Workout, settle?: Settle) {
  const allowed = [
    "sets",
    "time",
    ...(w.tired ? ["tired"] : []),
    ...(w.observations.includes("slow") ? ["slow"] : []),
    ...(w.difficulty === "hard" ? ["hard"] : []),
  ];
  return ask(
    z.object({ focus: z.enum(allowed) }),
    "Choose the most useful fact to explain in a short post-workout summary. Prioritize fatigue, difficulty and fast movement. " +
      JSON.stringify({
        sets: w.sets.length,
        seconds: w.seconds,
        difficulty: w.difficulty,
        tired: w.tired,
        observations: w.observations.filter((o) => o === "slow"),
      }),
    undefined,
    settle,
  );
}
export async function speak(text: string, lang: "fr" | "en" | "ar") {
  if (!env.GOOGLE_TTS_KEY) throw Error();
  const res = await fetch(
    "https://texttospeech.googleapis.com/v1/text:synthesize",
    {
      method: "POST",
      headers: {
        "X-Goog-Api-Key": env.GOOGLE_TTS_KEY,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        input: { text },
        voice: {
          languageCode: { fr: "fr-FR", en: "en-US", ar: "ar-XA" }[lang],
        },
        audioConfig: { audioEncoding: "MP3" },
      }),
    },
  );
  if (!res.ok) throw Error();
  return { audio: z.string().parse((await res.json()).audioContent) };
}
