"use client";
// RR-436 point 6 · on every Zesty job page: "Share on LinkedIn", "Share on WhatsApp", "Copy link". Links only: LinkedIn's and
// WhatsApp's own share pages open in a new tab with the job's link; the site itself sends nothing.
import { useState } from "react";
import { SHARE } from "@/lib/rr436-text";
import { LINKEDIN_SHARE } from "@/lib/site";
import { Icon } from "./Icon";

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [done, setDone] = useState(false);
  const li = `${LINKEDIN_SHARE}${encodeURIComponent(url)}`;
  const wa = `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }} data-share="">
      <a className="btn btn-ghost" href={li} target="_blank" rel="noopener noreferrer" data-share-linkedin="">{SHARE.linkedin}</a>
      <a className="btn btn-ghost" href={wa} target="_blank" rel="noopener noreferrer" data-share-whatsapp=""><Icon name="chat" size={18} />{SHARE.whatsapp}</a>
      <button type="button" className="btn btn-ghost" data-share-copy="" onClick={() => navigator.clipboard?.writeText(url).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); })}>
        <Icon name="link" size={18} />{done ? "Copied" : SHARE.copy}
      </button>
    </div>
  );
}
