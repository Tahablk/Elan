import express from "express";
import { sendApproval, sendLoginNotice } from "./approval.js";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import type { connect } from "./database.js";
import { schema } from "../src/data.js";
import { TEXT_RESERVATION } from "./budget.js";
import { chat, chatInput } from "./coach.js";
import { insight } from "./providers.js";
export function createApi(
  database: Awaited<ReturnType<typeof connect>>,
  origin: string,
  prod: boolean,
) {
  const env = process.env,
    secure = origin.startsWith("https:"),
    port = Number(env.PORT || 5173);
  // A credential alone must never switch a free deployment to paid inference.
  const paidAI = env.ENABLE_PAID_AI === "true" && !!env.OPENAI_API_KEY;
  const google = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
  const admin = env.APPROVAL_EMAIL?.trim().toLowerCase() || "";
  const mailKey = env.RESEND_API_KEY?.trim() || "";
  const supervised = !!admin || !!env.VERCEL || (prod && google);
  const configured = google && !!mailKey && z.email().safeParse(admin).success;
  const client = new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    origin + "/api/callback",
  );

  const app = express();
  app.disable("x-powered-by");
  const cookie = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };
  const cookies = (req: express.Request) =>
    Object.fromEntries(
      (req.headers.cookie || "").split(/;\s*/).map((v) => v.split("=")),
    );
  const budget = new Map<string, number>();
  let resetAt = Date.now() + 60000;
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Permissions-Policy": "camera=(self), microphone=()",
      "X-Frame-Options": "DENY",
    });
    if (prod)
      res.set(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; media-src 'self' blob: data:; object-src 'none'; frame-ancestors 'none'",
      );
    next();
  });
  app.use("/api", express.json({ limit: "5mb" }));
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        (req.headers.origin &&
          req.headers.origin !== origin &&
          !(
            !secure &&
            ["http://127.0.0.1:" + port, "http://localhost:" + port].includes(
              req.headers.origin,
            )
          )))
    )
      return res.sendStatus(403);
    const { session = "", oauth, pending } = cookies(req);
    if (supervised && req.method === "POST" && req.path === "/review") {
      if (!configured) return res.sendStatus(503);
      const { review, answer } = z
        .object({
          review: z.string().regex(/^[a-f0-9]{64}$/),
          answer: z.boolean().optional(),
        })
        .parse(req.body);
      const result = await database.reviewLogin(review, admin, answer);
      return result ? res.json(result) : res.sendStatus(410);
    }
    if (supervised && req.method === "POST" && req.path === "/access") {
      if (!configured || !pending) return res.json({ status: "expired" });
      const { day } = z
        .object({ day: z.number().int().min(0).max(6) })
        .parse(req.body);
      const { token, status, reference } = await database.checkLogin(
        pending,
        admin,
        day,
      );
      if (token) {
        res.cookie("session", token, { ...cookie, maxAge: 90 * 86400000 });
        if (session) await database.logout(session);
      }
      if (status !== "pending") res.clearCookie("pending", cookie);
      return res.json({ status, reference });
    }
    if (req.path === "/login" && google && req.method === "GET") {
      if (supervised && !configured) return res.redirect("/?auth=unavailable");
      const state = randomBytes(24).toString("hex");
      res.cookie("oauth", state, { ...cookie, maxAge: 600000 });
      return res.redirect(
        client.generateAuthUrl({
          scope: ["openid", "email"],
          state,
          prompt: "select_account",
        }),
      );
    }
    if (req.path === "/callback" && google && req.method === "GET") {
      res.clearCookie("oauth", cookie);
      if (
        !oauth ||
        req.query.state !== oauth ||
        typeof req.query.code !== "string"
      )
        return res.redirect("/?auth=error");
      try {
        const { tokens } = await client.getToken(req.query.code);
        const user = (
          await client.verifyIdToken({
            idToken: tokens.id_token!,
            audience: env.GOOGLE_CLIENT_ID,
          })
        ).getPayload();
        if (
          !user?.sub ||
          !user.email_verified ||
          !user.email ||
          !z.email().safeParse(user.email).success
        )
          throw Error();
        const allow = env.GOOGLE_ALLOWED_EMAILS?.toLowerCase()
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (allow?.length && !allow.includes(user.email?.toLowerCase() || ""))
          throw Error();
        const owner = await database.owner(session);
        if (supervised) {
          if (!configured) return res.redirect("/?auth=unavailable");
          if (await database.approvedGoogle(user.sub)) {
            const token = await database.open(new Date().getDay(), user.sub);
            await database.logout(session);
            res.cookie("session", token, { ...cookie, maxAge: 90 * 86400000 });
            res.clearCookie("pending", cookie);
            try {
              await sendLoginNotice(mailKey, admin, user.email);
            } catch (error) {
              console.error("Élan login notice failed", error);
            }
            return res.redirect("/");
          }
          const request = await database.requestLogin(
            user.sub,
            user.email,
            admin,
            owner,
          );
          if (!request) return res.redirect("/?auth=limited");
          try {
            await sendApproval(mailKey, admin, origin, user.email, request);
          } catch {
            await database.reviewLogin(request.review, admin, false);
            return res.redirect("/?auth=delivery");
          }
          res.cookie("pending", request.browser, {
            ...cookie,
            maxAge: 15 * 60000,
          });
          return res.redirect("/?auth=pending");
        }
        const token = await database.open(new Date().getDay(), user.sub, owner);
        await database.logout(session);
        res.cookie("session", token, { ...cookie, maxAge: 90 * 86400000 });
        return res.redirect("/");
      } catch {
        return res.redirect("/?auth=error");
      }
    }
    let owner = await database.owner(session);
    if (supervised) {
      const account = owner && (await database.read(owner));
      if (!account || !account.google) {
        if (req.path === "/state" && req.method === "GET")
          return res.status(401).json({
            access: configured
              ? pending
                ? "pending"
                : "login"
              : "unavailable",
          });
        return res.sendStatus(401);
      }
      res.locals.account = account;
      return next();
    }
    if (!owner && req.path === "/state" && req.method === "GET") {
      const day = Number(req.query.day);
      const token = await database.open(
        Number.isInteger(day) && day >= 0 && day <= 6
          ? day
          : new Date().getDay(),
      );
      res.cookie("session", token, { ...cookie, maxAge: 90 * 86400000 });
      owner = await database.owner(token);
    }
    if (!owner) return res.sendStatus(401);
    const account = await database.read(owner);
    if (!account) return res.sendStatus(401);
    res.locals.account = account;
    next();
  });
  app.get("/api/state", (_req, res) => {
    const { id, google: sub, revision, data } = res.locals.account;
    res.json({
      id,
      revision,
      data: schema.parse(data),
      signed: !!sub,
      google,
      ai: paidAI && !!sub,
      speech: false,
    });
  });
  app.put("/api/state", async (req, res) => {
    const { id, revision, data } = z
      .object({
        id: z.uuid(),
        revision: z.number().int().nonnegative(),
        data: schema,
      })
      .parse(req.body);
    if (id !== res.locals.account.id) return res.sendStatus(403);
    const updated = await database.save(id, revision, data);
    if (!updated) return res.sendStatus(409);
    res.json({ revision: updated });
  });
  app.post("/api/logout", async (req, res) => {
    await database.logout(cookies(req).session);
    res.clearCookie("session", cookie).sendStatus(204);
  });
  app.delete("/api/account", async (req, res) => {
    if (req.body.id !== res.locals.account.id) return res.sendStatus(403);
    await database.erase(res.locals.account.id);
    res.clearCookie("session", cookie).sendStatus(204);
  });
  const label = z.string().trim().min(1).max(40);
  const code = z.string().regex(/^[A-F0-9]{12}$/);
  const familyAction = z.discriminatedUnion("action", [
    z.object({ action: z.literal("list") }),
    z.object({ action: z.literal("inviteFriend"), label }),
    z.object({ action: z.literal("acceptFriend"), code, label }),
    z.object({ action: z.literal("monitor"), label }),
    z.object({ action: z.literal("create"), label }),
    z.object({ action: z.literal("preview"), code }),
    z.object({ action: z.literal("share"), code, label }),
    z.object({ action: z.literal("revoke"), link: z.uuid() }),
  ]);
  app.post("/api/family", async (req, res) => {
    const { id, google } = res.locals.account;
    if (!google || id !== req.body?.id) return res.sendStatus(403);
    const input = familyAction.parse(req.body);
    switch (input.action) {
      case "inviteFriend":
        return res.json(await database.issueCode(id, input.label, true));
      case "monitor":
        if (!(await database.shareMonitor(id, admin, input.label)))
          return res.sendStatus(404);
        break;
      case "acceptFriend":
        if (!(await database.share(id, input.code, input.label, true)))
          return res.sendStatus(404);
        break;
      case "create":
        return res.json(await database.issueCode(id, input.label));
      case "preview": {
        const result = await database.previewCode(id, input.code);
        return result ? res.json(result) : res.sendStatus(404);
      }
      case "share":
        if (!(await database.share(id, input.code, input.label)))
          return res.sendStatus(404);
        break;
      case "revoke":
        await database.revoke(id, input.link);
        break;
    }
    res.json(await database.family(id, admin));
  });
  app.post("/api/:service", async (req, res) => {
    const a = res.locals.account,
      service = req.params.service;
    if (!a.google || a.id !== req.body.id) return res.sendStatus(403);
    if (!paidAI) return res.sendStatus(403);
    if (Date.now() > resetAt) {
      budget.clear();
      resetAt = Date.now() + 60000;
    }
    const k = a.id + service,
      n = (budget.get(k) || 0) + 1;
    if (n > (service === "speech" ? 70 : 6)) return res.sendStatus(429);
    budget.set(k, n);
    if (service === "chat") {
      if (!env.OPENAI_API_KEY) return res.sendStatus(503);
      const { messages } = chatInput.parse(req.body);
      if (messages.at(-1)?.role !== "user") return res.sendStatus(400);
      if (!(await database.reserveChat(a.id))) return res.sendStatus(429);
      const settle = await database.reserveAI(TEXT_RESERVATION);
      if (!settle) return res.sendStatus(429);
      return res.json(await chat(a.data, messages, settle));
    }
    if (service === "speech") return res.sendStatus(503);
    const w = a.data.workouts.at(-1);
    if (service === "insight" && w && !w.pain) {
      const settle = await database.reserveAI(TEXT_RESERVATION);
      if (!settle) return res.sendStatus(429);
      return res.json(await insight(w, settle));
    }
    res.sendStatus(400);
  });
  app.use("/api", (_req, res) => {
    res.sendStatus(404);
  });
  app.use(((err, req, res, next) => {
    res.sendStatus(err instanceof z.ZodError || err.status === 400 ? 400 : 503);
  }) as express.ErrorRequestHandler);
  return app;
}
