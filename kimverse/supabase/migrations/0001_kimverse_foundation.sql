-- =====================================================================
-- KIMVERSE foundation schema (Supabase / PostgreSQL)
-- Money is stored as integer kobo (bigint). Never floats.
-- All price/total logic runs in SECURITY DEFINER functions, never in the client.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type user_role      as enum ('customer', 'admin');
create type order_type     as enum ('shop', 'delivery', 'waybill', 'temu');
create type order_status   as enum (
  'awaiting_quote',        -- custom quotation needed (temu, waybill, far delivery)
  'awaiting_payment',
  'pending_verification',
  'payment_rejected',
  'processing',
  'ready_for_dispatch',
  'shipped',
  'delivered',
  'cancelled'
);
create type payment_status as enum ('pending_verification', 'approved', 'rejected');

-- ---------- Profiles ----------
create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  phone       text,
  role        user_role not null default 'customer',
  created_at  timestamptz not null default now()
);

create or replace function public.my_role() returns user_role
language sql stable security definer set search_path = public as
$$ select role from profiles where id = auth.uid() $$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'admin' from profiles where id = auth.uid()), false) $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'phone');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create table addresses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  label       text,
  line1       text not null,
  area        text,
  city        text default 'Calabar',
  state       text default 'Cross River',
  phone       text,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ---------- Catalogue ----------
create table categories (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  slug       text not null unique,
  sort_order int not null default 0,
  active     boolean not null default true
);

create table products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid references categories(id),
  name         text not null,
  description  text,
  price_kobo   bigint not null check (price_kobo >= 0),
  promo_price_kobo bigint check (promo_price_kobo >= 0),
  is_preorder  boolean not null default false,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references products(id) on delete cascade,
  url         text not null,
  sort_order  int not null default 0
);

-- variants = device model / colour / design. Stock lives here.
create table product_variants (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references products(id) on delete cascade,
  label          text not null,                 -- e.g. "iPhone 14 Pro / Burgundy Bow"
  price_kobo     bigint check (price_kobo >= 0),-- null = use product price
  stock          int not null default 0 check (stock >= 0),
  active         boolean not null default true
);

-- ---------- Cart ----------
create table cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  variant_id  uuid not null references product_variants(id) on delete cascade,
  quantity    int not null check (quantity > 0),
  unique (user_id, variant_id)
);

-- ---------- Pricing engine (admin-managed) ----------
create table pricing_zones (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  examples       text,
  min_fee_kobo   bigint not null check (min_fee_kobo >= 0),
  max_fee_kobo   bigint check (max_fee_kobo >= 0),   -- null = admin sets
  requires_quote boolean not null default false,
  active         boolean not null default true,
  effective_from date not null default current_date,
  sort_order     int not null default 0
);

create table waybill_fee_tiers (
  id           uuid primary key default gen_random_uuid(),
  label        text not null,
  min_kg       numeric not null,         -- tier applies when weight > min_kg and <= max_kg
  max_kg       numeric,                  -- null = no upper limit
  min_fee_kobo bigint not null,
  max_fee_kobo bigint not null,
  active       boolean not null default true
);

create table temu_fee_tiers (
  id         uuid primary key default gen_random_uuid(),
  min_items  int not null,
  max_items  int,                        -- null = open ended
  fee_kobo   bigint,                     -- null = custom quotation
  active     boolean not null default true
);

create table pricing_history (
  id          bigserial primary key,
  table_name  text not null,
  row_id      uuid,
  old_data    jsonb,
  new_data    jsonb,
  changed_by  uuid,
  changed_at  timestamptz not null default now()
);

create or replace function public.log_pricing_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into pricing_history (table_name, row_id, old_data, new_data, changed_by)
  values (tg_table_name,
          coalesce((to_jsonb(new)->>'id')::uuid, (to_jsonb(old)->>'id')::uuid),
          case when tg_op <> 'INSERT' then to_jsonb(old) end,
          case when tg_op <> 'DELETE' then to_jsonb(new) end,
          auth.uid());
  return coalesce(new, old);
end $$;

create trigger pricing_zones_history  after insert or update or delete on pricing_zones
  for each row execute function public.log_pricing_change();
create trigger waybill_tiers_history  after insert or update or delete on waybill_fee_tiers
  for each row execute function public.log_pricing_change();
