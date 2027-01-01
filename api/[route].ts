import type { IncomingMessage, ServerResponse } from "node:http";
import { createApi } from "../server/app.js";
import { connect } from "../server/database.js";

let ready: Promise<ReturnType<typeof createApi>> | undefined;
async function initialize() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const origin = process.env.APP_ORIGIN || (domain ? "https://" + domain : "");
  if (!url || !origin.startsWith("https://"))
    throw Error("Missing deployment configuration");
  return createApi(await connect(url), origin, true);
}
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  try {
    ready ??= initialize();
    const app = await ready;
    app(req, res);
  } catch (error) {
    ready = undefined;
    console.error(
      "Élan startup error",
      (error as { code?: string }).code || "configuration",
    );
    res.setHeader("Cache-Control", "no-store");
    res.writeHead(503).end("Service unavailable");
  }
}
