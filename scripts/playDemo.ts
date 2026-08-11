/**
 * Drives /demo end to end in a real browser: start the draft, make the human
 * picks, let the bots and the clock handle the rest, and confirm the results
 * screen and the CSV.
 *
 *   npx tsx scripts/playDemo.ts
 */
import { chromium } from "playwright";

const SHOT = process.env.SHOT_DIR ?? ".";

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
    colorScheme: "dark",
  });

  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text()}`);
  });

  await page.goto("http://localhost:3000/demo", { waitUntil: "networkidle" });

  const roster = await page.locator("text=Empty seat").count();
  console.log(`  lobby opens with ${6 - roster} of 6 seats filled`);

  await page.getByRole("button", { name: /start the draft/i }).click();
  await page.waitForSelector("text=ON THE CLOCK", { timeout: 10_000 });
  console.log("  draft is live");

  await page.screenshot({ path: `${SHOT}/demo-live.png` });

  // Play until the results screen appears. When it is our turn, click the top
  // card; otherwise let the bots and the clock work.
  const deadline = Date.now() + 240_000;
  let humanPicks = 0;

  while (Date.now() < deadline) {
    if (await page.locator("text=The board is closed.").count()) break;

    const mine = await page
      .locator("text=You are on the clock")
      .count()
      .catch(() => 0);

    if (mine) {
      const card = page.locator('[role="button"]').first();
      if (await card.count()) {
        await card.click({ timeout: 5000 }).catch(() => {});
        humanPicks++;
        console.log(`  human pick ${humanPicks}`);
      }
    }
    await page.waitForTimeout(700);
  }

  if (!(await page.locator("text=The board is closed.").count())) {
    problems.push("the draft never reached the results screen");
  } else {
    console.log("  results screen reached");
  }

  // Commentary should have appeared during the run.
  const desk = await page.locator("text=From the desk").count();
  if (!desk) problems.push("no analyst lines were written");

  // Undrafted list.
  const undrafted = await page.locator("text=went undrafted").first().textContent();
  console.log(`  ${undrafted?.trim()}`);

  // CSV export.
  const download = await Promise.all([
    page.waitForEvent("download", { timeout: 15_000 }),
    page.getByRole("button", { name: /export csv/i }).click(),
  ]).then(([d]) => d);

  const path = await download.path();
  const fs = await import("node:fs/promises");
  const csv = await fs.readFile(path, "utf8");
  const lines = csv.trim().split("\r\n");
  console.log(`  csv: ${lines.length - 1} rows, ${lines[0].split(",").length} columns`);
  if (lines.length < 20) problems.push("csv looks too short");
  if (!csv.includes("undrafted")) problems.push("csv has no undrafted rows");

  await page.screenshot({ path: `${SHOT}/demo-results.png`, fullPage: true });
  await browser.close();

  if (problems.length) {
    console.error("\n  ✗ " + problems.join("\n  ✗ ") + "\n");
    process.exit(1);
  }
  console.log("\n  Demo played through cleanly.\n");
}

main();
