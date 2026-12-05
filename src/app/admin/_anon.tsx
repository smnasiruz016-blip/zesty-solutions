"use client";
// RR-434 · "Make anonymous profile": shows the card (src/lib/supply/anon.ts — no name, contact, photo, employer or link), with
// "Copy" and "Use in company email", which opens the user's own email program with the RR-433 company text and the card under
// it. Nothing is sent. The page passes a card only for workers who may be shared (canShareCard).
import { useState } from "react";
import { ANON } from "@/lib/supply/text-rr434";

export function AnonCard({ card, companySubject, companyBody }: { card: string; companySubject: string; companyBody: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const href = `mailto:?subject=${encodeURIComponent(companySubject)}&body=${encodeURIComponent(`${companyBody}\n\n${card}`)}`;
  return (
    <span data-anon-card="">
      <button type="button" className="g" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{ANON.make}</button>
      {open ? (
        <span className="panel" style={{ display: "block", marginTop: 6 }}>
          <span style={{ display: "block", whiteSpace: "pre-wrap", lineHeight: 1.55 }} data-card-text="">{card}</span>
          <span className="row" style={{ gap: 6, marginTop: 8 }}>
            <button type="button" className="g" onClick={() => navigator.clipboard?.writeText(card).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>{done ? "Copied" : ANON.copy}</button>
            <a className="b g" href={href}>{ANON.useInEmail}</a>
          </span>
        </span>
      ) : null}
    </span>
  );
}
