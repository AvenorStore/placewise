create table if not exists public.restaurant_staff (
  user_id uuid not null references auth.users(id) on delete cascade,
  restaurant_id text not null,
  role text not null default 'staff' check (role in ('owner', 'manager', 'staff')),
  created_at timestamptz not null default now(),
  primary key (user_id, restaurant_id)
);

create index if not exists restaurant_staff_restaurant_idx
  on public.restaurant_staff (restaurant_id);

alter table public.restaurant_staff enable row level security;
alter table public.reservations enable row level security;

revoke all on public.restaurant_staff from anon;
revoke all on public.restaurant_staff from public;
revoke select, update, delete on public.reservations from anon;

grant select on public.restaurant_staff to authenticated;
grant insert on public.reservations to anon;
grant select, insert, update on public.reservations to authenticated;
grant select on public.reservation_availability to anon;
grant select on public.reservation_availability to authenticated;

drop policy if exists "Staff can read own memberships" on public.restaurant_staff;

create policy "Staff can read own memberships"
on public.restaurant_staff
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "Public can create reservations" on public.reservations;

create policy "Public can create reservations"
on public.reservations
for insert
to anon
with check (status = 'confirmed');

drop policy if exists "Staff can read assigned restaurant reservations" on public.reservations;
drop policy if exists "Staff can create assigned restaurant reservations" on public.reservations;
drop policy if exists "Staff can update assigned restaurant reservations" on public.reservations;

create policy "Staff can read assigned restaurant reservations"
on public.reservations
for select
to authenticated
using (
  exists (
    select 1
    from public.restaurant_staff staff
    where staff.user_id = auth.uid()
      and staff.restaurant_id = reservations.restaurant_id
  )
);

create policy "Staff can create assigned restaurant reservations"
on public.reservations
for insert
to authenticated
with check (
  status = 'confirmed'
  and exists (
    select 1
    from public.restaurant_staff staff
    where staff.user_id = auth.uid()
      and staff.restaurant_id = reservations.restaurant_id
  )
);

create policy "Staff can update assigned restaurant reservations"
on public.reservations
for update
to authenticated
using (
  exists (
    select 1
    from public.restaurant_staff staff
    where staff.user_id = auth.uid()
      and staff.restaurant_id = reservations.restaurant_id
  )
)
with check (
  exists (
    select 1
    from public.restaurant_staff staff
    where staff.user_id = auth.uid()
      and staff.restaurant_id = reservations.restaurant_id
  )
);
