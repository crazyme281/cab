import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

/**
 * Creates an administrator account. Only a signed-in SUPER ADMIN may call it.
 * The caller is verified from their JWT and re-checked against the profiles table;
 * the service-role key never leaves this function.
 */
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) return json({ error: 'Not authenticated' }, 401);

  const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userErr } = await caller.auth.getUser();
  if (userErr || !user) return json({ error: 'Not authenticated' }, 401);

  const admin = createClient(url, service, { auth: { persistSession: false } });
  const { data: me } = await admin.from('profiles').select('role').eq('id', user.id).single();
  if (me?.role !== 'super_admin') return json({ error: 'Only the super admin can create administrators' }, 403);

  let body: { email?: string; password?: string; full_name?: string; phone?: string };
  try { body = await req.json(); } catch { return json({ error: 'Invalid request body' }, 400); }

  const email = (body.email ?? '').trim().toLowerCase();
  const password = body.password ?? '';
  const fullName = (body.full_name ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Enter a valid email address' }, 400);
  if (password.length < 8) return json({ error: 'Password must be at least 8 characters' }, 400);
  if (!fullName) return json({ error: 'Full name is required' }, 400);

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { full_name: fullName, phone: body.phone ?? null },
  });
  if (createErr || !created.user) return json({ error: createErr?.message ?? 'Could not create user' }, 400);

  const { error: roleErr } = await admin.from('profiles').update({ role: 'admin' }).eq('id', created.user.id);
  if (roleErr) {
    await admin.auth.admin.deleteUser(created.user.id); // never leave a half-created account behind
    return json({ error: 'Could not assign the admin role' }, 500);
  }

  await admin.from('audit_logs').insert({
    actor_id: user.id, action: 'create_admin', entity: 'profile', entity_id: created.user.id, details: { email },
  });
  return json({ id: created.user.id, email });
});
