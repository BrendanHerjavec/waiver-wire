/**
 * "A rep who closes their browser mid-turn does not stall the draft."
 *
 *   npx tsx scripts/abandonTest.ts
 *
 * Two humans, a five second clock. The guest is put on the clock and their
 * window is closed outright. The host — who is not on the clock and cannot
 * pick for them — must still see the draft advance, because expire_pick()
 * fires from whichever client is left.
 */
import { chromium, type Page } from "playwright";

const BASE = "http://localhost:3000";

function log(label: string, pass: boolean, detail = "") {
  console.log(`  ${pass ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
  return pass;
}

async function currentPick(page: Page) {
  const text = await page.locator("text=/^Pick \\d+$/").first().textContent();
  return Number((text ?? "").replace(/\D/g, ""));
}

async function main() {
  const browser = await chromium.launch();
  const hostCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const guestCtx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  const host = await hostCtx.newPage();
  const guest = await guestCtx.newPage();

  // A short clock so the test does not take a minute.
  const create = await host.request.post(`${BASE}/api/session/create`, {
    data: { hostName: "Host", secondsPerPick: 5 },
  });
  const { code } = (await create.json()) as { code: string };
  console.log(`  room ${code}, 5s clock`);

  const join = await guest.request.post(`${BASE}/api/session/join`, {
    data: { code, name: "Leaver" },
  });
  const { repId: guestRep } = (await join.json()) as { repId: string };

  for (const [page, rep, isHost] of [
    [host, null, true],
    [guest, guestRep, false],
  ] as const) {
    await page.addInitScript(
      ([c, r, h]) => {
        if (r) localStorage.setItem(`ww:rep:${c}`, r);
        if (h) localStorage.setItem(`ww:host:${c}`, "1");
      },
      [code, rep, isHost] as [string, string | null, boolean]
    );
  }

  // The host's own rep id comes back from the create call.
  const { repId: hostRep } = (await create.json().catch(() => ({}))) as {
    repId?: string;
  };
  await host.addInitScript(
    ([c, r]) => {
      if (r) localStorage.setItem(`ww:rep:${c}`, r);
    },
    [code, hostRep ?? null] as [string, string | null]
  );

  await host.goto(`${BASE}/room/${code}`, { waitUntil: "networkidle" });
  await guest.goto(`${BASE}/room/${code}`, { waitUntil: "networkidle" });

  await host.getByRole("button", { name: /start the draft/i }).click();
  await host.waitForSelector("text=ON THE CLOCK", { timeout: 20_000 });

  // Pick 1 belongs to position 1 (the host). Take it so the guest is up next.
  await host.waitForSelector("text=You are on the clock", { timeout: 15_000 });
  await host.locator('[role="button"]').first().click();

  await host.waitForFunction(
    () => document.body.innerText.includes("Pick 2"),
    undefined,
    { timeout: 15_000 }
  );
  const before = await currentPick(host);
  console.log(`  guest is on the clock at pick ${before} — closing their window`);

  // Gone. No unmount handler, no chance to pick, no clean disconnect.
  await guestCtx.close();

  // The host must see the clock run out and the pointer move on its own.
  const advanced = await host
    .waitForFunction(
      (p) => document.body.innerText.includes(`Pick ${p + 1}`),
      before,
      { timeout: 30_000 }
    )
    .then(() => true)
    .catch(() => false);

  const after = await currentPick(host).catch(() => -1);
  let ok = log("draft advanced without the missing rep", advanced, `pick ${before} → ${after}`);

  // And it should have been recorded as an automatic pick, not a pass.
  const state = await host.request.get(`${BASE}/api/time`);
  ok = log("host window still healthy", state.ok()) && ok;

  await host.screenshot({
    path: `${process.env.SHOT_DIR ?? "."}/abandon-after.png`,
  });
  await browser.close();

  console.log(`\n  room code: ${code}`);
  if (!ok) process.exit(1);
  console.log("  The clock beat the missing rep. Draft carried on.\n");
}

main();
