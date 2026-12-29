"use client";
import { MessageSquare, X } from "lucide-react";
import { useState } from "react";
import { supabase, trackProductEvent } from "./upby-core";

/** One-time feedback ask right after a user's first saved log. */
export default function FirstLogFeedback({ userId, close }: { userId: string; close: () => void }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const finish = () => {
    window.localStorage.setItem(`upby:first-log-feedback:${userId}`, "1");
    close();
  };
  const send = async () => {
    const text = message.trim();
    if (text.length < 3 || busy) return;
    setBusy(true);
    const { error } = await supabase.from("feedback").insert({ user_id: userId, type: "idea", message: text });
    setBusy(false);
    if (error) { setStatus("Could not send. Try again."); return; }
    void trackProductEvent(userId, "feedback_sent", "feedback", { type: "idea", source: "first_log" });
    finish();
  };
  return (
    <div className="backdrop" onMouseDown={finish}>
      <section className="sheet first-log-feedback" onMouseDown={(event) => event.stopPropagation()}>
        <header>
          <div><span>FIRST LOG SAVED</span><h2>What would make upby better?</h2></div>
          <button onClick={finish} aria-label="Close feedback"><X /></button>
        </header>
        <p>One line is enough. It goes straight to the founder.</p>
        <textarea value={message} maxLength={600} placeholder="Tell us what should improve" onChange={(event) => setMessage(event.target.value)} />
        {status && <p className="account-modal-status">{status}</p>}
        <footer>
          <button className="cancel" onClick={finish}>NOT NOW</button>
          <button className="save" disabled={busy || message.trim().length < 3} onClick={send}><MessageSquare />{busy ? "SENDING" : "SEND"}</button>
        </footer>
      </section>
    </div>
  );
}
