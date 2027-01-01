// USD micro-units. Reserve before every request, including calls that later fail.
export const MONTHLY_AI_LIMIT = 5_000_000;
export const TEXT_RESERVATION = 100_000;
export const AI_MODEL = "gpt-6.1-terra";
export type Settle = (usage: unknown) => Promise<void>;
export function usageCost(usage: unknown): number | undefined {
  const u = usage as { input_tokens?: number; output_tokens?: number };
  if (
    !u ||
    !Number.isSafeInteger(u.input_tokens) ||
    !Number.isSafeInteger(u.output_tokens) ||
    u.input_tokens! < 0 ||
    u.output_tokens! < 0
  )
    return;
  // Input is conservatively priced at the documented standard cache-write rate.
  // No cache discount is taken. Output includes reasoning tokens.
  return Math.ceil(u.input_tokens! * 1.25 + u.output_tokens! * 5);
}
