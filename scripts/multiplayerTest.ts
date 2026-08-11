/**
 * The full path, through the app's own front door, against real Supabase.
 *
 *   npx tsx scripts/multiplayerTest.ts
 *
 * Two browser windows: one hosts, one joins by code. Checks that the roster
 * updates live, that four bots fill the room, that a pick in one window shows
 * up in the other without a reload, and that the draft ends with a results
 * screen and a CSV.
 */
import { chromium, type Page } from "playwright";

const SHOT = process.env.SHOT_DIR ?? ".";
const BASE = "http://localhost:3000";

const problems: string[] = [];
function check(label: string, pass: boolean, detail = "") {
  console.log(`  ${pass ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!pass) problems.push(label);
}

async function watchFor(page: Page, label: string) {
  page.on("pageerror", (e) => problems.push(`${label} page error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("favicon")) {
      problems.push(`${label} console: ${m.text().slice(0, 160)}`);
    }
  });
}

async function main() {
  const browser = await chromium.launch();
  const host = await (await browser.newContext({
    viewport: { width: 1500, height: 950 },
    colorScheme: "dark",
  })).newPage();
  const guest = await (await browser.newContext({
    viewport: { width: 1500, height: 950 },
    colorScheme: "dark",
  })).newPage();

  await watchFor(host, "host");
  await watchFor(guest, "guest");

  // ── host opens a room ──────────────────────────────────────────────────
  await host.goto(BASE, { waitUntil: "networkidle" });
  await host.getByPlaceholder("Jordan Reese").fill("Brendan Hale");
  await host.getByRole("button", { name: "Data Infrastructure" }).click();
  await host.getByRole("button", { name: "Fintech" }).click();
  await host.getByRole("button", { name: /open the room/i }).click();

  await host.waitForURL(/\/room\/[A-Z0-9]+/, { timeout: 20_000 });
  const code = host.url().split("/room/")[1];
  check("host created a room", Boolean(code), code);

  await host.waitForSelector("text=The room", { timeout: 15_000 });

  // ── guest joins by code, host sees it live ────────────────────────────
  await guest.goto(BASE, { waitUntil: "networkidle" });
  await guest.getByRole("button", { name: /join with a code/i }).click();
  await guest.getByPlaceholder("ABCD").fill(code);
  await guest.getByPlaceholder("Jordan Reese").fill("Priya Nair");
  await guest.getByRole("button", { name: /take a seat/i }).click();
  await guest.waitForURL(/\/room\//, { timeout: 20_000 });

  // The host must learn about it without reloading. That is realtime.
  const appeared = await host
    .waitForSelector("text=Priya Nair", { timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  check("roster updated live in the host window", appeared);

  // ── fill with bots and start ──────────────────────────────────────────
  await host.getByRole("button", { name: /fill to six/i }).click();
  // Wait for the condition rather than a fixed delay — the roster arrives over
  // realtime, so a sleep just races it.
  const filled = await host
    .waitForFunction(
      () => !document.body.innerText.includes("Empty seat"),
      undefined,
      { timeout: 15_000 }
    )
    .then(() => true)
    .catch(() => false);
  check("room filled to six", filled);

  await host.getByRole("button", { name: /start the draft/i }).click();
  const bothLive = await Promise.all(
    [host, guest].map((p) =>
      p
        .waitForSelector("text=ON THE CLOCK", { timeout: 20_000 })
        .then(() => true)
        .catch(() => false)
    )
  );
  check("board revealed in both windows", bothLive.every(Boolean));

  await host.screenshot({ path: `${SHOT}/mp-host-live.png` });

  // ── play it out ───────────────────────────────────────────────────────
  let firstPickSeenByOther = false;
  const deadline = Date.now() + 300_000;

  while (Date.now() < deadline) {
    if (await host.locator("text=The board is closed.").count()) break;

    for (const page of [host, guest]) {
      if (await page.locator("text=You are on the clock").count()) {
        const card = page.locator('[role="button"]').first();
        if (await card.count()) {
          await card.click({ timeout: 5000 }).catch(() => {});

          // After the very first pick, the OTHER window must show it.
          if (!firstPickSeenByOther) {
            const other = page === host ? guest : host;
            firstPickSeenByOther = await other
              .waitForSelector("text=Pick 1", { timeout: 10_000 })
              .then(() => true)
              .catch(() => false);
          }
        }
      }
    }
    await host.waitForTimeout(600);
  }

  const finished = Boolean(
    await host.locator("text=The board is closed.").count()
  );
  check("draft reached the results screen", finished);
  check("a pick propagated to the other window", firstPickSeenByOther);

  // The guest learns the draft ended over realtime, so wait for it rather
  // than sampling the instant the host's own screen flips.
  const guestSeesResults = await guest
    .waitForSelector("text=The board is closed.", { timeout: 15_000 })
    .then(() => true)
    .catch(() => false);
  check("both windows ended on results", guestSeesResults);

  // The desk is the only ordered list on the results screen. Every pick should
  // have a line — two bots landing in one refresh used to drop one silently.
  await host.waitForTimeout(2500);
  const lines = await host.locator("ol > li").count();
  check("every pick got an analyst line", lines === 18, `${lines} of 18`);

  const undrafted =
    (await host.locator("text=went undrafted").first().textContent()) ?? "";
  console.log(`    ${undrafted.trim()}`);

  const download = await Promise.all([
    host.waitForEvent("download", { timeout: 20_000 }),
    host.getByRole("button", { name: /export csv/i }).click(),
  ])
    .then(([d]) => d)
    .catch(() => null);

  if (!download) {
    check("CSV exported", false);
  } else {
    const fs = await import("node:fs/promises");
    const csv = await fs.readFile((await download.path())!, "utf8");
    const rows = csv.trim().split("\r\n");
    check("CSV exported", rows.length > 20, `${rows.length - 1} rows`);
    check("CSV lists undrafted leads", csv.includes("undrafted"));
  }

  await host.screenshot({ path: `${SHOT}/mp-results.png`, fullPage: true });
  await browser.close();

  console.log(`\n  room code: ${code}`);
  if (problems.length) {
    console.error(`\n  ✗ ${problems.length} problem(s):`);
    for (const p of problems) console.error(`    ${p}`);
    process.exit(1);
  }
  console.log("\n  Full multiplayer path is clean.\n");
}

main();
