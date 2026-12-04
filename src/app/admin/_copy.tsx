"use client";
// RR-432 · the ready-made replies (Content Pack §6): staff copy them into WhatsApp or their email. The system sends nothing.
import { useState } from "react";

export function CopyReply({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="panel" data-reply={label}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{label}</strong>
        <button type="button" className="g" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>{done ? "Copied" : "Copy"}</button>
      </div>
      <p style={{ margin: 0, lineHeight: 1.55 }}>{text}</p>
    </div>
  );
}