create trigger temu_tiers_history     after insert or update or delete on temu_fee_tiers
  for each row execute function public.log_pricing_change();

-- ---------- Bank account (single official account) ----------
create table bank_account (
  id             boolean primary key default true check (id),   -- enforces one row
  bank_name      text,
  account_name   text,
  account_number text,
  updated_at     timestamptz not null default now()
);
insert into bank_account (id) values (true);

-- ---------- Orders ----------
create sequence order_ref_seq start 1000;

create table orders (
  id              uuid primary key default gen_random_uuid(),
  reference       text not null unique default ('KV-' || lpad(nextval('order_ref_seq')::text, 6, '0')),
  user_id         uuid not null references profiles(id),
  type            order_type not null,
  status          order_status not null,
  subtotal_kobo   bigint not null default 0,
  fee_kobo        bigint not null default 0,      -- delivery / coordination / sourcing fee
  total_kobo      bigint,                         -- null until quote confirmed
  quote_note      text,
  quoted_by       uuid references profiles(id),
  quoted_at       timestamptz,
  phone           text,
  address_id      uuid references addresses(id),
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index on orders (user_id, created_at desc);
create index on orders (status);

create table order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references orders(id) on delete cascade,
  variant_id       uuid not null references product_variants(id),
  product_name     text not null,        -- snapshots
  variant_label    text not null,
  unit_price_kobo  bigint not null,
  quantity         int not null check (quantity > 0)
);

-- Service detail tables (one row per order)
create table delivery_bookings (
  order_id        uuid primary key references orders(id) on delete cascade,
  zone_id         uuid references pricing_zones(id),
  zone_name       text,                  -- snapshot
  pickup_location text not null,
  destination     text not null,
  recipient_name  text not null,
  recipient_phone text not null,
  item_details    text,
  estimated_fee_kobo bigint
);

create table waybill_requests (
  order_id          uuid primary key references orders(id) on delete cascade,
  destination_state text not null,
  destination_city  text,
  recipient_name    text not null,
  recipient_phone   text not null,
  weight_kg         numeric not null check (weight_kg > 0),
  item_details      text,
  suggested_fee_kobo bigint,
  transport_company text,                -- filled by admin
  waybill_number    text
);

create table temu_requests (
  order_id           uuid primary key references orders(id) on delete cascade,
  items              jsonb not null,     -- [{link, screenshot_path, quantity, note}]
  item_count         int not null check (item_count > 0),
  sourcing_fee_kobo  bigint              -- null when above 50 (custom)
);

-- ---------- Payments ----------
create table payments (
  id                    uuid primary key default gen_random_uuid(),
  order_id              uuid not null references orders(id),
  status                payment_status not null default 'pending_verification',
  amount_expected_kobo  bigint not null,
  amount_received_kobo  bigint,
  payer_description     text,
  transaction_ref       text,
  rejection_reason      text,
  reviewed_by           uuid references profiles(id),
  reviewed_at           timestamptz,
  created_at            timestamptz not null default now()
);
-- Only one live (pending or approved) payment per order => no duplicate approvals
create unique index one_live_payment_per_order
  on payments (order_id) where status in ('pending_verification', 'approved');

create table payment_receipts (
  id            uuid primary key default gen_random_uuid(),
  payment_id    uuid not null references payments(id) on delete cascade,
  storage_path  text not null,
  file_hash     text not null unique,    -- sha256 from client => blocks re-used receipts
  uploaded_at   timestamptz not null default now()
);

-- ---------- Notifications / audit ----------
create table notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  title      text not null,
  body       text,
  order_id   uuid references orders(id) on delete set null,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);

create table audit_logs (
  id          bigserial primary key,
  actor_id    uuid,
  action      text not null,
  entity      text not null,
  entity_id   uuid,
  details     jsonb,
  created_at  timestamptz not null default now()
);

create or replace function public._notify(p_user uuid, p_title text, p_body text, p_order uuid)
returns void language sql security definer set search_path = public as
$$ insert into notifications (user_id, title, body, order_id) values (p_user, p_title, p_body, p_order) $$;

