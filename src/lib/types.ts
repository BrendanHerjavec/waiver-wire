export type SessionStatus = "lobby" | "live" | "complete";

export type BotPersonality = "safe" | "gambler" | "passer";

export type LeadSource =
  | "Demo request"
  | "Pricing page"
  | "Webinar registration"
  | "Content download"
  | "Contact form";

export interface Session {
  id: string;
  code: string;
  status: SessionStatus;
  rounds: number;
  seconds_per_pick: number;
  roster_size: number;
  current_pick: number;
  pick_deadline: string | null;
  host_rep_id: string | null;
  created_at: string;
}

export interface Rep {
  id: string;
  session_id: string;
  name: string;
  color: string;
  draft_position: number;
  is_bot: boolean;
  bot_personality: BotPersonality | null;
  connected: boolean;
  pref_industries: string[];
  pref_seats_min: number;
  pref_seats_max: number;
  created_at: string;
}

export interface Lead {
  id: string;
  session_id: string;
  company: string;
  source: LeadSource;
  signal: string;
  industry: string;
  geography: string;
  seats: number;
  /** 0-100. Position of the band = the fit estimate. */
  fit_low: number;
  /** 0-100. Width of the band = how little we know. */
  fit_high: number;
  budget_known: boolean;
  title_known: boolean;
  size_verified: boolean;
  claimed_by: string | null;
  claimed_at_pick: number | null;
  created_at: string;
}

export interface Pick {
  id: string;
  session_id: string;
  pick_number: number;
  rep_id: string;
  lead_id: string | null;
  was_auto: boolean;
  created_at: string;
}

export interface Commentary {
  id: string;
  session_id: string;
  pick_number: number;
  text: string;
  created_at: string;
}

/** Everything a client needs to render the draft room. */
export interface DraftState {
  session: Session;
  reps: Rep[];
  leads: Lead[];
  picks: Pick[];
  commentary: Commentary[];
}

/** The shape returned by the make_pick / expire_pick Postgres functions. */
export type PickResult =
  | {
      ok: true;
      pick_number: number;
      rep_id: string;
      lead_id: string | null;
      was_auto: boolean;
      complete: boolean;
      next_pick: number;
      next_position: number | null;
    }
  | {
      ok: false;
      reason:
        | "no_session"
        | "not_live"
        | "stale_pick"
        | "no_rep_on_clock"
        | "not_your_turn"
        | "no_lead"
        | "already_claimed"
        | "not_expired";
      current_pick?: number;
      claimed_by?: string;
      on_the_clock?: string;
    };

/** A lead ready to be inserted for a session (no id / session_id yet). */
export type SeedLead = Omit<
  Lead,
  "id" | "session_id" | "claimed_by" | "claimed_at_pick" | "created_at"
>;
