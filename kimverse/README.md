# KIMVERSE — Your World, All in One

E-commerce, shopping concierge and logistics platform for KIMVERSE (UNICAL, Calabar).
One customer account, one admin portal, four services:

| Service | How it works |
| --- | --- |
| Gadget accessories | Catalogue, variants (device model/design), stock, pre-orders, cart, checkout |
| Local pickup & delivery | Zone-based fee calculated by the database; far zones need an admin quotation |
| Nationwide waybill | Weight-tier coordination fee suggested; admin confirms; transport charge is paid to the carrier |
| Temu concierge | Links/screenshots, per-item sourcing fee tiers, admin sends final quotation |

**Payment:** manual bank transfer to one official account → mandatory receipt upload → admin verifies the real bank credit → order proceeds. Uploading a receipt never confirms payment.

## Stack
Ionic React 8 + Vite + TypeScript · Capacitor (Android) · Supabase (PostgreSQL, Auth, Storage, Realtime).

## Setup

1. **Create a Supabase project** (supabase.com).
2. **Run the migrations in order** (SQL Editor, or `supabase db push`): `0001` … `0006` in `supabase/migrations/`.
   (`0003` must be its own migration; Postgres can't use a new enum value in the transaction that adds it.)
   Then deploy the Edge Function: `supabase functions deploy create-admin`.
3. **Auth settings:** Authentication → Providers → Email. For testing, turn off "Confirm email"; in production keep it on and set your Site URL.
4. **Configure env:** `cp .env.example .env` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings → API). Never put the `service_role` key in the app.
5. **Install & run:** `npm install && npm run dev` (http://localhost:5173).
6. **Create the super admin (once):** Supabase dashboard → Authentication → Users → *Add user* → *Create new user* (email + password, tick *Auto Confirm User*).
   Then open `supabase/create_super_admin.sql`, put that email in the `v_email` line, and run it in the SQL Editor. It must finish by showing your email with role `super_admin`.
   Sign in at `/login`: you land on the admin dashboard. The super admin then opens **Administrators** in the admin menu to create further admins
   (new account with temporary password, or promote an existing customer) and to remove admin access.
   Change any password that was ever shared in chat or email.
7. **Admin first steps:** Bank Account (enter the official account) → Products (add products, variants, photos) → review Pricing (seeded from the flyers).

## Deploy on Vercel
1. Import the project (framework preset: Vite; build `npm run build`, output `dist`).
2. Project Settings → Environment Variables: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (both Production and Preview), then redeploy. Vite bakes these in at build time.
3. `vercel.json` rewrites every path to `index.html`, so refreshing `/services` or `/admin/dashboard` works.
4. Supabase → Authentication → URL Configuration: set Site URL to your Vercel address.

## Troubleshooting
| Symptom | Cause / fix |
| --- | --- |
| Sign in says "Invalid login credentials" | The auth user does not exist or the password differs. Check Authentication → Users. |
| Sign in works but message says the profile could not be loaded | Migrations `0001` and `0005` are not applied to this Supabase project, or the user has no row in `profiles` (run `create_super_admin.sql`). |
| Signed in but sent to the storefront, not the admin dashboard | The account role is still `customer`. Run `create_super_admin.sql`. |
| Price tables show flyer prices instead of live ones for visitors | Apply `0006_public_price_lists.sql`. |
| Blank white page on a fresh deploy | Missing `VITE_SUPABASE_*` variables on Vercel. |

## Android
```bash
npm run build
npx cap add android      # first time only
npx cap sync android && npx cap open android
```

## Architecture

```
src/
  lib/          supabase client, types, money/format helpers, estimates, hooks
  services/     all Supabase calls (catalog, cart, orders, payments, pricing, admin, notifications)
  context/      Auth, Cart, Notifications (realtime badge)
  components/   Page, guards, StatusBadge, BankDetails, OrderProgress, ProductCard, NairaInput
  pages/        customer pages
  pages/admin/  admin portal (split-pane menu, super-admin Administrators page)
supabase/migrations/   schema, RLS, RPCs, storage, seed data, roles, explicit grants
supabase/functions/    create-admin Edge Function (uses the service role key server-side only)
```

### Where the business rules live (database, not the UI)
| Rule | Enforcement |
| --- | --- |
| Customers can't set prices/totals | No insert policy on `orders`; orders are created only by `create_*` RPCs that read prices from tables |
| Only admins approve/reject/quote/price | `approve_payment`, `reject_payment`, `admin_set_quote` check `is_admin()`; pricing tables are admin-write RLS |
| No self-promotion to admin | users can only update `full_name`/`phone` (column grant) and the policy locks `role` |
| Only the super admin manages admins | `set_user_role` RPC and the `create-admin` Edge Function both verify `super_admin`; a super admin can't be demoted or change their own role |
| Receipt ≠ payment | `submit_receipt` only sets `pending_verification` |
| No duplicate approval / duplicate receipts | row lock + status check; unique index on one live payment per order; unique receipt SHA-256 |
| Stock re-checked at approval | `approve_payment` decrements stock transactionally (pre-orders skip) |
| Rejection needs a reason | `reject_payment` |
| No processing before payment | `admin_update_order_status` requires an approved payment |
| Quotations preserved | totals/fees are snapshotted on the order; later price edits only affect new bookings; edits are logged in `pricing_history` |
| Audit trail | approvals, rejections, quotes, status changes → `audit_logs` |
| Private receipts | private `receipts` bucket; path must start with the user's id; admins read via 5-minute signed URLs |
| Money | integer kobo everywhere (`bigint`) |

### Order lifecycle
`awaiting_quote` → (admin quote) → `awaiting_payment` → (receipt) → `pending_verification` → (approve) → `processing` → `ready_for_dispatch` → `shipped` → `delivered`. Rejection → `payment_rejected` → customer re-uploads.

## Roles
| Role | Can do |
| --- | --- |
| customer | shop, book services, pay, track own orders |
| admin | everything in the admin portal: payments, orders, products, pricing, bank account |
| super_admin | all admin powers + create/remove administrators |

## Verified
- `tsc --noEmit` and `vite build` pass.
- Migrations were applied to a real PostgreSQL 16 and the workflow was exercised end to end: server-side pricing, RLS isolation between customers, admin-only RPCs, role-escalation block, quote gate, payment gate, single approval, underpayment block, stock decrement, audit rows, tier calculators.

## Not included yet (suggested next steps)
- Email/WhatsApp delivery of notifications (in-app + realtime badge are done). Add a Supabase Edge Function triggered by inserts into `notifications`.
- Online payment gateway (Paystack) — deliberately out of scope: you chose manual transfer.
- Automated tests (pgTAP for the RPCs, Playwright for the flows) and a Supabase CI pipeline.
- Code-splitting (`React.lazy`) for the admin routes to shrink the first bundle.
- Deactivated pricing rows are kept for history; hard deletes are intentionally not offered.
