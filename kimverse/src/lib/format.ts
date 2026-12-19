import type { OrderStatus, OrderType } from './types';

const ngn = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Format integer kobo as naira. */
export const formatKobo = (k?: number | null): string => (k == null ? '—' : ngn.format(k / 100));
/** Convert a naira amount typed by a human into integer kobo. */
export const toKobo = (naira: string | number): number => Math.round(Number(naira) * 100);
export const toNaira = (kobo: number | null | undefined): number => (kobo ?? 0) / 100;

export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

export const STATUS: Record<OrderStatus, { label: string; color: string }> = {
  awaiting_quote:       { label: 'Awaiting Quotation',   color: 'warning' },
  awaiting_payment:     { label: 'Awaiting Payment',     color: 'warning' },
  pending_verification: { label: 'Pending Verification', color: 'tertiary' },
  payment_rejected:     { label: 'Payment Rejected',     color: 'danger' },
  processing:           { label: 'Processing',           color: 'primary' },
  ready_for_dispatch:   { label: 'Ready for Dispatch',   color: 'primary' },
  shipped:              { label: 'Shipped',              color: 'primary' },
  delivered:            { label: 'Delivered',            color: 'success' },
  cancelled:            { label: 'Cancelled',            color: 'medium' },
};

export const TYPE_LABEL: Record<OrderType, string> = {
  shop: 'Accessories order', delivery: 'Local delivery', waybill: 'Nationwide waybill', temu: 'Temu shopping',
};

/** Supabase/PostgREST errors are plain objects, not Error instances. */
export function errMsg(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Something went wrong. Please try again.';
}

/** Mirrors the server rule: variant price > promo price > base price. Display only; the server is authoritative. */
export const unitPrice = (p: { price_kobo: number; promo_price_kobo: number | null }, v?: { price_kobo: number | null } | null): number =>
  v?.price_kobo ?? p.promo_price_kobo ?? p.price_kobo;
