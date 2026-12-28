"use client";
import { useEffect, useState } from "react";

export default function Success() {
  const [msg, setMsg] = useState("Verifying Stripe TEST checkout…");
  const [credits, setCredits] = useState(null);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("session_id");
    fetch(`/api/checkout/verify?session_id=${encodeURIComponent(id || "")}`)
      .then((r) => r.json())
      .then((d) => {
        setMsg(d.message || d.error || "Done");
        if (typeof d.credits === "number") setCredits(d.credits);
      })
      .catch(() => setMsg("Verification failed. No real charge in test mode."));
  }, []);
  return (
    <main style={{ maxWidth: 720, margin: "60px auto", padding: 24, fontFamily: "system-ui" }}>
      <h1>TEST CHECKOUT SUCCESS</h1>
      <p>{msg}</p>
      {credits !== null && (
        <p>
          <strong>{credits} test report credit{credits === 1 ? "" : "s"}</strong> unlocked in this
          browser.
        </p>
      )}
      <p>
        <strong>No real charge happened.</strong> Test payments are not paid customers or revenue.
        The €99/month repeat-check price is a hypothesis only — no subscription was started.
      </p>
      <a href="/">Back to EvalForge AI</a>
    </main>
  );
}
