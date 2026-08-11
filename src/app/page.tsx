import Link from "next/link";
import { HomeForms } from "@/components/HomeForms";
import { SetupNotice } from "@/components/SetupNotice";
import { FitLegend } from "@/components/FitLegend";

export default function Home() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  return (
    <main className="ww-backdrop min-h-screen px-6 py-12">
      <div className="mx-auto grid max-w-5xl items-start gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="pt-6">
          <p
            className="text-[11px] font-bold uppercase tracking-[0.24em]"
            style={{ color: "var(--live)" }}
          >
            Waiver Wire
          </p>
          <h1 className="mt-2 text-6xl font-black leading-[0.95] tracking-[-0.04em]">
            Draft your
            <br />
            leads.
          </h1>
          <p
            className="mt-4 max-w-md text-[15px] leading-relaxed"
            style={{ color: "var(--text-muted)" }}
          >
            Unclaimed inbound, one board, a clock, and snake order. Everyone
            watches every pick land. Three rounds, thirty seconds each, and the
            leads nobody wanted are the point as much as the ones they fought
            over.
          </p>

          <div className="mt-7 max-w-lg">
            <FitLegend />
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/demo"
              className="rounded-lg px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.1em] transition-transform hover:-translate-y-0.5"
              style={{ background: "var(--live)", color: "#fff" }}
            >
              Run a demo draft
            </Link>
            <span className="text-[12px]" style={{ color: "var(--text-faint)" }}>
              No setup — six reps, three rounds, in this browser.
            </span>
          </div>

          <p className="mt-6 text-[12px]" style={{ color: "var(--text-faint)" }}>
            Short a few people?{" "}
            <span style={{ color: "var(--text-muted)" }}>
              The host can fill empty seats with bot reps.
            </span>{" "}
            <Link
              href="/cards"
              className="underline underline-offset-2"
              style={{ color: "var(--accent)" }}
            >
              See the board
            </Link>
          </p>
        </div>

        <div className="space-y-4">
          {!configured && <SetupNotice />}
          <HomeForms configured={configured} />
        </div>
      </div>
    </main>
  );
}
