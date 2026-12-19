import { supabase } from '../lib/supabase';
import { ORDER_DETAIL_SELECT, normalizeOrder } from './orders';
import { FunctionsHttpError } from '@supabase/supabase-js';
import type { Order, OrderDetail, OrderStatus, OrderType, Payment, PaymentStatus, Product, Profile, UserRole } from '../lib/types';

export interface DashboardStats { total_orders: number; pending_payments: number; awaiting_quotes: number; verified_revenue_kobo: number; customers: number }

export async function dashboardStats(): Promise<DashboardStats> {
  const { data, error } = await supabase.rpc('admin_dashboard_stats');
  if (error) throw error;
  return data as DashboardStats;
}

export interface PaymentRow extends Payment {
  order: { reference: string; type: OrderType; total_kobo: number | null; profile: { full_name: string | null; phone: string | null } | null } | null;
}
export async function listPayments(status: PaymentStatus | 'reviewed'): Promise<PaymentRow[]> {
  let q = supabase.from('payments')
    .select('*, payment_receipts(id,storage_path), order:orders(reference,type,total_kobo,profile:profiles!orders_user_id_fkey(full_name,phone))')
    .order('created_at', { ascending: false }).limit(100);
  q = status === 'reviewed' ? q.in('status', ['approved', 'rejected']) : q.eq('status', status);
  const { data, error } = await q;
  if (error) throw error;
  return data as unknown as PaymentRow[];
}

export async function approvePayment(paymentId: string, receivedKobo: number, note?: string): Promise<void> {
  const { error } = await supabase.rpc('approve_payment', { p_payment_id: paymentId, p_received_kobo: receivedKobo, p_note: note || null });
  if (error) throw error;
}
export async function rejectPayment(paymentId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('reject_payment', { p_payment_id: paymentId, p_reason: reason });
  if (error) throw error;
}

export async function listAllOrders(f: { status?: OrderStatus; type?: OrderType; search?: string }): Promise<Order[]> {
  let q = supabase.from('orders').select('*, profile:profiles!orders_user_id_fkey(full_name,phone)').order('created_at', { ascending: false }).limit(200);
  if (f.status) q = q.eq('status', f.status);
  if (f.type) q = q.eq('type', f.type);
  if (f.search?.trim()) q = q.ilike('reference', `%${f.search.trim().replace(/[%,]/g, '')}%`);
  const { data, error } = await q;
  if (error) throw error;
  return data as unknown as Order[];
}

export async function getAdminOrder(id: string): Promise<OrderDetail> {
  const { data, error } = await supabase.from('orders').select(ORDER_DETAIL_SELECT).eq('id', id).single();
  if (error) throw error;
  return normalizeOrder(data);
}

export async function setQuote(orderId: string, totalKobo: number, note?: string): Promise<void> {
  const { error } = await supabase.rpc('admin_set_quote', { p_order_id: orderId, p_total_kobo: totalKobo, p_note: note || null });
  if (error) throw error;
}
export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  const { error } = await supabase.rpc('admin_update_order_status', { p_order_id: orderId, p_status: status });
  if (error) throw error;
}
export async function updateWaybillInfo(orderId: string, transportCompany: string, waybillNumber: string): Promise<void> {
  const { error } = await supabase.from('waybill_requests').update({ transport_company: transportCompany || null, waybill_number: waybillNumber || null }).eq('order_id', orderId);
  if (error) throw error;
}

export async function listCustomers(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').eq('role', 'customer').order('created_at', { ascending: false });
  if (error) throw error;
  return data as Profile[];
}

export async function listAllProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from('products')
    .select('*, product_images(id,url,sort_order), product_variants(id,label,price_kobo,stock,active)').order('created_at', { ascending: false });
  if (error) throw error;
  return data as unknown as Product[];
}

export interface ProductInput {
  id?: string; name: string; description: string; category_id: string | null; price_kobo: number;
  promo_price_kobo: number | null; is_preorder: boolean; active: boolean;
  variants: { id?: string; label: string; price_kobo: number | null; stock: number; active: boolean }[];
}
export async function saveProduct(p: ProductInput): Promise<string> {
  const base = { name: p.name, description: p.description || null, category_id: p.category_id, price_kobo: p.price_kobo, promo_price_kobo: p.promo_price_kobo, is_preorder: p.is_preorder, active: p.active };
  let id = p.id;
  if (id) {
    const { error } = await supabase.from('products').update(base).eq('id', id);
    if (error) throw error;
  } else {
    const { data, error } = await supabase.from('products').insert(base).select('id').single();
    if (error) throw error;
    id = data.id as string;
  }
  for (const v of p.variants) {
    const row = { product_id: id, label: v.label, price_kobo: v.price_kobo, stock: v.stock, active: v.active };
    const { error } = v.id ? await supabase.from('product_variants').update(row).eq('id', v.id) : await supabase.from('product_variants').insert(row);
    if (error) throw error;
  }
  return id;
}

export async function uploadProductImage(productId: string, file: File, sortOrder: number): Promise<void> {
  if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${productId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type });
  if (error) throw error;
  const url = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  const { error: e2 } = await supabase.from('product_images').insert({ product_id: productId, url, sort_order: sortOrder });
  if (e2) throw e2;
}
export async function deleteProductImage(id: string, url: string): Promise<void> {
  const marker = '/product-images/';
  const i = url.indexOf(marker);
  if (i >= 0) await supabase.storage.from('product-images').remove([url.slice(i + marker.length)]);
  const { error } = await supabase.from('product_images').delete().eq('id', id);
  if (error) throw error;
}

export interface AuditRow { id: number; actor_id: string | null; action: string; entity: string; entity_id: string | null; details: Record<string, unknown> | null; created_at: string }
export async function listAudit(): Promise<AuditRow[]> {
  const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data as AuditRow[];
}

// ---- Super-admin only: administrator management ----

export async function listStaff(): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').in('role', ['admin', 'super_admin']).order('created_at');
  if (error) throw error;
  return data as Profile[];
}

export async function findProfileByEmail(email: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').ilike('email', email.trim()).maybeSingle();
  if (error) throw error;
  return data as Profile | null;
}

export async function setUserRole(userId: string, role: Exclude<UserRole, 'super_admin'>): Promise<void> {
  const { error } = await supabase.rpc('set_user_role', { p_user_id: userId, p_role: role });
  if (error) throw error;
}

/** Creates a brand-new admin account through the `create-admin` Edge Function (super admin only, enforced server-side). */
export async function createAdminAccount(a: { email: string; password: string; fullName: string; phone?: string }): Promise<void> {
  const { error } = await supabase.functions.invoke('create-admin', {
    body: { email: a.email, password: a.password, full_name: a.fullName, phone: a.phone || null },
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
      throw new Error(body?.error ?? 'Could not create the administrator.');
    }
    throw error;
  }
}
