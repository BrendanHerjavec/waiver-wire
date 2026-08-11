-- =====================================================================
-- Waiver Wire — schema
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- Safe to re-run: it drops and recreates everything.
--
-- Everything is prefixed ww_ on purpose. This is designed to live in a
-- Supabase project shared with other small projects, so it must never
-- collide with — or drop — anything that is not its own.
-- =====================================================================

drop table if exists ww_commentary cascade;
drop table if exists ww_picks cascade;
drop table if exists ww_leads cascade;
drop table if exists ww_reps cascade;
drop table if exists ww_sessions cascade;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table ww_sessions (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  status            text not null default 'lobby'
                    check (status in ('lobby', 'live', 'complete')),
  rounds            int  not null default 3,
  seconds_per_pick  int  not null default 30,
  -- frozen at ww_start_draft() so snake maths can never shift mid-draft
  roster_size       int  not null default 0,
  current_pick      int  not null default 1,
  pick_deadline     timestamptz,
  host_rep_id       uuid,
  created_at        timestamptz not null default now()
);

create table ww_reps (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references ww_sessions(id) on delete cascade,
  name            text not null,
  color           text not null,
  draft_position  int  not null,
  is_bot          boolean not null default false,
  bot_personality text check (bot_personality in ('safe', 'gambler', 'passer')),
  connected       boolean not null default true,
  -- personalised board sort profile
  pref_industries text[] not null default '{}',
  pref_seats_min  int not null default 0,
  pref_seats_max  int not null default 100000,
  created_at      timestamptz not null default now(),
  unique (session_id, draft_position)
);

alter table ww_sessions
  add constraint ww_sessions_host_rep_fk
  foreign key (host_rep_id) references ww_reps(id) on delete set null;

create table ww_leads (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references ww_sessions(id) on delete cascade,
  company         text not null,
  source          text not null,
  signal          text not null,
  industry        text not null,
  geography       text not null,
  seats           int  not null,
  -- fit expressed as a range on a 0-100 scale: position = estimate, width = ignorance
  fit_low         int  not null check (fit_low between 0 and 100),
  fit_high        int  not null check (fit_high between 0 and 100),
  budget_known    boolean not null default false,
  title_known     boolean not null default false,
  size_verified   boolean not null default false,
  claimed_by      uuid references ww_reps(id) on delete set null,
  claimed_at_pick int,
  created_at      timestamptz not null default now(),
  check (fit_high >= fit_low)
);

create index ww_leads_session_idx on ww_leads(session_id);

create table ww_picks (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references ww_sessions(id) on delete cascade,
  pick_number int  not null,
  rep_id      uuid not null references ww_reps(id) on delete cascade,
  lead_id     uuid references ww_leads(id) on delete set null,  -- null = passed
  was_auto    boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (session_id, pick_number)
);

create table ww_commentary (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references ww_sessions(id) on delete cascade,
  pick_number int not null,
  text        text not null,
  created_at  timestamptz not null default now(),
  unique (session_id, pick_number)
);

-- ---------------------------------------------------------------------
-- Snake order: whose turn is pick N?
--   round 1 -> positions 1..N, round 2 -> N..1, round 3 -> 1..N, ...
-- ---------------------------------------------------------------------

create or replace function ww_snake_position(p_pick int, p_roster int)
returns int
language sql
immutable
as $$
  select case
    when p_roster <= 0 then null
    when ((p_pick - 1) / p_roster) % 2 = 0
      then ((p_pick - 1) % p_roster) + 1                 -- forward round
      else p_roster - ((p_pick - 1) % p_roster)          -- reverse round
  end;
$$;

-- ---------------------------------------------------------------------
-- ww_start_draft: freeze the roster, go live, arm the clock
-- ---------------------------------------------------------------------

