create extension if not exists pgcrypto;
create extension if not exists btree_gist;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public.customers (
  id text primary key,
  name text not null,
  industry text not null check (industry in ('restaurant', 'tennis', 'padel', 'camping', 'marina')),
  status text not null default 'active' check (status in ('active', 'paused', 'draft', 'archived')),
  website_url text,
  contact_name text,
  contact_email text,
  contact_phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.floorplans (
  id uuid primary key default gen_random_uuid(),
  customer_id text not null references public.customers(id) on delete cascade,
  name text not null,
  image_url text not null,
  image_width integer,
  image_height integer,
  style_name text,
  version integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.widget_settings (
  id uuid primary key default gen_random_uuid(),
  customer_id text not null references public.customers(id) on delete cascade,
  widget_slug text unique not null,
  widget_type text not null check (widget_type in ('restaurant_tables', 'tennis_courts', 'camping_pitches', 'marina_berths')),
  floorplan_id uuid references public.floorplans(id) on delete set null,
  brand_name text,
  primary_color text not null default '#0f5132',
  secondary_color text not null default '#17324d',
  background_color text not null default '#ffffff',
  text_color text not null default '#102033',
  accent_color text not null default '#d7b56d',
  border_radius text not null default '8px',
  font_heading text not null default 'Inter',
  font_body text not null default 'Inter',
  button_style text not null default 'solid',
  marker_style text not null default 'numbered_circle',
  show_logo boolean not null default true,
  logo_url text,
  custom_css text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bookable_items (
  id text primary key,
  customer_id text not null references public.customers(id) on delete cascade,
  floorplan_id uuid not null references public.floorplans(id) on delete cascade,
  item_type text not null check (item_type in ('table', 'court', 'pitch', 'berth')),
  item_number integer,
  label text,
  capacity integer,
  zone_id text,
  x numeric not null,
  y numeric not null,
  width numeric,
  height numeric,
  rotation numeric not null default 0,
  shape text not null default 'circle' check (shape in ('circle', 'rect', 'square')),
  status text not null default 'active' check (status in ('active', 'inactive', 'maintenance')),
  description text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
  add column if not exists customer_id text,
  add column if not exists widget_slug text,
  add column if not exists bookable_item_id text,
  add column if not exists item_number integer;

update public.reservations
set
  customer_id = coalesce(customer_id, restaurant_id),
  bookable_item_id = coalesce(bookable_item_id, table_id),
  item_number = coalesce(item_number, table_number),
  widget_slug = coalesce(widget_slug, case when restaurant_id = 'wirtshaus-lindenhof' then 'lindenhof' else widget_slug end)
where customer_id is null
  or bookable_item_id is null
  or item_number is null
  or (widget_slug is null and restaurant_id = 'wirtshaus-lindenhof');

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'reservations_customer_id_fkey'
      and conrelid = 'public.reservations'::regclass
  ) then
    alter table public.reservations
      add constraint reservations_customer_id_fkey
      foreign key (customer_id) references public.customers(id)
      on delete set null
      not valid;
  end if;
end;
$$;

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at
before update on public.customers
for each row execute function public.set_updated_at();

drop trigger if exists floorplans_set_updated_at on public.floorplans;
create trigger floorplans_set_updated_at
before update on public.floorplans
for each row execute function public.set_updated_at();

drop trigger if exists widget_settings_set_updated_at on public.widget_settings;
create trigger widget_settings_set_updated_at
before update on public.widget_settings
for each row execute function public.set_updated_at();

drop trigger if exists bookable_items_set_updated_at on public.bookable_items;
create trigger bookable_items_set_updated_at
before update on public.bookable_items
for each row execute function public.set_updated_at();

drop trigger if exists reservations_set_updated_at on public.reservations;
create trigger reservations_set_updated_at
before update on public.reservations
for each row execute function public.set_updated_at();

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

create index if not exists customers_status_idx
  on public.customers (status, industry);

create index if not exists floorplans_customer_idx
  on public.floorplans (customer_id, is_active);

create index if not exists widget_settings_customer_idx
  on public.widget_settings (customer_id, is_active);

create index if not exists widget_settings_slug_idx
  on public.widget_settings (widget_slug)
  where is_active = true;

create index if not exists bookable_items_floorplan_idx
  on public.bookable_items (customer_id, floorplan_id, status);

create index if not exists reservations_customer_date_idx
  on public.reservations (customer_id, reservation_date, bookable_item_id, status);

create index if not exists reservations_lookup_idx
  on public.reservations (restaurant_id, reservation_date, table_id, status);

create or replace view public.public_widget_customers as
select
  id,
  name,
  industry,
  status,
  website_url
from public.customers
where status = 'active';

drop view if exists public.reservation_availability;

create view public.reservation_availability as
select
  id,
  coalesce(customer_id, restaurant_id) as customer_id,
  restaurant_id,
  widget_slug,
  coalesce(bookable_item_id, table_id) as bookable_item_id,
  table_id,
  coalesce(item_number, table_number) as item_number,
  table_number,
  reservation_date,
  start_time,
  end_time,
  party_size,
  status,
  created_at
from public.reservations
where status = 'confirmed';

insert into public.customers (
  id,
  name,
  industry,
  status,
  website_url,
  contact_name,
  contact_email,
  contact_phone
) values (
  'wirtshaus-lindenhof',
  'Wirtshaus Lindenhof',
  'restaurant',
  'active',
  null,
  null,
  null,
  null
)
on conflict (id) do update
set
  name = excluded.name,
  industry = excluded.industry,
  status = excluded.status;

with created_floorplan as (
  insert into public.floorplans (
    customer_id,
    name,
    image_url,
    image_width,
    image_height,
    style_name,
    is_active
  )
  select
    'wirtshaus-lindenhof',
    'Lindenhof Demo Floorplan',
    '/floorplans/demo-1.png',
    1672,
    941,
    'visual-booking-default',
    true
  where not exists (
    select 1
    from public.floorplans
    where customer_id = 'wirtshaus-lindenhof'
      and name = 'Lindenhof Demo Floorplan'
  )
  returning id
),
seed_floorplan as (
  select id from created_floorplan
  union all
  select id
  from public.floorplans
  where customer_id = 'wirtshaus-lindenhof'
    and name = 'Lindenhof Demo Floorplan'
  order by id
  limit 1
)
insert into public.widget_settings (
  customer_id,
  widget_slug,
  widget_type,
  floorplan_id,
  brand_name,
  primary_color,
  secondary_color,
  background_color,
  text_color,
  accent_color,
  border_radius,
  font_heading,
  font_body,
  button_style,
  marker_style,
  show_logo,
  is_active
) values (
  'wirtshaus-lindenhof',
  'lindenhof',
  'restaurant_tables',
  (select id from seed_floorplan),
  'Wirtshaus Lindenhof',
  '#0f5132',
  '#17324d',
  '#ffffff',
  '#102033',
  '#d7b56d',
  '8px',
  'Inter',
  'Inter',
  'solid',
  'numbered_circle',
  true,
  true
)
on conflict (widget_slug) do update
set
  customer_id = excluded.customer_id,
  widget_type = excluded.widget_type,
  floorplan_id = coalesce(public.widget_settings.floorplan_id, excluded.floorplan_id),
  brand_name = excluded.brand_name,
  is_active = true;

with seed_floorplan as (
  select id
  from public.floorplans
  where customer_id = 'wirtshaus-lindenhof'
    and name = 'Lindenhof Demo Floorplan'
  order by created_at
  limit 1
)
insert into public.bookable_items (
  id,
  customer_id,
  floorplan_id,
  item_type,
  item_number,
  label,
  capacity,
  zone_id,
  x,
  y,
  shape,
  status,
  description
)
values
  ('table-1', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 1, 'Tisch 1', 6, 'main-room', 29.2, 14.77, 'circle', 'active', 'Grosser Tisch im oberen Gastraum.'),
  ('table-2', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 2, 'Tisch 2', 6, 'main-room', 47.67, 14.77, 'circle', 'active', 'Grosser Tisch mittig im oberen Gastraum.'),
  ('table-3', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 3, 'Tisch 3', 6, 'main-room', 63.88, 14.77, 'circle', 'active', 'Grosser Tisch im rechten oberen Gastraum.'),
  ('table-4', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 4, 'Tisch 4', 6, 'main-room', 91.45, 16.58, 'circle', 'active', 'Runder Tisch im hellen rechten Bereich.'),
  ('table-5', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 5, 'Tisch 5', 6, 'main-room', 31.64, 40.6, 'circle', 'active', 'Tisch im linken mittleren Gastraum.'),
  ('table-6', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 6, 'Tisch 6', 6, 'main-room', 46.35, 40.6, 'circle', 'active', 'Tisch im Zentrum des Gastraums.'),
  ('table-7', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 7, 'Tisch 7', 6, 'main-room', 60.17, 40.6, 'circle', 'active', 'Tisch im rechten mittleren Gastraum.'),
  ('table-8', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 8, 'Tisch 8', 8, 'quiet', 14.95, 68.65, 'circle', 'active', 'Grosser runder Tisch im linken ruhigen Bereich.'),
  ('table-9', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 9, 'Tisch 9', 4, 'main-room', 64.77, 69.82, 'circle', 'active', 'Kompakter Tisch im unteren Gastraum.'),
  ('table-10', 'wirtshaus-lindenhof', (select id from seed_floorplan), 'table', 10, 'Tisch 10', 6, 'quiet', 90.31, 68.33, 'circle', 'active', 'Runder Tisch im separaten rechten Bereich.')
on conflict (id) do update
set
  customer_id = excluded.customer_id,
  floorplan_id = excluded.floorplan_id,
  item_type = excluded.item_type,
  item_number = excluded.item_number,
  label = excluded.label,
  capacity = excluded.capacity,
  zone_id = excluded.zone_id,
  x = excluded.x,
  y = excluded.y,
  shape = excluded.shape,
  status = excluded.status,
  description = excluded.description;

update public.reservations
set
  customer_id = coalesce(customer_id, restaurant_id),
  bookable_item_id = coalesce(bookable_item_id, table_id),
  item_number = coalesce(item_number, table_number),
  widget_slug = coalesce(widget_slug, case when restaurant_id = 'wirtshaus-lindenhof' then 'lindenhof' else widget_slug end)
where restaurant_id = 'wirtshaus-lindenhof';

alter table public.customers enable row level security;
alter table public.widget_settings enable row level security;
alter table public.floorplans enable row level security;
alter table public.bookable_items enable row level security;
alter table public.reservations enable row level security;

revoke all on public.customers from anon;
revoke all on public.floorplans from anon;
revoke all on public.widget_settings from anon;
revoke all on public.bookable_items from anon;
revoke all on public.reservations from anon;
revoke all on public.public_widget_customers from anon;
revoke all on public.reservation_availability from anon;

grant select on public.public_widget_customers to anon;
grant select on public.widget_settings to anon;
grant select on public.floorplans to anon;
grant select on public.bookable_items to anon;
grant select on public.reservation_availability to anon;
grant insert on public.reservations to anon;

grant select, insert, update, delete on public.customers to authenticated;
grant select, insert, update, delete on public.widget_settings to authenticated;
grant select, insert, update, delete on public.floorplans to authenticated;
grant select, insert, update, delete on public.bookable_items to authenticated;
grant select, insert, update on public.reservations to authenticated;
grant select on public.public_widget_customers to authenticated;
grant select on public.reservation_availability to authenticated;

drop policy if exists "Public can create reservations" on public.reservations;
drop policy if exists "Staff can read assigned restaurant reservations" on public.reservations;
drop policy if exists "Staff can create assigned restaurant reservations" on public.reservations;
drop policy if exists "Staff can update assigned restaurant reservations" on public.reservations;

drop policy if exists "Public can read active widgets" on public.widget_settings;
create policy "Public can read active widgets"
on public.widget_settings
for select
to anon
using (
  is_active = true
  and exists (
    select 1
    from public.customers customer
    where customer.id = widget_settings.customer_id
      and customer.status = 'active'
  )
);

drop policy if exists "Public can read active floorplans" on public.floorplans;
create policy "Public can read active floorplans"
on public.floorplans
for select
to anon
using (
  is_active = true
  and exists (
    select 1
    from public.widget_settings widget
    where widget.floorplan_id = floorplans.id
      and widget.is_active = true
  )
);

drop policy if exists "Public can read active bookable items" on public.bookable_items;
create policy "Public can read active bookable items"
on public.bookable_items
for select
to anon
using (
  status = 'active'
  and exists (
    select 1
    from public.floorplans floorplan
    join public.widget_settings widget on widget.floorplan_id = floorplan.id
    where floorplan.id = bookable_items.floorplan_id
      and floorplan.is_active = true
      and widget.is_active = true
  )
);

drop policy if exists "Public can create active widget reservations" on public.reservations;
create policy "Public can create active widget reservations"
on public.reservations
for insert
to anon
with check (
  status = 'confirmed'
  and coalesce(customer_id, restaurant_id) = restaurant_id
  and coalesce(bookable_item_id, table_id) = table_id
  and exists (
    select 1
    from public.customers customer
    where customer.id = coalesce(reservations.customer_id, reservations.restaurant_id)
      and customer.status = 'active'
  )
  and exists (
    select 1
    from public.bookable_items item
    where item.id = coalesce(reservations.bookable_item_id, reservations.table_id)
      and item.customer_id = coalesce(reservations.customer_id, reservations.restaurant_id)
      and item.status = 'active'
  )
  and (
    widget_slug is null
    or exists (
      select 1
      from public.widget_settings widget
      where widget.widget_slug = reservations.widget_slug
        and widget.customer_id = coalesce(reservations.customer_id, reservations.restaurant_id)
        and widget.is_active = true
    )
  )
);

drop policy if exists "Authenticated can manage customers" on public.customers;
create policy "Authenticated can manage customers"
on public.customers
for all
to authenticated
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated can manage widgets" on public.widget_settings;
create policy "Authenticated can manage widgets"
on public.widget_settings
for all
to authenticated
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated can manage floorplans" on public.floorplans;
create policy "Authenticated can manage floorplans"
on public.floorplans
for all
to authenticated
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated can manage bookable items" on public.bookable_items;
create policy "Authenticated can manage bookable items"
on public.bookable_items
for all
to authenticated
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

drop policy if exists "Authenticated can manage reservations" on public.reservations;
create policy "Authenticated can manage reservations"
on public.reservations
for all
to authenticated
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');
