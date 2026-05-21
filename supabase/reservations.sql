create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id text not null,
  table_id text not null,
  table_number integer,
  reservation_date date not null,
  start_time time not null,
  end_time time not null,
  reservation_window tsrange generated always as (
    tsrange(
      reservation_date + start_time,
      reservation_date + end_time,
      '[)'
    )
  ) stored,
  party_size integer not null check (party_size > 0),
  guest_name text not null,
  phone text not null,
  email text,
  notes text,
  status text not null default 'confirmed' check (status in ('confirmed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.reservations
  drop constraint if exists reservations_no_confirmed_overlap;

alter table public.reservations
  add constraint reservations_no_confirmed_overlap
  exclude using gist (
    restaurant_id with =,
    table_id with =,
    reservation_window with &&
  )
  where (status = 'confirmed');

create index if not exists reservations_lookup_idx
  on public.reservations (restaurant_id, reservation_date, table_id, status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists reservations_set_updated_at on public.reservations;

create trigger reservations_set_updated_at
before update on public.reservations
for each row
execute function public.set_updated_at();

create or replace view public.reservation_availability as
select
  id,
  restaurant_id,
  table_id,
  table_number,
  reservation_date,
  start_time,
  end_time,
  party_size,
  status,
  created_at
from public.reservations
where status = 'confirmed';

alter table public.reservations enable row level security;

drop policy if exists "Public can create reservations" on public.reservations;

create policy "Public can create reservations"
on public.reservations
for insert
to anon
with check (status = 'confirmed');

grant insert on public.reservations to anon;
grant select on public.reservation_availability to anon;
