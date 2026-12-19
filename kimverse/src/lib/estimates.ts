import type { TemuTier, WaybillTier } from './types';

/** Display-only estimates. The database functions are authoritative. */
export function temuFeeFor(tiers: TemuTier[], count: number): { fee: number | null; custom: boolean } {
  const t = tiers.filter((x) => x.active && count >= x.min_items && (x.max_items == null || count <= x.max_items))
    .sort((a, b) => b.min_items - a.min_items)[0];
  if (!t) return { fee: null, custom: true };
  return { fee: t.fee_kobo, custom: t.fee_kobo == null };
}

export function waybillTierFor(tiers: WaybillTier[], kg: number): WaybillTier | undefined {
  return tiers.filter((x) => x.active && kg > x.min_kg && (x.max_kg == null || kg <= x.max_kg))
    .sort((a, b) => b.min_kg - a.min_kg)[0];
}
