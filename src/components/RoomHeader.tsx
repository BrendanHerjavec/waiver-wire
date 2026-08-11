"use client";

import Link from "next/link";
import { MuteToggle } from "./MuteToggle";
import type { SessionStatus } from "@/lib/types";

const STATUS_LABEL: Record<SessionStatus, string> = {
  lobby: "Lobby",
  live: "On the air",
  complete: "Final",
};

export function RoomHeader({
  code,
  status,
  right,
}: {
  code: string;
  status: SessionStatus;
  right?: React.ReactNode;
}) {
  const live = status === "live";

  return (
    <header
      className="sticky top-0 z-30 flex items-center gap-4 px-6 py-3"
      style={{
        background: "var(--surface)",
        borderBottom: "1px solid var(--border)",
      }}
    >
      <Link
        href="/"
        className="text-[11px] font-bold uppercase tracking-[0.22em]"
        style={{ color: "var(--live)" }}
      >
        Waiver Wire
      </Link>

      <span
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em]"
        style={{
          background: live ? "var(--live)" : "var(--surface-sunk)",
          color: live ? "#fff" : "var(--text-muted)",
        }}
      >
        {live && (
          <span className="ww-pulse h-1.5 w-1.5 rounded-full bg-white" />
        )}
        {STATUS_LABEL[status]}
      </span>

      <div className="ml-auto flex items-center gap-3">
        {right}
        <span
          className="tnum rounded-lg px-3 py-1.5 text-[15px] font-black tracking-[0.28em]"
          style={{
            background: "var(--surface-sunk)",
            border: "1px solid var(--border)",
          }}
          title="Room code"
        >
          {code}
        </span>
        <MuteToggle />
      </div>
    </header>
  );
}
