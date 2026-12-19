import { supabase } from '../lib/supabase';
import type { PricingZone, TemuTier, WaybillTier } from '../lib/types';

export async function listZones(includeInactive = false): Promise<PricingZone[]> {
  let q = supabase.from('pricing_zones').select('*').order('sort_order');
  if (!includeInactive) q = q.eq('active', true);
  const { data, error } = await q;
  if (error) throw error;
  return data as PricingZone[];
}
export async function listWaybillTiers(includeInactive = false): Promise<WaybillTier[]> {
  let q = supabase.from('waybill_fee_tiers').select('*').order('min_kg');
  if (!includeInactive) q = q.eq('active', true);
  const { data, error } = await q;
  if (error) throw error;
  return data as WaybillTier[];
}
export async function listTemuTiers(includeInactive = false): Promise<TemuTier[]> {
  let q = supabase.from('temu_fee_tiers').select('*').order('min_items');
  if (!includeInactive) q = q.eq('active', true);
  const { data, error } = await q;
  if (error) throw error;
  return data as TemuTier[];
}
