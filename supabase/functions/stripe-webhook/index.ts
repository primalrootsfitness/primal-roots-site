// Primal Roots: Stripe -> Supabase membership sync.
// Deploy as an Edge Function named "stripe-webhook" with "Verify JWT" turned OFF (Stripe signs requests instead).
// Secrets to set in Supabase (Edge Functions > Secrets), never in chat or code:
//   STRIPE_SECRET_KEY      a Stripe restricted key with READ access to Customers and Subscriptions (rk_live_...)
//   STRIPE_WEBHOOK_SECRET  the endpoint's signing secret (whsec_...)
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to Edge Functions automatically.
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '');
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', { auth: { persistSession: false } });

function periodEnd(sub: any): string | null {
  const t = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  return t ? new Date(t * 1000).toISOString() : null;
}

// Which tier a subscription unlocks. Elite Complex is the $35/mo price (any price of $30/mo or more counts as Elite).
// A product or price can also say it directly with metadata tier = elite or tier = library.
function tierOf(sub: any): string {
  const price = sub.items?.data?.[0]?.price;
  const meta = price?.metadata?.tier ?? (typeof price?.product === 'object' ? price.product?.metadata?.tier : undefined);
  if (meta === 'elite' || meta === 'library') return meta;
  const cents = price?.unit_amount ?? 0;
  const monthly = price?.recurring?.interval === 'year' ? cents / 12 : cents;
  return monthly >= 3000 ? 'elite' : 'library';
}

async function save(email: string, sub: any, deleted = false) {
  email = email.trim().toLowerCase();
  if (!email) return;
  const { error } = await sb.from('memberships').upsert({
    email,
    status: deleted ? 'canceled' : sub.status,
    stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer?.id,
    stripe_subscription_id: sub.id,
    current_period_end: periodEnd(sub),
    tier: tierOf(sub),
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}

async function emailFor(customerId: string): Promise<string> {
  const { data } = await sb.from('memberships').select('email').eq('stripe_customer_id', customerId).maybeSingle();
  if (data?.email) return data.email;
  const c: any = await stripe.customers.retrieve(customerId);
  return c && !c.deleted ? (c.email ?? '') : '';
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok');
  const body = await req.text();
  let event: any;
  try {
    event = await stripe.webhooks.constructEventAsync(body, req.headers.get('stripe-signature') ?? '', Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '', undefined, cryptoProvider);
  } catch (_e) {
    return new Response('Bad signature', { status: 400 });
  }
  try {
    if (event.type === 'checkout.session.completed') {
      const s = event.data.object;
      if (s.mode === 'subscription' && s.subscription) {
        const sub = await stripe.subscriptions.retrieve(s.subscription as string);
        await save(s.customer_details?.email ?? s.customer_email ?? '', sub);
      }
    } else if (event.type === 'customer.subscription.created' || event.type === 'customer.subscription.updated' || event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const cust = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      await save(await emailFor(cust), sub, event.type === 'customer.subscription.deleted');
    }
  } catch (e) {
    console.error(e);
    return new Response('Error', { status: 500 }); // Stripe retries automatically
  }
  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
});
