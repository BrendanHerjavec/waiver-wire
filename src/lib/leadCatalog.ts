import type { SeedLead } from "./types";

/**
 * The demo board.
 *
 * This is a demo asset, not filler. Three moments are deliberately
 * engineered so they land during a recorded run:
 *
 *   1. NORTHWIND ANALYTICS and COBALT LEDGER are unmissable — narrow band,
 *      far right, everything known. They go in the first two picks.
 *   2. SILVERLINE FREIGHT is the flyer — a band spanning almost the whole
 *      rail with 4,200 seats behind it and nothing verified. Its midpoint
 *      sits mid-board on purpose so it survives round one and somebody has
 *      to decide whether to gamble a pick on it.
 *   3. The last five are genuinely weak and should go undrafted, giving the
 *      results screen a real "nobody wanted these" list.
 *
 * Fit is on a 0-100 scale. fit_low..fit_high is the range: where it sits is
 * the estimate, how wide it is, is how little we know.
 */

export const INDUSTRIES = [
  "Data Infrastructure",
  "Fintech",
  "Healthcare",
  "Manufacturing",
  "Retail",
  "Legal",
  "Media",
  "Logistics",
  "Construction",
  "Insurance",
  "Education",
  "Biotech",
  "Agritech",
  "Hospitality",
  "Consulting",
  "Travel",
  "Food & Beverage",
  "Automotive",
] as const;

