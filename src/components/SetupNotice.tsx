export function SetupNotice() {
  return (
    <div
      className="rounded-xl px-4 py-3.5 text-left"
      style={{
        background: "var(--surface)",
        border: "1px solid var(--warn)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      <p
        className="text-[11px] font-bold uppercase tracking-[0.14em]"
        style={{ color: "var(--warn)" }}
      >
        Supabase not connected
      </p>
      <p className="mt-1.5 text-[12.5px]" style={{ color: "var(--text-muted)" }}>
        Hosting and joining need a database. Copy{" "}
        <code
          className="rounded px-1 py-0.5 text-[11.5px]"
          style={{ background: "var(--surface-sunk)" }}
        >
          .env.local.example
        </code>{" "}
        to{" "}
        <code
          className="rounded px-1 py-0.5 text-[11.5px]"
          style={{ background: "var(--surface-sunk)" }}
        >
          .env.local
        </code>
        , fill in your project URL and keys, run{" "}
        <code
          className="rounded px-1 py-0.5 text-[11.5px]"
          style={{ background: "var(--surface-sunk)" }}
        >
          supabase/schema.sql
        </code>{" "}
        in the SQL editor, and restart the dev server.
      </p>
      <p className="mt-2 text-[12px]" style={{ color: "var(--text-faint)" }}>
        The card gallery at <strong>/cards</strong> works without any of this.
      </p>
    </div>
  );
}
