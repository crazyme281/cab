-- Newer Supabase projects do not auto-grant API roles access to new tables.
-- Grants are explicit and minimal; row level security still filters every row.

grant usage on schema public to anon, authenticated, service_role;

-- Public storefront (signed-out visitors)
grant select on categories, products, product_images, product_variants to anon;

-- Signed-in users (customers and admins; RLS decides who sees/changes what)
grant select on profiles, pricing_history, payments, payment_receipts, order_items, audit_logs to authenticated;
grant select, insert, update, delete on
  addresses, cart_items,
  categories, products, product_images, product_variants,
  pricing_zones, waybill_fee_tiers, temu_fee_tiers to authenticated;
grant select, update on
  bank_account, orders, delivery_bookings, waybill_requests, temu_requests, notifications to authenticated;
grant update (full_name, phone) on profiles to authenticated;

-- Server-side only (Edge Functions)
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
