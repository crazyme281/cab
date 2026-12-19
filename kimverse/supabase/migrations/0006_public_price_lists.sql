-- Visitors can read the active price lists on the service pages (Delivery, Waybill, Temu)
-- before they sign in. RLS still limits them to active rows; only admins can change prices.
grant select on pricing_zones, waybill_fee_tiers, temu_fee_tiers to anon;
