import type { PricingZone, TemuTier, WaybillTier } from './types';
import { formatKobo } from './format';

/** A row as shown in a public price table. */
export interface PriceRow { label: string; sub?: string; price: string }

/**
 * Prices from the KIMVERSE flyers. They are shown only if the live price list cannot be loaded
 * (for example before migration 0006 is applied). Once the database answers, the admin's prices win.
 */
export const FLYER_ZONES: PriceRow[] = [
  { label: 'Within UNICAL Campus', price: '₦500 – ₦1,000' },
  { label: 'UNICAL to nearby areas', sub: 'Marian, Estate, Watt', price: '₦1,000 – ₦1,500' },
  { label: 'Other parts of Calabar', sub: 'Edibba, Big Qua, Ikon Rd, Murtala', price: '₦1,500 – ₦2,500' },
  { label: 'Farther locations', sub: 'Airport, Creek Town, Henshaw Town, Akampa and beyond', price: '₦3,000+' },
];
export const FLYER_WAYBILL: PriceRow[] = [
  { label: 'Small', sub: '0 – 5 kg', price: '₦300 – ₦500' },
  { label: 'Medium', sub: '6 – 10 kg', price: '₦300 – ₦500' },
  { label: 'Large', sub: '11 – 20 kg', price: '₦400 – ₦500' },
  { label: 'Extra large', sub: '21 kg and above', price: '₦500' },
];
export const FLYER_TEMU: PriceRow[] = [
  { label: '1 – 3 items', price: '₦2,000' }, { label: '4 – 6 items', price: '₦2,500' },
  { label: '7 – 10 items', price: '₦3,000' }, { label: '11 – 15 items', price: '₦3,500' },
  { label: '16 – 20 items', price: '₦4,000' }, { label: '21 – 30 items', price: '₦5,000' },
  { label: '31 – 40 items', price: '₦6,000' }, { label: '41 – 50 items', price: '₦7,000' },
  { label: 'Above 50 items', price: 'Custom quotation' },
];

const range = (min: number, max: number | null) =>
  max == null ? `${formatKobo(min)}+` : min === max ? formatKobo(min) : `${formatKobo(min)} – ${formatKobo(max)}`;

export const zoneRows = (z: PricingZone[]): PriceRow[] =>
  z.map((x) => ({ label: x.name, sub: x.examples ?? undefined, price: range(x.min_fee_kobo, x.requires_quote ? null : x.max_fee_kobo) }));

export const waybillRows = (t: WaybillTier[]): PriceRow[] =>
  t.map((x) => ({ label: x.label, price: range(x.min_fee_kobo, x.max_fee_kobo) }));

export const temuRows = (t: TemuTier[]): PriceRow[] =>
  t.map((x) => ({
    label: x.max_items == null ? `Above ${x.min_items - 1} items` : `${x.min_items} – ${x.max_items} items`,
    price: x.fee_kobo == null ? 'Custom quotation' : formatKobo(x.fee_kobo),
  }));

export const DELIVERY_STEPS = [
  'Contact KIMVERSE with your delivery request.',
  'Confirm pickup, destination, package type and price.',
  'Pay the agreed amount before dispatch.',
  'We collect and deliver. Your package is handled safely and you are kept updated.',
];
export const DELIVERY_HANDLES = ['Personal items', 'Business orders', 'Documents', 'Gifts', 'Purchased items'];
export const DELIVERY_POLICY = [
  'Local deliveries: full payment before dispatch.',
  'Business clients may qualify for separate arrangements, subject to prior agreement.',
];
export const PROMISE = ['Reliable coordination', 'Transparent pricing', 'Safe handling', 'On-time delivery', 'Convenient service without hidden charges'];

export const WAYBILL_NOTES = [
  'Transport charges (the actual waybill fee) are paid directly to the transport company.',
  'The KIMVERSE coordination fee is separate and must be paid before dispatch.',
  'Waybill prices vary by destination, package size, weight and transport company. We confirm the exact amount before you pay.',
];
export const WAYBILL_POLICY = 'Waybill services: pay transport charges to the carrier and the KIMVERSE coordination fee before dispatch.';

export const TEMU_STEPS = [
  'Send us your Temu product links or screenshots.',
  'We help source your requested products, calculate the total cost and organise your purchase.',
  'You pay for the items and the sourcing fee before the order is placed.',
  'We handle the rest: shipping, customs and local delivery (charged separately where applicable).',
];
export const TEMU_NOTES = [
  'Every individual item counts separately, including identical products.',
  'The sourcing fee is separate from the cost of the products.',
  'Shipping, customs and local delivery charges are billed separately where applicable.',
  'Final costs must be approved before an order is placed.',
];
