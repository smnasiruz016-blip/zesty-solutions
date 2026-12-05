"use client";
// RR-433 · "Email" (opens the user's own email program with the subject and text filled in) and "Copy for WhatsApp". The system
// never sends anything: Saniha reads the text and sends it herself. [Brackets] still in the text are details the record lacks.
import { useState } from "react";
import { CONTACT } from "@/lib/supply/text";

export function ContactButtons({ href, text, label, emailLabel }: { href: string; text: string; label?: string; emailLabel?: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="row" data-contact={label ?? ""} style={{ gap: 6, flexWrap: "wrap" }}>
      <a className="b g" href={href}>{emailLabel ?? CONTACT.email}</a>
      <button type="button" className="g" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>{done ? "Copied" : CONTACT.whatsapp}</button>
    </span>
  );
}
