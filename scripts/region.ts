/**
 * Dev helper: screenshot a viewport-sized region starting at a y offset.
 *   npx tsx scripts/region.ts /zzpreview 1200 900 draftroom dark
 */
import { chromium } from "playwright";

const route = process.argv[2] ?? "/";
const y = Number(process.argv[3] ?? 0);
const h = Number(process.argv[4] ?? 900);
const name = process.argv[5] ?? "region";
const scheme = (process.argv[6] as "light" | "dark") ?? "dark";
const dir = process.env.SHOT_DIR ?? ".";

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 2,
    colorScheme: scheme,
  });
  await page.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `${dir}/${name}-${scheme}.png`,
    clip: { x: 0, y: 0, width: 1600, height: h },
  });
  await browser.close();
  console.log("done");
}

main();
