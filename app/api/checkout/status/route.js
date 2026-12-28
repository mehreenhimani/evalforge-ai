import { cookies } from "next/headers";
import { CREDIT_COOKIE, parseCreditCookie } from "../../../../lib/credit";

// How many Stripe TEST report credits this browser holds (signed cookie).
export async function GET() {
  const jar = await cookies();
  const { credits } = parseCreditCookie(jar.get(CREDIT_COOKIE)?.value);
  return Response.json({ testMode: true, credits, testCredits: credits });
}