create or replace function public._audit(p_action text, p_entity text, p_id uuid, p_details jsonb)
returns void language sql security definer set search_path = public as
$$ insert into audit_logs (actor_id, action, entity, entity_id, details) values (auth.uid(), p_action, p_entity, p_id, p_details) $$;

-- =====================================================================
-- Fee calculators
-- =====================================================================
create or replace function public.calc_temu_fee(p_items int) returns bigint
language sql stable security definer set search_path = public as $$
  select fee_kobo from temu_fee_tiers
  where active and p_items >= min_items and (max_items is null or p_items <= max_items)
  order by min_items desc limit 1
$$;

create or replace function public.calc_waybill_fee(p_kg numeric) returns bigint
language sql stable security definer set search_path = public as $$
  select min_fee_kobo from waybill_fee_tiers
  where active and p_kg > min_kg and (max_kg is null or p_kg <= max_kg)
  order by min_kg desc limit 1
$$;

-- =====================================================================
-- Customer RPCs (all pricing is server-side)
-- =====================================================================
create or replace function public.create_shop_order(p_address_id uuid, p_phone text, p_notes text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_order uuid;
  v_subtotal bigint := 0;
  r record;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from cart_items where user_id = v_uid) then raise exception 'Cart is empty'; end if;

  insert into orders (user_id, type, status, phone, address_id, notes)
  values (v_uid, 'shop', 'awaiting_payment', p_phone, p_address_id, p_notes)
  returning id into v_order;

  for r in
    select ci.quantity, v.id as variant_id, v.label, v.stock, v.active as v_active,
           p.name, p.active as p_active, p.is_preorder,
           coalesce(v.price_kobo, p.promo_price_kobo, p.price_kobo) as unit_price
    from cart_items ci
    join product_variants v on v.id = ci.variant_id
    join products p on p.id = v.product_id
    where ci.user_id = v_uid
  loop
    if not r.v_active or not r.p_active then raise exception '% is no longer available', r.name; end if;
    if not r.is_preorder and r.stock < r.quantity then raise exception 'Not enough stock for %', r.name; end if;
    insert into order_items (order_id, variant_id, product_name, variant_label, unit_price_kobo, quantity)
    values (v_order, r.variant_id, r.name, r.label, r.unit_price, r.quantity);
    v_subtotal := v_subtotal + r.unit_price * r.quantity;
  end loop;

  update orders set subtotal_kobo = v_subtotal, total_kobo = v_subtotal where id = v_order;
  delete from cart_items where user_id = v_uid;
  return v_order;
end $$;

