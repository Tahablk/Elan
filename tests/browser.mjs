import { chromium } from "playwright";
export async function launch() {
  if (!process.env.BROWSER_MODULE) return chromium.launch();
  const { default: binary } = await import(process.env.BROWSER_MODULE);
  return chromium.launch({
    executablePath: await binary.executablePath(),
    args: binary.args,
  });
}
