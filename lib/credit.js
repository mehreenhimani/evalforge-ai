// Stripe TEST report credits — signed cookie (28 Dec 2026).
// A verified test checkout grants 1 "audit report credit" in this
// browser, idempotently per checkout session. Test credits are NOT
// paid customers or revenue. Honest limit: deleting cookies resets
// them; real entitlement needs login + persistent store before any
// live charging. Set EVALFORGE_COOKIE_SECRET (or USAGE_COOKIE_SECRET)
// in Vercel to a long random value; dev fallback is local-only.
import { createHmac, timingSafeEqual } from "crypto";

export const CREDIT_COOKIE = "evalforge_test_report_credits";

function secret() {
  return (
    process.env.EVALFORGE_COOKIE_SECRET ||
    process.env.USAGE_COOKIE_SECRET ||
    "evalforge-dev-secret-change-me"
  );
}
function creditSign(payload) {
  return createHmac("sha256", secret()).update(`evalforge-credits:${payload}`).digest("base64url");
}
export function parseCreditCookie(value) {
  const empty = { credits: 0, sessions: [] };
  if (!value || typeof value !== "string") return empty;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return empty;
  const payload = value.slice(0, dot);
  const a = Buffer.from(creditSign(payload));
  const b = Buffer.from(value.slice(dot + 1));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return empty;
  try {
    const d = JSON.parse(Buffer.from(payload, "base64url").toString());
    return {
      credits: Math.max(0, Math.min(1000, Math.floor(d.c) || 0)),
      sessions: Array.isArray(d.s) ? d.s.slice(-20) : [],
    };
  } catch {
    return empty;
  }
}
export function creditCookieHeader(state) {
  const payload = Buffer.from(
    JSON.stringify({ c: state.credits, s: state.sessions.slice(-20) })
  ).toString("base64url");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${CREDIT_COOKIE}=${payload}.${creditSign(payload)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 365}${secure}`;
}
function sessionHash(id) {
  return createHmac("sha256", secret()).update(`session:${id}`).digest("base64url").slice(0, 24);
}
export function grantTestCredit(state, sessionId) {
  const h = sessionHash(sessionId);
  if (state.sessions.includes(h))
    return { state, credits: state.credits, alreadyGranted: true };
  const next = { credits: state.credits + 1, sessions: [...state.sessions, h].slice(-20) };
  return { state: next, credits: next.credits, alreadyGranted: false };
}
