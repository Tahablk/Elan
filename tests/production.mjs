import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout } from "node:timers/promises";
import assert from "node:assert/strict";
const env = {
  ...process.env,
  PORT: "5196",
  HOST: "127.0.0.1",
  APP_ORIGIN: "http://127.0.0.1:5196",
  DATA_PATH: "memory://",
  DATABASE_URL: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  OPENAI_API_KEY: "",
  GOOGLE_TTS_KEY: "",
  APPROVAL_EMAIL: "",
  RESEND_API_KEY: "",
  VERCEL: "",
};
const server = spawn(
  process.execPath,
  ["--import", "tsx", "server/index.ts", "--production"],
  { env, stdio: "inherit" },
);
try {
  for (let i = 0; i < 60; i++) {
    if (
      await fetch(env.APP_ORIGIN)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await setTimeout(100);
  }
  const tests = spawn("npm", ["run", "test:browser"], {
    stdio: "inherit",
    env: { ...env, TEST_URL: env.APP_ORIGIN },
  });
  const [code] = await once(tests, "exit");
  assert.equal(code, 0);
} finally {
  server.kill();
}
