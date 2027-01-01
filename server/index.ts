import express from "express";
import { resolve } from "node:path";
import { connect } from "./database.js";
import { createApi } from "./app.js";
import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile();
const env = process.env,
  prod = process.argv.includes("--production"),
  port = Number(env.PORT || 5173);
const origin = env.APP_ORIGIN || "http://localhost:" + port;
const database = await connect(env.DATABASE_URL, env.DATA_PATH);
const app = createApi(database, origin, prod);
if (prod) {
  app.use(express.static("dist"));
  app.get("/{*path}", (_req, res) => res.sendFile(resolve("dist/index.html")));
} else {
  const vite = await import("vite");
  const server = await vite.createServer({
    server: {
      middlewareMode: true,
      fs: {
        deny: [
          ".env",
          ".env.*",
          "**/.git/**",
          "**/.data/**",
          "**/server/**",
          "**/*.{crt,pem}",
        ],
      },
      hmr: false,
    },
    appType: "spa",
  });
  app.use(server.middlewares);
}
app.listen(port, env.HOST || "127.0.0.1", () => console.log("Élan " + origin));