create or replace function ww_start_draft(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s        ww_sessions;
  n_reps   int;
begin
  select * into s from ww_sessions where id = p_session_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_session');
  end if;
  if s.status <> 'lobby' then
    return jsonb_build_object('ok', false, 'reason', 'not_in_lobby');
  end if;

  select count(*) into n_reps from ww_reps where session_id = p_session_id;
  if n_reps < 2 then
    return jsonb_build_object('ok', false, 'reason', 'need_two_reps');
  end if;

  update ww_sessions
     set status        = 'live',
         roster_size   = n_reps,
         current_pick  = 1,
         pick_deadline = now() + make_interval(secs => s.seconds_per_pick)
   where id = p_session_id;

  return jsonb_build_object('ok', true, 'roster_size', n_reps,
                            'total_picks', n_reps * s.rounds);
end;
$$;

-- ---------------------------------------------------------------------
-- ww_make_pick: THE transaction. Single round trip, fully authoritative.
--
--   * session must be live
--   * it must genuinely be this rep's turn (snake order, frozen roster)
--   * the lead must still be unclaimed and belong to this session
--   * records the claim, records the pick, advances the pointer
--
-- Two clients clicking the same card: the FOR UPDATE on the session row
-- serialises them, so the second one finds current_pick already advanced
-- (or the lead already claimed) and gets a clean rejection.
-- ---------------------------------------------------------------------

create or replace function ww_make_pick(
  p_session_id uuid,
  p_rep_id     uuid,
  p_lead_id    uuid default null,      -- null = pass
  p_was_auto   boolean default false,
  p_expected_pick int default null     -- optional optimistic guard
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s            ww_sessions;
  v_position   int;
  v_rep        ww_reps;
  v_lead       ww_leads;
  v_pick_no    int;
  v_total      int;
  v_next       int;
  v_complete   boolean := false;
begin
  -- serialise every pick for this session on the session row
  select * into s from ww_sessions where id = p_session_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_session');
  end if;
  if s.status <> 'live' then
    return jsonb_build_object('ok', false, 'reason', 'not_live');
  end if;

  v_pick_no := s.current_pick;
  v_total   := s.roster_size * s.rounds;

  if p_expected_pick is not null and p_expected_pick <> v_pick_no then
    return jsonb_build_object('ok', false, 'reason', 'stale_pick',
                              'current_pick', v_pick_no);
  end if;

  -- whose turn is it, really?
  v_position := ww_snake_position(v_pick_no, s.roster_size);
  select * into v_rep
    from ww_reps
   where session_id = p_session_id and draft_position = v_position;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_rep_on_clock');
  end if;
  if v_rep.id <> p_rep_id then
    return jsonb_build_object('ok', false, 'reason', 'not_your_turn',
                              'on_the_clock', v_rep.id);
  end if;

  -- claim the lead, if this is not a pass
  if p_lead_id is not null then
    select * into v_lead
      from ww_leads
     where id = p_lead_id and session_id = p_session_id
       for update;
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'no_lead');
    end if;
    if v_lead.claimed_by is not null then
      return jsonb_build_object('ok', false, 'reason', 'already_claimed',
                                'claimed_by', v_lead.claimed_by);
    end if;

    update ww_leads
       set claimed_by = p_rep_id,
           claimed_at_pick = v_pick_no
     where id = p_lead_id;
  end if;

  insert into ww_picks (session_id, pick_number, rep_id, lead_id, was_auto)
  values (p_session_id, v_pick_no, p_rep_id, p_lead_id, p_was_auto);

  v_next := v_pick_no + 1;
  if v_next > v_total then
    v_complete := true;
    update ww_sessions
       set current_pick = v_next, status = 'complete', pick_deadline = null
     where id = p_session_id;
  else
    update ww_sessions
       set current_pick = v_next,
           pick_deadline = now() + make_interval(secs => s.seconds_per_pick)
     where id = p_session_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'pick_number', v_pick_no,
    'rep_id', p_rep_id,
    'lead_id', p_lead_id,
    'was_auto', p_was_auto,
    'complete', v_complete,
    'next_pick', v_next,
    'next_position', case when v_complete then null
                          else ww_snake_position(v_next, s.roster_size) end
  );
