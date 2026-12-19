import { supabase } from '../lib/supabase';

export interface CartLine {
  id: string;
  quantity: number;
  variant: {
    id: string; label: string; price_kobo: number | null; stock: number;
    product: { id: string; name: string; price_kobo: number; promo_price_kobo: number | null; is_preorder: boolean; product_images: { url: string; sort_order: number }[] };
  };
}

export async function fetchCart(): Promise<CartLine[]> {
  const { data, error } = await supabase
    .from('cart_items')
    .select('id,quantity,variant:product_variants(id,label,price_kobo,stock,product:products(id,name,price_kobo,promo_price_kobo,is_preorder,product_images(url,sort_order)))')
    .order('id');
  if (error) throw error;
  return data as unknown as CartLine[];
}

export async function addToCart(userId: string, variantId: string, quantity: number): Promise<void> {
  const { data: existing, error: e1 } = await supabase.from('cart_items').select('id,quantity').eq('variant_id', variantId).maybeSingle();
  if (e1) throw e1;
  const { error } = existing
    ? await supabase.from('cart_items').update({ quantity: existing.quantity + quantity }).eq('id', existing.id)
    : await supabase.from('cart_items').insert({ user_id: userId, variant_id: variantId, quantity });
  if (error) throw error;
}

export async function setCartQuantity(id: string, quantity: number): Promise<void> {
  const { error } = quantity <= 0
    ? await supabase.from('cart_items').delete().eq('id', id)
    : await supabase.from('cart_items').update({ quantity }).eq('id', id);
  if (error) throw error;
}
