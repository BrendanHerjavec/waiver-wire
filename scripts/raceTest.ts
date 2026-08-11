/**
 * The acceptance test that only Postgres can satisfy:
 * two browser windows clicking the same card at the same moment.
 *
 *   npx tsx scripts/raceTest.ts <roomCode> <repId>
 *
 * Both windows are signed in as the SAME rep — the one on the clock — so the
 * race is genuine rather than being settled by the turn check. Exactly one
 * claim must survive.
 */
import { chromium } from "playwright";

const CODE = process.argv[2] ?? "ZZT1";
const REP = process.argv[3];
const COMPANY = process.argv[4] ?? "Alpha Co";

if (!REP) {
  console.error("usage: tsx scripts/raceTest.ts <roomCode> <repId> [company]");
  process.exit(1);
}

async function main() {
  const browser = await chromium.launch();

  const contexts = await Promise.all(
    [0, 1].map(async () => {
      const ctx = await browser.newContext({
        viewport: { width: 1400, height: 900 },
        colorScheme: "dark",
      });
      await ctx.addInitScript(
        ([code, rep]) => {
          localStorage.setItem(`ww:rep:${code}`, rep);
          localStorage.setItem(`ww:host:${code}`, "1");
        },
        [CODE, REP] as [string, string]
      );
      return ctx;
    })
  );

  const pages = await Promise.all(contexts.map((c) => c.newPage()));

  for (const p of pages) {
    await p.goto(`http://localhost:3000/room/${CODE}`, {
      waitUntil: "networkidle",
    });
  }

  // Start from whichever window is showing the lobby.
  const startButton = pages[0].getByRole("button", { name: /start the draft/i });
  if (await startButton.count()) {
    await startButton.click();
    console.log("  draft started");
  }

  for (const p of pages) {
    await p.waitForSelector("text=ON THE CLOCK", { timeout: 15_000 });
  }
  console.log("  both windows are on the board, both as the rep on the clock");

  const cards = pages.map((p) =>
    p.locator('[role="button"]').filter({ hasText: COMPANY }).first()
  );
  for (const c of cards) await c.waitFor({ timeout: 10_000 });

  // Fire both clicks in the same tick.
  await Promise.all(cards.map((c) => c.click({ timeout: 10_000 })));
  console.log(`  both windows clicked ${COMPANY}`);

  await pages[0].waitForTimeout(2500);

  const toasts = await Promise.all(
    pages.map((p) => p.locator("text=Too slow").count())
  );
  console.log(`  rejection toasts shown: ${toasts.reduce((a, b) => a + b, 0)}`);

  for (const [i, p] of pages.entries()) {
    await p.screenshot({
      path: `${process.env.SHOT_DIR ?? "."}/race-window-${i + 1}.png`,
    });
  }

  await browser.close();
  console.log("  done — now check the database");
}

main();
