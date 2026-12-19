import { supabase } from '../lib/supabase';
import type { Address, Order, OrderDetail, TemuItem } from '../lib/types';

export const ORDER_DETAIL_SELECT =
  '*, order_items(*), delivery_bookings(*), waybill_requests(*), temu_requests(*), ' +
  'payments(*, payment_receipts(id,storage_path)), profile:profiles!orders_user_id_fkey(full_name,phone)';

const one = <T>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

export function normalizeOrder(raw: unknown): OrderDetail {
  const o = raw as OrderDetail & { delivery_bookings: unknown; waybill_requests: unknown; temu_requests: unknown };
  return {
    ...o,
    delivery_bookings: one(o.delivery_bookings as OrderDetail['delivery_bookings'] | OrderDetail['delivery_bookings'][]),
    waybill_requests: one(o.waybill_requests as OrderDetail['waybill_requests'] | OrderDetail['waybill_requests'][]),
    temu_requests: one(o.temu_requests as OrderDetail['temu_requests'] | OrderDetail['temu_requests'][]),
    order_items: o.order_items ?? [],
    payments: [...(o.payments ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export async function listMyOrders(): Promise<Order[]> {
  const { data, error } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data as Order[];
}

export async function getOrder(id: string): Promise<OrderDetail> {
  const { data, error } = await supabase.from('orders').select(ORDER_DETAIL_SELECT).eq('id', id).single();
  if (error) throw error;
  return normalizeOrder(data);
}

async function rpcId(fn: string, args: Record<string, unknown>): Promise<string> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as string;
}

export const createShopOrder = (addressId: string, phone: string, notes?: string) =>
  rpcId('create_shop_order', { p_address_id: addressId, p_phone: phone, p_notes: notes || null });

export const createDeliveryBooking = (a: { zoneId: string; pickup: string; destination: string; recipientName: string; recipientPhone: string; itemDetails?: string }) =>
  rpcId('create_delivery_booking', { p_zone_id: a.zoneId, p_pickup: a.pickup, p_destination: a.destination, p_recipient_name: a.recipientName, p_recipient_phone: a.recipientPhone, p_item_details: a.itemDetails || null });

export const createWaybillRequest = (a: { state: string; city?: string; recipientName: string; recipientPhone: string; weightKg: number; itemDetails?: string }) =>
  rpcId('create_waybill_request', { p_state: a.state, p_city: a.city || null, p_recipient_name: a.recipientName, p_recipient_phone: a.recipientPhone, p_weight_kg: a.weightKg, p_item_details: a.itemDetails || null });

export const createTemuRequest = (items: TemuItem[]) => rpcId('create_temu_request', { p_items: items });

export async function listAddresses(): Promise<Address[]> {
  const { data, error } = await supabase.from('addresses').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data as Address[];
}

export async function createAddress(userId: string, a: { line1: string; area?: string; phone?: string }): Promise<string> {
  const { data, error } = await supabase.from('addresses').insert({ user_id: userId, line1: a.line1, area: a.area || null, phone: a.phone || null }).select('id').single();
  if (error) throw error;
  return data.id as string;
}
