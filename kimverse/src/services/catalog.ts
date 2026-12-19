import { supabase } from '../lib/supabase';
import type { Category, Product } from '../lib/types';

const PRODUCT_SELECT = '*, product_images(id,url,sort_order), product_variants(id,label,price_kobo,stock,active)';

const sortImages = (p: Product): Product => ({
  ...p,
  product_images: [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  product_variants: (p.product_variants ?? []).filter((v) => v.active),
});

export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').eq('active', true).order('sort_order');
  if (error) throw error;
  return data as Category[];
}

export async function listProducts(opts: { categoryId?: string; search?: string; limit?: number } = {}): Promise<Product[]> {
  let q = supabase.from('products').select(PRODUCT_SELECT).eq('active', true).order('created_at', { ascending: false });
  if (opts.categoryId) q = q.eq('category_id', opts.categoryId);
  if (opts.search?.trim()) q = q.ilike('name', `%${opts.search.trim().replace(/[%,]/g, '')}%`);
  if (opts.limit) q = q.limit(opts.limit);
  const { data, error } = await q;
  if (error) throw error;
  return (data as unknown as Product[]).map(sortImages);
}

export async function getProduct(id: string): Promise<Product> {
  const { data, error } = await supabase.from('products').select(PRODUCT_SELECT).eq('id', id).single();
  if (error) throw error;
  return sortImages(data as unknown as Product);
}
