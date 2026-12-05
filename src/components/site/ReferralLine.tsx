"use client";
// RR-434 · the referral line on the Apply success screen and on every Zesty job page: the visitor copies the link or shares it
// on WhatsApp (a wa.me share link opens their own WhatsApp with the text; the site sends nothing). Text: src/lib/supply/text-rr434.ts.
import { useEffect, useState } from "react";
import { REFERRAL } from "@/lib/supply/text-rr434";

export function ReferralLine({ path }: { path: string }) {
  const [url, setUrl] = useState(path);
  const [done, setDone] = useState(false);
  useEffect(() => setUrl(new URL(path, window.location.origin).toString()), [path]);
  const wa = `https://wa.me/?text=${encodeURIComponent(`${REFERRAL.line} ${url}`)}`;
  return (
    <div className="zf-ref" data-referral="">
      <p style={{ margin: 0 }}>{REFERRAL.line}</p>
      <div className="zf-row">
        <button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard?.writeText(url).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>{done ? "Copied" : REFERRAL.copy}</button>
        <a className="btn btn-ghost" href={wa} target="_blank" rel="noopener noreferrer" data-wa-share="">{REFERRAL.whatsapp}</a>
      </div>
    </div>
  );
}
