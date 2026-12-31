-- Unique visitors to a 3D map event link (Blake, 2027-01-01). One row per event + visitor.
-- visitor is a keyed hash of the IP address; the address itself is never stored.
create table if not exists public.map_event_visits (
  event text not null,
  visitor text not null,
  visits int not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (event, visitor)
);
alter table public.map_event_visits enable row level security;
revoke all on public.map_event_visits from public, anon, authenticated;
grant select, insert, update, delete on public.map_event_visits to service_role;

create or replace function public.bump_map_event_visit(p_event text, p_visitor text) returns void
language sql set search_path = '' as $$
  insert into public.map_event_visits (event, visitor) values (p_event, p_visitor)
  on conflict (event, visitor) do update set visits = public.map_event_visits.visits + 1, last_seen = now();
$$;
revoke execute on function public.bump_map_event_visit(text, text) from public, anon, authenticated;
grant execute on function public.bump_map_event_visit(text, text) to service_role;