create or replace function public.create_delivery_booking(
  p_zone_id uuid, p_pickup text, p_destination text,
  p_recipient_name text, p_recipient_phone text, p_item_details text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  z pricing_zones;
  v_order uuid;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into z from pricing_zones where id = p_zone_id and active;
  if not found then raise exception 'Invalid delivery zone'; end if;

  insert into orders (user_id, type, status, fee_kobo, total_kobo)
  values (v_uid, 'delivery',
          case when z.requires_quote then 'awaiting_quote'::order_status else 'awaiting_payment' end,
          z.min_fee_kobo,
          case when z.requires_quote then null else z.min_fee_kobo end)
  returning id into v_order;

  insert into delivery_bookings (order_id, zone_id, zone_name, pickup_location, destination,
                                 recipient_name, recipient_phone, item_details, estimated_fee_kobo)
  values (v_order, z.id, z.name, p_pickup, p_destination, p_recipient_name, p_recipient_phone,
          p_item_details, z.min_fee_kobo);
  return v_order;
end $$;

create or replace function public.create_waybill_request(
  p_state text, p_city text, p_recipient_name text, p_recipient_phone text,
  p_weight_kg numeric, p_item_details text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_fee bigint := calc_waybill_fee(p_weight_kg);
  v_order uuid;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  -- Always needs admin confirmation: transport charge is paid to the transport company
  insert into orders (user_id, type, status, fee_kobo)
  values (v_uid, 'waybill', 'awaiting_quote', coalesce(v_fee, 0))
  returning id into v_order;

  insert into waybill_requests (order_id, destination_state, destination_city, recipient_name,
                                recipient_phone, weight_kg, item_details, suggested_fee_kobo)
  values (v_order, p_state, p_city, p_recipient_name, p_recipient_phone, p_weight_kg, p_item_details, v_fee);
  return v_order;
end $$;

create or replace function public.create_temu_request(p_items jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
  v_fee bigint;
  v_order uuid;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  -- every individual item counts separately, including identical products
  select coalesce(sum(greatest((e->>'quantity')::int, 1)), 0) into v_count from jsonb_array_elements(p_items) e;
  if v_count = 0 then raise exception 'No items supplied'; end if;
  v_fee := calc_temu_fee(v_count);

  insert into orders (user_id, type, status, fee_kobo)
  values (v_uid, 'temu', 'awaiting_quote', coalesce(v_fee, 0))
  returning id into v_order;

  insert into temu_requests (order_id, items, item_count, sourcing_fee_kobo)
  values (v_order, p_items, v_count, v_fee);
  return v_order;
end $$;

-- Customer submits receipt (file already uploaded to private 'receipts' bucket)
create or replace function public.submit_receipt(
  p_order_id uuid, p_storage_path text, p_file_hash text,
  p_description text default null, p_transaction_ref text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  o orders;
  v_pay uuid;
begin
  select * into o from orders where id = p_order_id and user_id = v_uid for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status not in ('awaiting_payment', 'payment_rejected') then
    raise exception 'This order is not awaiting payment';
  end if;
  if o.total_kobo is null then raise exception 'Quotation not confirmed yet'; end if;
  if p_storage_path not like v_uid::text || '/%' then raise exception 'Invalid receipt path'; end if;

  insert into payments (order_id, amount_expected_kobo, payer_description, transaction_ref)
  values (o.id, o.total_kobo, p_description, p_transaction_ref)
  returning id into v_pay;

  insert into payment_receipts (payment_id, storage_path, file_hash)
  values (v_pay, p_storage_path, p_file_hash);   -- unique hash => duplicate receipts rejected

  update orders set status = 'pending_verification', updated_at = now() where id = o.id;
  perform _notify(v_uid, 'Receipt received',
                  'Order ' || o.reference || ' is awaiting payment verification.', o.id);
  return v_pay;
end $$;

-- =====================================================================
-- Admin RPCs
-- =====================================================================
create or replace function public.admin_set_quote(p_order_id uuid, p_total_kobo bigint, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_total_kobo is null or p_total_kobo <= 0 then raise exception 'Invalid amount'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status not in ('awaiting_quote', 'awaiting_payment') then
    raise exception 'Quote can no longer be changed';
  end if;
  update orders set total_kobo = p_total_kobo, quote_note = p_note, quoted_by = auth.uid(),
         quoted_at = now(), status = 'awaiting_payment', updated_at = now()
  where id = o.id;
  perform _notify(o.user_id, 'Your quotation is ready',
                  'Order ' || o.reference || ' total confirmed. Please complete payment.', o.id);
  perform _audit('set_quote', 'order', o.id, jsonb_build_object('total_kobo', p_total_kobo));
end $$;

create or replace function public.approve_payment(p_payment_id uuid, p_received_kobo bigint, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  p payments; o orders; r record;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into p from payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if p.status <> 'pending_verification' then raise exception 'Payment already %', p.status; end if;
  if p_received_kobo < p.amount_expected_kobo then
    raise exception 'Received amount is less than the expected amount; reject instead';
  end if;
  select * into o from orders where id = p.order_id for update;

  -- re-check and reserve stock for shop orders
  if o.type = 'shop' then
    for r in select oi.variant_id, oi.quantity, v.stock, pr.is_preorder, oi.product_name
             from order_items oi
             join product_variants v on v.id = oi.variant_id
             join products pr on pr.id = v.product_id
             where oi.order_id = o.id
    loop
      if not r.is_preorder then
        if r.stock < r.quantity then raise exception 'Insufficient stock for %', r.product_name; end if;
        update product_variants set stock = stock - r.quantity where id = r.variant_id;
      end if;
    end loop;
  end if;

  update payments set status = 'approved', amount_received_kobo = p_received_kobo,
         reviewed_by = auth.uid(), reviewed_at = now() where id = p.id;
  update orders set status = 'processing', updated_at = now() where id = o.id;
  perform _notify(o.user_id, 'Payment approved',
                  'Order ' || o.reference || ' is confirmed and now processing.', o.id);
  perform _audit('approve_payment', 'payment', p.id,
                 jsonb_build_object('order', o.reference, 'received_kobo', p_received_kobo, 'note', p_note));
end $$;

create or replace function public.reject_payment(p_payment_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare p payments; o orders;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  if p_reason is null or length(trim(p_reason)) = 0 then raise exception 'A reason is required'; end if;
  select * into p from payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  if p.status <> 'pending_verification' then raise exception 'Payment already %', p.status; end if;
  select * into o from orders where id = p.order_id for update;

  update payments set status = 'rejected', rejection_reason = p_reason,
         reviewed_by = auth.uid(), reviewed_at = now() where id = p.id;
  update orders set status = 'payment_rejected', updated_at = now() where id = o.id;
  perform _notify(o.user_id, 'Payment could not be verified',
                  'Order ' || o.reference || ': ' || p_reason, o.id);
  perform _audit('reject_payment', 'payment', p.id, jsonb_build_object('reason', p_reason));
end $$;

create or replace function public.admin_update_order_status(p_order_id uuid, p_status order_status)
returns void language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  select * into o from orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if p_status in ('processing', 'ready_for_dispatch', 'shipped', 'delivered')
     and not exists (select 1 from payments where order_id = o.id and status = 'approved') then
    raise exception 'Payment must be approved first';
  end if;
  update orders set status = p_status, updated_at = now() where id = o.id;
  perform _notify(o.user_id, 'Order update',
                  'Order ' || o.reference || ' is now ' || replace(p_status::text, '_', ' ') || '.', o.id);
  perform _audit('update_status', 'order', o.id, jsonb_build_object('status', p_status));
end $$;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table profiles          enable row level security;
alter table addresses         enable row level security;
alter table categories        enable row level security;
alter table products          enable row level security;
alter table product_images    enable row level security;
alter table product_variants  enable row level security;
alter table cart_items        enable row level security;
alter table pricing_zones     enable row level security;
alter table waybill_fee_tiers enable row level security;
alter table temu_fee_tiers    enable row level security;
alter table pricing_history   enable row level security;
alter table bank_account      enable row level security;
alter table orders            enable row level security;
alter table order_items       enable row level security;
alter table delivery_bookings enable row level security;
alter table waybill_requests  enable row level security;
alter table temu_requests     enable row level security;
alter table payments          enable row level security;
alter table payment_receipts  enable row level security;
alter table notifications     enable row level security;
alter table audit_logs        enable row level security;

-- profiles: self read/update (role locked), admin read all
create policy "profile self read"   on profiles for select using (id = auth.uid() or is_admin());
create policy "profile self update" on profiles for update
  using (id = auth.uid()) with check (id = auth.uid() and role = my_role());

-- addresses
create policy "address own" on addresses for all
  using (user_id = auth.uid() or is_admin()) with check (user_id = auth.uid());

-- catalogue: public read, admin write
create policy "cat read"  on categories       for select using (active or is_admin());
create policy "cat admin" on categories       for all using (is_admin()) with check (is_admin());
create policy "prod read" on products         for select using (active or is_admin());
create policy "prod admin" on products        for all using (is_admin()) with check (is_admin());
create policy "img read"  on product_images   for select using (true);
create policy "img admin" on product_images   for all using (is_admin()) with check (is_admin());
create policy "var read"  on product_variants for select using (active or is_admin());
create policy "var admin" on product_variants for all using (is_admin()) with check (is_admin());

-- cart: own only
create policy "cart own" on cart_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- pricing: signed-in read (for estimates), admin write
create policy "zones read"  on pricing_zones     for select using (active or is_admin());
create policy "zones admin" on pricing_zones     for all using (is_admin()) with check (is_admin());
create policy "wb read"     on waybill_fee_tiers for select using (active or is_admin());
create policy "wb admin"    on waybill_fee_tiers for all using (is_admin()) with check (is_admin());
create policy "temu read"   on temu_fee_tiers    for select using (active or is_admin());
create policy "temu admin"  on temu_fee_tiers    for all using (is_admin()) with check (is_admin());
create policy "history admin" on pricing_history for select using (is_admin());

-- bank account: signed-in read, admin update
create policy "bank read"   on bank_account for select using (auth.uid() is not null);
create policy "bank admin"  on bank_account for update using (is_admin()) with check (is_admin());

-- orders & children: owner read, admin read/update. No direct customer inserts (RPC only).
create policy "orders read"  on orders for select using (user_id = auth.uid() or is_admin());
create policy "orders admin" on orders for update using (is_admin()) with check (is_admin());
create policy "items read"   on order_items for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy "deliv read"   on delivery_bookings for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy "deliv admin"  on delivery_bookings for update using (is_admin()) with check (is_admin());
create policy "way read"     on waybill_requests for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy "way admin"    on waybill_requests for update using (is_admin()) with check (is_admin());
create policy "temuq read"   on temu_requests for select
  using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or is_admin())));
create policy "temuq admin"  on temu_requests for update using (is_admin()) with check (is_admin());

-- payments & receipts: read only; all writes go through RPCs
create policy "pay read" on payments for select
  using (is_admin() or exists (select 1 from orders o where o.id = order_id and o.user_id = auth.uid()));
create policy "rcpt read" on payment_receipts for select
  using (is_admin() or exists (select 1 from payments p join orders o on o.id = p.order_id
                               where p.id = payment_id and o.user_id = auth.uid()));

-- notifications
create policy "notif own read"   on notifications for select using (user_id = auth.uid());
create policy "notif own update" on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- audit: admin read only
create policy "audit admin" on audit_logs for select using (is_admin());

-- Lock RPC execution: signed-in only; admin functions self-check is_admin()
revoke execute on all functions in schema public from public, anon;
grant  execute on function
  public.create_shop_order, public.create_delivery_booking, public.create_waybill_request,
  public.create_temu_request, public.submit_receipt, public.admin_set_quote,
  public.approve_payment, public.reject_payment, public.admin_update_order_status,
  public.calc_temu_fee, public.calc_waybill_fee, public.is_admin, public.my_role
  to authenticated;

-- =====================================================================
-- Storage
-- =====================================================================
insert into storage.buckets (id, name, public) values
  ('receipts', 'receipts', false),
  ('product-images', 'product-images', true),
  ('temu-uploads', 'temu-uploads', false)
on conflict (id) do nothing;

-- receipts / temu-uploads: file path must start with the user's own uuid folder
create policy "receipts upload own" on storage.objects for insert to authenticated
  with check (bucket_id in ('receipts', 'temu-uploads') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts read own or admin" on storage.objects for select to authenticated
  using (bucket_id in ('receipts', 'temu-uploads')
         and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
create policy "product images admin write" on storage.objects for all to authenticated
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- =====================================================================
-- Seed data from KIMVERSE flyers (admin can edit all of it)
-- =====================================================================
insert into pricing_zones (name, examples, min_fee_kobo, max_fee_kobo, requires_quote, sort_order) values
  ('Within UNICAL Campus',   null,                                   50000, 100000, false, 1),
  ('UNICAL to Nearby Areas', 'Marian, Estate, Watt',                100000, 150000, false, 2),
  ('Other Parts of Calabar', 'Ediba, Big Qua, Ikon Rd, Murtala',    150000, 250000, false, 3),
  ('Farther Locations',      'Airport, Creek Town, Henshaw Town, Akampa and beyond', 300000, null, true, 4);

insert into waybill_fee_tiers (label, min_kg, max_kg, min_fee_kobo, max_fee_kobo) values
  ('Small (0-5kg)',    0,  5,    30000, 50000),
  ('Medium (6-10kg)',  5, 10, 30000, 50000),
  ('Large (11-20kg)',  10, 20, 40000, 50000),
  ('Extra Large (21kg+)', 20, null, 50000, 50000);

insert into temu_fee_tiers (min_items, max_items, fee_kobo) values
  (1, 3, 200000), (4, 6, 250000), (7, 10, 300000), (11, 15, 350000),
  (16, 20, 400000), (21, 30, 500000), (31, 40, 600000), (41, 50, 700000),
  (51, null, null);

insert into categories (name, slug, sort_order) values
  ('Phone Cases', 'phone-cases', 1),
  ('iPad Cases',  'ipad-cases',  2),
  ('Other Accessories', 'accessories', 3);

-- After creating your own account, promote it to admin once:
--   update profiles set role = 'admin' where id = '<your-auth-user-uuid>';
