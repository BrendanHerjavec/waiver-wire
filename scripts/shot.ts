/**
 * Dev helper: screenshot a route in both colour schemes.
 *   npx tsx scripts/shot.ts /cards out
 */
import { chromium } from "playwright";

const route = process.argv[2] ?? "/";
const name = process.argv[3] ?? "shot";
const dir = process.env.SHOT_DIR ?? ".";

async function main() {
  const browser = await chromium.launch();
  for (const scheme of ["light", "dark"] as const) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1200 },
      deviceScaleFactor: 2,
      colorScheme: scheme,
    });
    await page.goto(`http://localhost:3000${route}`, {
      waitUntil: "networkidle",
    });
    await page.waitForTimeout(600);
    await page.screenshot({
      path: `${dir}/${name}-${scheme}.png`,
      fullPage: true,
    });
    await page.close();
  }
  await browser.close();
  console.log("done");
}

main();
