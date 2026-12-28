// Stripe TEST mode only (28 Dec 2026). No live charging.
// Refuses live keys. Test payments are NOT paid customers/revenue.
// €290 audit report = test checkout; €99/month = hypothesis only,
// no subscription checkout exists in this build.
import { createHmac, timingSafeEqual } from "crypto";

export const REPORT_PRICE_EUR_CENTS = 29000; // €290.00
export const MONTHLY_HYPOTHESIS_EUR = 99; // hypothesis, not charged

export function stripeConfig() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  return {
    key,
    configured: key.startsWith("sk_test_"),
    liveKeyRejected: key.startsWith("sk_live_"),
    priceId: process.env.STRIPE_PRICE_ID_EVAL_REPORT || "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
    publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
  };
}

export const TEST_MODE_MESSAGE =
  "Stripe TEST mode is not configured yet. Add a test secret key (sk_test_...) in Vercel Environment Variables. No real charge can happen in test mode, and test payments are not paid customers.";

async function stripeFetch(path, options = {}) {
  const { key, configured, liveKeyRejected } = stripeConfig();
  if (liveKeyRejected)
    throw Object.assign(new Error("Live Stripe keys are refused in this build. Use test keys only."), { status: 503 });
  if (!configured) throw Object.assign(new Error(TEST_MODE_MESSAGE), { status: 503 });
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(new Error(data?.error?.message || "Stripe test request failed."), { status: 502 });
  return data;
}

export async function createTestCheckoutSession(origin) {
  const { priceId } = stripeConfig();
  const p = new URLSearchParams();
  p.set("mode", "payment");
  p.set("success_url", `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`);
  p.set("cancel_url", `${origin}/checkout/cancel`);
  p.set("metadata[product]", "evalforge_audit_report_test");
  p.set("metadata[test_mode]", "true");
  if (priceId) {
    p.set("line_items[0][price]", priceId);
  } else {
    p.set("line_items[0][price_data][currency]", "eur");
    p.set("line_items[0][price_data][unit_amount]", String(REPORT_PRICE_EUR_CENTS));
    p.set("line_items[0][price_data][product_data][name]", "EvalForge AI — 1 evaluation audit report (TEST MODE)");
    p.set(
      "line_items[0][price_data][product_data][description]",
      "Test checkout only. No real charge, not a paid customer. €99/month repeat checks are a pricing hypothesis, not charged here."
    );
  }
  p.set("line_items[0][quantity]", "1");
  return stripeFetch("checkout/sessions", { method: "POST", body: p.toString() });
}

export async function retrieveTestSession(id) {
  if (!/^cs_test_[A-Za-z0-9_]+$/.test(id || ""))
    throw Object.assign(new Error("Invalid test checkout session."), { status: 400 });
  const s = await stripeFetch(`checkout/sessions/${encodeURIComponent(id)}`);
  if (s.livemode !== false)
    throw Object.assign(new Error("Only Stripe test sessions can unlock a test report credit."), { status: 400 });
  return s;
}

// Stripe webhook signature: t=...,v1=... HMAC-SHA256(`${t}.${rawBody}`)
export function verifyStripeSignature(rawBody, header, secret, toleranceSec = 300) {
  if (!secret || !header) return false;
  const parts = Object.fromEntries(header.split(",").map((x) => x.split("=").map((s) => s.trim())));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > toleranceSec || !parts.v1) return false;
  const expected = createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(parts.v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
