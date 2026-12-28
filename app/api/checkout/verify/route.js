import { cookies } from "next/headers";
import { retrieveTestSession, REPORT_PRICE_EUR_CENTS } from "../../../../lib/stripe";
import {
  CREDIT_COOKIE,
  parseCreditCookie,
  grantTestCredit,
  creditCookieHeader,
} from "../../../../lib/credit";

export async function GET(req) {
  const id = new URL(req.url).searchParams.get("session_id");
  try {
    const s = await retrieveTestSession(id);
    if (s.payment_status !== "paid")
      return Response.json(
        { error: "Test payment not completed", paymentStatus: s.payment_status, testMode: true },
        { status: 402 }
      );
    // Guard against unlocking from some other product's test session.
    if (s.metadata?.product && s.metadata.product !== "evalforge_audit_report_test")
      return Response.json(
        { error: "Test session is not an EvalForge report checkout", testMode: true },
        { status: 400 }
      );
    if (
      typeof s.amount_total === "number" &&
      s.amount_total !== REPORT_PRICE_EUR_CENTS
    )
      return Response.json(
        {
          error: "Test session amount does not match the €290 report test price",
          amountTotal: s.amount_total,
          testMode: true,
        },
        { status: 400 }
      );
    const jar = await cookies();
    const cur = parseCreditCookie(jar.get(CREDIT_COOKIE)?.value);
    const granted = grantTestCredit(cur, id);
    const res = Response.json({
      ok: true,
      testMode: true,
      alreadyGranted: granted.alreadyGranted,
      credits: granted.credits,
      testCredits: granted.credits,
      message:
        "+1 audit report credit unlocked (test). Stripe TEST payment verified server-side. No real charge happened; this is not a paid customer or revenue.",
    });
    res.headers.append("Set-Cookie", creditCookieHeader(granted.state));
    return res;
  } catch (e) {
    return Response.json(
      { error: "Verification failed", message: e.message, testMode: true },
      { status: e.status || 502 }
    );
  }
}
