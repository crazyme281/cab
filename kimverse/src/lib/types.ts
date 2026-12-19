export type OrderStatus =
  | 'awaiting_quote' | 'awaiting_payment' | 'pending_verification' | 'payment_rejected'
  | 'processing' | 'ready_for_dispatch' | 'shipped' | 'delivered' | 'cancelled';
export type OrderType = 'shop' | 'delivery' | 'waybill' | 'temu';
export type PaymentStatus = 'pending_verification' | 'approved' | 'rejected';

export type UserRole = 'customer' | 'admin' | 'super_admin';
export interface Profile { id: string; email: string | null; full_name: string | null; phone: string | null; role: UserRole; created_at: string }
export interface Address { id: string; user_id: string; label: string | null; line1: string; area: string | null; city: string | null; state: string | null; phone: string | null }
export interface Category { id: string; name: string; slug: string; sort_order: number; active: boolean }
export interface ProductImage { id: string; url: string; sort_order: number }
export interface Variant { id: string; product_id?: string; label: string; price_kobo: number | null; stock: number; active: boolean }
export interface Product {
  id: string; category_id: string | null; name: string; description: string | null;
  price_kobo: number; promo_price_kobo: number | null; is_preorder: boolean; active: boolean; created_at: string;
  product_images: ProductImage[]; product_variants: Variant[];
}
export interface PricingZone { id: string; name: string; examples: string | null; min_fee_kobo: number; max_fee_kobo: number | null; requires_quote: boolean; active: boolean; effective_from: string; sort_order: number }
export interface WaybillTier { id: string; label: string; min_kg: number; max_kg: number | null; min_fee_kobo: number; max_fee_kobo: number; active: boolean }
export interface TemuTier { id: string; min_items: number; max_items: number | null; fee_kobo: number | null; active: boolean }
export interface BankAccount { bank_name: string | null; account_name: string | null; account_number: string | null }

export interface OrderItem { id: string; product_name: string; variant_label: string; unit_price_kobo: number; quantity: number }
export interface DeliveryBooking { zone_name: string | null; pickup_location: string; destination: string; recipient_name: string; recipient_phone: string; item_details: string | null; estimated_fee_kobo: number | null }
export interface WaybillRequest { destination_state: string; destination_city: string | null; recipient_name: string; recipient_phone: string; weight_kg: number; item_details: string | null; suggested_fee_kobo: number | null; transport_company: string | null; waybill_number: string | null }
export interface TemuItem { link: string; quantity: number; note?: string; screenshot_path?: string }
export interface TemuRequest { items: TemuItem[]; item_count: number; sourcing_fee_kobo: number | null }
export interface PaymentReceipt { id: string; storage_path: string }
export interface Payment {
  id: string; order_id: string; status: PaymentStatus; amount_expected_kobo: number; amount_received_kobo: number | null;
  payer_description: string | null; transaction_ref: string | null; rejection_reason: string | null; created_at: string;
  payment_receipts: PaymentReceipt[];
}
export interface Order {
  id: string; reference: string; user_id: string; type: OrderType; status: OrderStatus;
  subtotal_kobo: number; fee_kobo: number; total_kobo: number | null; quote_note: string | null;
  phone: string | null; notes: string | null; created_at: string; updated_at: string;
  profile?: { full_name: string | null; phone: string | null } | null;
}
export interface OrderDetail extends Order {
  order_items: OrderItem[]; delivery_bookings: DeliveryBooking | null; waybill_requests: WaybillRequest | null;
  temu_requests: TemuRequest | null; payments: Payment[];
}
export interface AppNotification { id: string; title: string; body: string | null; order_id: string | null; read: boolean; created_at: string }