export const LEAD_CATALOG: SeedLead[] = [
  // ── Moment 1: the two obvious first-round locks ────────────────────────
  {
    company: "Northwind Analytics",
    source: "Demo request",
    signal:
      "VP of Engineering booked a demo for 340 seats, named a Q3 budget line, and asked for a security review packet unprompted.",
    industry: "Data Infrastructure",
    geography: "Seattle, WA",
    seats: 340,
    fit_low: 87,
    fit_high: 93,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Cobalt Ledger",
    source: "Pricing page",
    signal:
      "Head of Revenue Ops hit the enterprise pricing page four times in nine days, then requested an order form.",
    industry: "Fintech",
    geography: "New York, NY",
    seats: 210,
    fit_low: 82,
    fit_high: 90,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },

  // ── Strong, but with a hole in the file ───────────────────────────────
  {
    company: "Fernbrook Health",
    source: "Demo request",
    signal:
      "Director of Clinical Ops wants a demo before their fiscal close. Would not talk numbers on the intro call.",
    industry: "Healthcare",
    geography: "Nashville, TN",
    seats: 120,
    fit_low: 70,
    fit_high: 84,
    budget_known: false,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Aviary Robotics",
    source: "Webinar registration",
    signal:
      "Attended the whole automation webinar and asked two questions about API rate limits. Headcount on their site looks stale.",
    industry: "Manufacturing",
    geography: "Austin, TX",
    seats: 95,
    fit_low: 66,
    fit_high: 82,
    budget_known: true,
    title_known: true,
    size_verified: false,
  },
  {
    company: "Trellis Commerce",
    source: "Contact form",
    signal:
      "Form says 'evaluating vendors for Q4 rollout'. Signed off as 'the ops team' — no name, no title.",
    industry: "Retail",
    geography: "Columbus, OH",
    seats: 260,
    fit_low: 62,
    fit_high: 80,
    budget_known: true,
    title_known: false,
    size_verified: true,
  },
  {
    company: "Halcyon Studios",
    source: "Demo request",
    signal:
      "Post-production lead wants to replace a homegrown tool before their next season ships. Budget owner is 'still being sorted'.",
    industry: "Media",
    geography: "Los Angeles, CA",
    seats: 70,
    fit_low: 64,
    fit_high: 78,
    budget_known: false,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Maple & Stone Legal",
    source: "Content download",
    signal:
      "Managing partner downloaded the compliance guide and forwarded it internally to six colleagues.",
    industry: "Legal",
    geography: "Boston, MA",
    seats: 45,
    fit_low: 60,
    fit_high: 74,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Quarry Data Group",
    source: "Pricing page",
    signal:
      "Repeat pricing visits from three separate devices on the same corporate network. No form fill yet.",
    industry: "Data Infrastructure",
    geography: "Denver, CO",
    seats: 180,
    fit_low: 58,
    fit_high: 76,
    budget_known: false,
    title_known: true,
    size_verified: false,
  },

  // ── Moment 2: the flyer, plus two lesser gambles ──────────────────────
  {
    company: "Silverline Freight",
    source: "Contact form",
    signal:
      "Someone from a silverlinefreight.com address filled in the contact form at 2:14am with the single word 'pricing?'. No name, no title, no budget. Public filings put them north of four thousand employees.",
    industry: "Logistics",
    geography: "Memphis, TN",
    seats: 4200,
    fit_low: 12,
    fit_high: 88,
    budget_known: false,
    title_known: false,
    size_verified: false,
  },
  {
    company: "Kestrel Insurance",
    source: "Content download",
    signal:
      "Nine hundred seats on paper. One anonymous whitepaper download from a shared inbox and total silence since.",
    industry: "Insurance",
    geography: "Hartford, CT",
    seats: 900,
    fit_low: 30,
    fit_high: 72,
    budget_known: false,
    title_known: false,
    size_verified: true,
  },
  {
    company: "Astra Biotech",
    source: "Contact form",
    signal:
      "Freshly funded, hiring hard, and the form was submitted from a personal email address. Could be an intern. Could be the CTO.",
    industry: "Biotech",
    geography: "Cambridge, MA",
    seats: 240,
    fit_low: 28,
    fit_high: 74,
    budget_known: false,
    title_known: false,
    size_verified: false,
  },

  // ── The middle of the board ───────────────────────────────────────────
  {
    company: "Ridgeline Outdoor",
    source: "Demo request",
    signal:
      "Ops manager booked a demo, showed up on time, and was candid that they are also looking at two competitors.",
    industry: "Retail",
    geography: "Boulder, CO",
    seats: 85,
    fit_low: 52,
    fit_high: 66,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Bright Harbor Schools",
    source: "Pricing page",
    signal:
      "District technology coordinator comparing per-seat tiers. Procurement cycle will not open until the new fiscal year.",
    industry: "Education",
    geography: "Portland, OR",
    seats: 300,
    fit_low: 44,
    fit_high: 64,
    budget_known: false,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Verdant Agritech",
    source: "Pricing page",
    signal:
      "Straightforward mid-market fit. Compared the two middle tiers, bounced, came back the next morning.",
    industry: "Agritech",
    geography: "Des Moines, IA",
    seats: 130,
    fit_low: 46,
    fit_high: 58,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Lumen Learning Co",
    source: "Demo request",
    signal:
      "Small but sharp. Curriculum lead has run the evaluation before at a previous employer and knows what they want.",
    industry: "Education",
    geography: "Madison, WI",
    seats: 60,
    fit_low: 50,
    fit_high: 62,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Onyx Payments",
    source: "Webinar registration",
    signal:
      "Registered under a generic 'payments team' alias. Attended eleven minutes of a forty minute session.",
    industry: "Fintech",
    geography: "Atlanta, GA",
    seats: 150,
    fit_low: 38,
    fit_high: 70,
    budget_known: false,
    title_known: false,
    size_verified: false,
  },
  {
    company: "Copperfield Hotels",
    source: "Webinar registration",
    signal:
      "Four hundred seats across twelve properties, but every decision routes through a parent group nobody has met.",
    industry: "Hospitality",
    geography: "Miami, FL",
    seats: 410,
    fit_low: 36,
    fit_high: 66,
    budget_known: false,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Pinewood Logistics",
    source: "Content download",
    signal:
      "Downloaded the ROI calculator, filled in half of it, and left the seat count field at its default.",
    industry: "Logistics",
    geography: "Kansas City, MO",
    seats: 620,
    fit_low: 34,
    fit_high: 60,
    budget_known: false,
    title_known: true,
    size_verified: false,
  },
  {
    company: "Dovetail Interiors",
    source: "Webinar registration",
    signal:
      "Design principal attended the whole session but the firm has never bought software above a per-user credit card tier.",
    industry: "Construction",
    geography: "Charlotte, NC",
    seats: 55,
    fit_low: 40,
    fit_high: 58,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Grayson Manufacturing",
    source: "Content download",
    signal:
      "Plant systems engineer pulled the integration spec. Their stack is twenty years old and the migration would be brutal.",
    industry: "Manufacturing",
    geography: "Toledo, OH",
    seats: 190,
    fit_low: 33,
    fit_high: 55,
    budget_known: false,
    title_known: true,
    size_verified: true,
  },

  // ── Moment 3: the ones nobody wants ───────────────────────────────────
  {
    company: "Tinbox Novelty Co",
    source: "Content download",
    signal:
      "Downloaded a one-page checklist, then unsubscribed from everything eleven minutes later.",
    industry: "Retail",
    geography: "Providence, RI",
    seats: 6,
    fit_low: 5,
    fit_high: 13,
    budget_known: false,
    title_known: false,
    size_verified: true,
  },
  {
    company: "Pellham Consulting",
    source: "Contact form",
    signal:
      "A two person consultancy asking whether we offer a free tier for solo practitioners.",
    industry: "Consulting",
    geography: "Sacramento, CA",
    seats: 2,
    fit_low: 4,
    fit_high: 12,
    budget_known: true,
    title_known: true,
    size_verified: true,
  },
  {
    company: "Vantage Point Vacations",
    source: "Webinar registration",
    signal:
      "Registered for the webinar three times with three different typos of the same email. Attended none of them.",
    industry: "Travel",
    geography: "Orlando, FL",
    seats: 11,
    fit_low: 8,
    fit_high: 18,
    budget_known: false,
    title_known: false,
    size_verified: false,
  },
  {
    company: "Old Mill Bakery Group",
    source: "Pricing page",
    signal:
      "Landed on pricing from an unrelated recipe blog, stayed nine seconds, left.",
    industry: "Food & Beverage",
    geography: "Lancaster, PA",
    seats: 9,
    fit_low: 6,
    fit_high: 16,
    budget_known: false,
    title_known: false,
    size_verified: true,
  },
  {
    company: "Riverbend Auto Detailing",
    source: "Content download",
    signal:
      "Four employees, one location, and the form's company field just says 'n/a'.",
    industry: "Automotive",
    geography: "Tulsa, OK",
    seats: 4,
    fit_low: 3,
    fit_high: 14,
    budget_known: false,
    title_known: false,
    size_verified: false,
  },
];

/** Sanity check used by the seed script — keeps the three moments honest. */
export function auditCatalog(leads: SeedLead[] = LEAD_CATALOG) {
  const mid = (l: SeedLead) => (l.fit_low + l.fit_high) / 2;
  const width = (l: SeedLead) => l.fit_high - l.fit_low;

  const locks = leads.filter(
    (l) =>
      mid(l) >= 80 &&
      width(l) <= 10 &&
      l.budget_known &&
      l.title_known &&
      l.size_verified
  );
  const flyers = leads.filter((l) => width(l) >= 40 && l.seats >= 200);
  const weak = leads.filter((l) => mid(l) <= 20);

  return { total: leads.length, locks, flyers, weak };
}