end;
$$;

-- ---------------------------------------------------------------------
-- ww_expire_pick: the clock ran out.
--
-- Any connected client may call this; it is idempotent and guarded by
-- both the pick number and the server-side deadline, so a rep who closed
-- their browser mid-turn cannot stall the draft. Auto-picks the highest
-- fit estimate remaining (ties broken by the narrower band).
-- ---------------------------------------------------------------------

create or replace function ww_expire_pick(
  p_session_id uuid,
  p_pick_number int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  s          ww_sessions;
  v_position int;
  v_rep      ww_reps;
  v_lead_id  uuid;
begin
  select * into s from ww_sessions where id = p_session_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_session');
  end if;
  if s.status <> 'live' then
    return jsonb_build_object('ok', false, 'reason', 'not_live');
  end if;
  if s.current_pick <> p_pick_number then
    return jsonb_build_object('ok', false, 'reason', 'stale_pick',
                              'current_pick', s.current_pick);
  end if;
  -- half a second of slack for clock skew between clients
  if s.pick_deadline is not null and now() < s.pick_deadline - interval '500 ms' then
    return jsonb_build_object('ok', false, 'reason', 'not_expired');
  end if;

  v_position := ww_snake_position(s.current_pick, s.roster_size);
  select * into v_rep
    from ww_reps
   where session_id = p_session_id and draft_position = v_position;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_rep_on_clock');
  end if;

  select id into v_lead_id
    from ww_leads
   where session_id = p_session_id and claimed_by is null
   order by (fit_low + fit_high) desc, (fit_high - fit_low) asc, company asc
   limit 1;

  -- v_lead_id may be null (board exhausted) -> records a pass
  return ww_make_pick(p_session_id, v_rep.id, v_lead_id, true, p_pick_number);
end;
$$;

-- ---------------------------------------------------------------------
-- ww_set_connected: durable copy of presence, so the roster survives a refresh
-- ---------------------------------------------------------------------

create or replace function ww_set_connected(p_rep_id uuid, p_connected boolean)
returns void
language sql
security definer
set search_path = public
as $$
  update ww_reps set connected = p_connected where id = p_rep_id;
$$;

-- ---------------------------------------------------------------------
-- RLS — no auth in this proof of concept.
-- Anon may READ everything and may only WRITE through the security-definer
-- functions above. All other writes go through server routes using the
-- service role key.
-- ---------------------------------------------------------------------

alter table ww_sessions   enable row level security;
alter table ww_reps       enable row level security;
alter table ww_leads      enable row level security;
alter table ww_picks      enable row level security;
alter table ww_commentary enable row level security;

create policy "read ww_sessions"   on ww_sessions   for select using (true);
create policy "read ww_reps"       on ww_reps       for select using (true);
create policy "read ww_leads"      on ww_leads      for select using (true);
create policy "read ww_picks"      on ww_picks      for select using (true);
create policy "read ww_commentary" on ww_commentary for select using (true);

grant execute on function ww_make_pick(uuid, uuid, uuid, boolean, int) to anon, authenticated;
grant execute on function ww_expire_pick(uuid, int)                    to anon, authenticated;
grant execute on function ww_start_draft(uuid)                         to anon, authenticated;
grant execute on function ww_set_connected(uuid, boolean)              to anon, authenticated;
grant execute on function ww_snake_position(int, int)                  to anon, authenticated;

-- ---------------------------------------------------------------------
-- Realtime. Broadcast carries pick events; these replicas are the
-- belt-and-braces so a client that missed a broadcast still converges.
-- ---------------------------------------------------------------------

alter publication supabase_realtime add table ww_sessions;
alter publication supabase_realtime add table ww_reps;
alter publication supabase_realtime add table ww_leads;
alter publication supabase_realtime add table ww_picks;
alter publication supabase_realtime add table ww_commentary;
