// Highkey — RevenueCat webhook (Supabase Edge Function)
// RevenueCat calls this whenever a subscription starts, renews, is cancelled or expires.
// It sets profiles.premium_until so the database knows who is Premium.
//
// Setup (Supabase dashboard → Edge Functions):
//   1. Create function "revenuecat-webhook", paste this file, turn OFF "Verify JWT".
//   2. Edge Functions → Secrets → add REVENUECAT_WEBHOOK_AUTH = any long random text.
//   3. In RevenueCat → Integrations → Webhooks: URL = https://ejndexshjtebvuqfjwjv.supabase.co/functions/v1/revenuecat-webhook
//      and Authorization header value = the same random text.
import { createClient } from 'npm:@supabase/supabase-js@2';

// Works with both the legacy service_role key and the newer sb_secret keys.
function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try { return Object.values(JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'))[0] as string; } catch { return ''; }
}
const supabase = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Events that mean "Premium until expiration_at_ms"
const ACTIVE = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'NON_RENEWING_PURCHASE', 'SUBSCRIPTION_EXTENDED', 'TEMPORARY_ENTITLEMENT_GRANT']);
// Events where access ends now (or at the given expiry)
const ENDED = new Set(['EXPIRATION', 'REFUND_REVERSED']);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  // Ignore spaces, line breaks and quotes that can sneak in when a secret is copied on a phone
  const clean = (v: string) => v.trim().replace(/^Bearer\s+/i, '').replace(/^["']|["']$/g, '').trim();
  const expected = clean(Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '');
  const got = clean(req.headers.get('authorization') ?? '');
  if (!expected) return new Response('Unauthorized: REVENUECAT_WEBHOOK_AUTH is not set', { status: 401 });
  if (!got) return new Response('Unauthorized: no Authorization header received', { status: 401 });
  if (got !== expected) return new Response(`Unauthorized: secret does not match (received ${got.length} characters, expected ${expected.length})`, { status: 401 });

  let body: any;
  try { body = await req.json(); } catch { return new Response('Bad JSON', { status: 400 }); }
  const e = body?.event ?? {};
  const type: string = e.type ?? '';

  // The app logs in to RevenueCat with the Supabase user id, so one of these is the user id
  const ids: string[] = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])].filter((x: unknown) => typeof x === 'string');
  const userId = ids.find((x) => UUID.test(x)) ?? null;
  const expiresAt = typeof e.expiration_at_ms === 'number' ? new Date(e.expiration_at_ms).toISOString() : null;

  await supabase.from('subscription_events').insert({
    user_id: userId, event_type: type, product_id: e.product_id ?? null, expires_at: expiresAt, raw: body,
  });

  if (!userId) return new Response('ok (no user)', { status: 200 });

  let premiumUntil: string | null | undefined;
  if (ACTIVE.has(type)) premiumUntil = expiresAt ?? new Date(Date.now() + 31 * 864e5).toISOString();
  else if (ENDED.has(type)) premiumUntil = expiresAt && new Date(expiresAt) < new Date() ? expiresAt : new Date().toISOString();
  else if (type === 'CANCELLATION' && e.cancel_reason === 'CUSTOMER_SUPPORT') premiumUntil = new Date().toISOString(); // refund
  // CANCELLATION (auto-renew turned off), BILLING_ISSUE etc: keep access until it expires — nothing to change.

  if (premiumUntil !== undefined) {
    const { error } = await supabase.from('profiles').update({ premium_until: premiumUntil }).eq('id', userId);
    if (error) return new Response(`DB error: ${error.message}`, { status: 500 }); // RevenueCat will retry
  }
  return new Response('ok', { status: 200 });
});
