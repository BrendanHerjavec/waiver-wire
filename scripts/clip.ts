/**
 * Dev helper: screenshot a single element.
 *   npx tsx scripts/clip.ts /cards "text=Cobalt Ledger" cobalt
 */
import { chromium } from "playwright";

const route = process.argv[2] ?? "/";
const selector = process.argv[3] ?? "body";
const name = process.argv[4] ?? "clip";
const scheme = (process.argv[5] as "light" | "dark") ?? "dark";
const dir = process.env.SHOT_DIR ?? ".";

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1200 },
    deviceScaleFactor: 3,
    colorScheme: scheme,
  });
  await page.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.locator(selector).first().screenshot({
    path: `${dir}/${name}-${scheme}.png`,
  });
  await browser.close();
  console.log("done");
}

main();
