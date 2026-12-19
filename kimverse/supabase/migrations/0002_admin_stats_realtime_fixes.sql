-- =====================================================================
-- 0002: grants fix, admin dashboard stats, admin notification on receipt,
--       realtime for notifications.
-- =====================================================================

-- RLS policies call is_admin()/my_role() for anonymous shoppers too.
grant execute on function public.is_admin(), public.my_role() to anon;

-- Dashboard statistics (single round trip, admin only)
create or replace function public.admin_dashboard_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only'; end if;
  return jsonb_build_object(
    'total_orders',          (select count(*) from orders),
    'pending_payments',      (select count(*) from payments where status = 'pending_verification'),
    'awaiting_quotes',       (select count(*) from orders where status = 'awaiting_quote'),
    'verified_revenue_kobo', (select coalesce(sum(amount_received_kobo), 0) from payments where status = 'approved'),
    'customers',             (select count(*) from profiles where role = 'customer')
  );
end $$;
revoke execute on function public.admin_dashboard_stats() from public, anon;
grant  execute on function public.admin_dashboard_stats() to authenticated;

-- Receipt submission now also notifies every admin.
create or replace function public.submit_receipt(
  p_order_id uuid, p_storage_path text, p_file_hash text,
  p_description text default null, p_transaction_ref text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  o orders;
  v_pay uuid;
  a record;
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
  values (v_pay, p_storage_path, p_file_hash);

  update orders set status = 'pending_verification', updated_at = now() where id = o.id;
  perform _notify(v_uid, 'Receipt received',
                  'Order ' || o.reference || ' is awaiting payment verification.', o.id);
  for a in select id from profiles where role = 'admin' loop
    perform _notify(a.id, 'Payment to verify', 'Receipt submitted for order ' || o.reference || '.', o.id);
  end loop;
  return v_pay;
end $$;

-- Live notification badge in the app
alter publication supabase_realtime add table public.notifications;
