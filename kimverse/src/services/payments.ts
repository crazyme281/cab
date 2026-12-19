import { supabase } from '../lib/supabase';
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES } from '../lib/constants';
import type { BankAccount } from '../lib/types';

export async function getBankAccount(): Promise<BankAccount> {
  const { data, error } = await supabase.from('bank_account').select('bank_name,account_name,account_number').single();
  if (error) throw error;
  return data as BankAccount;
}

export async function sha256(file: File): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Uploads the receipt to the PRIVATE bucket and records a pending payment.
 * Uploading never confirms payment: an admin must approve it after checking the bank.
 */
export async function submitReceipt(a: { orderId: string; userId: string; file: File; description?: string; transactionRef?: string }): Promise<void> {
  if (!RECEIPT_TYPES.includes(a.file.type)) throw new Error('Receipt must be a JPG, PNG, WEBP or PDF file.');
  if (a.file.size > RECEIPT_MAX_BYTES) throw new Error('Receipt is too large (max 5 MB).');

  const hash = await sha256(a.file);
  const ext = (a.file.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${a.userId}/${hash}.${ext}`;

  const { error: upErr } = await supabase.storage.from('receipts').upload(path, a.file, { upsert: false, contentType: a.file.type });
  // "already exists" is fine: the database unique hash decides whether it is a real duplicate.
  if (upErr && !/exist|duplicate/i.test(upErr.message)) throw upErr;

  const { error } = await supabase.rpc('submit_receipt', {
    p_order_id: a.orderId, p_storage_path: path, p_file_hash: hash,
    p_description: a.description || null, p_transaction_ref: a.transactionRef || null,
  });
  if (error) {
    if (error.code === '23505') throw new Error('This receipt (or a payment for this order) has already been submitted.');
    throw error;
  }
}

export async function getReceiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function uploadTemuScreenshot(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Screenshots must be images.');
  if (file.size > RECEIPT_MAX_BYTES) throw new Error('Screenshot is too large (max 5 MB).');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from('temu-uploads').upload(path, file, { contentType: file.type });
  if (error) throw error;
  return path;
}
