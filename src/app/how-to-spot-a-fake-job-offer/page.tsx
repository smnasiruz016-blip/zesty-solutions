// RR-436 point 8 · "How to spot a fake job offer" (Content Pack §4), linked in the footer. Texts: src/lib/fake-job-text.ts.
import type { Metadata } from "next";
import { Fragment } from "react";
import "../forms.css";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { FAKE_JOB, fakeJobPoints } from "@/lib/fake-job-text";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: `${FAKE_JOB.title} — The Zesty Solutions`, alternates: { canonical: "/how-to-spot-a-fake-job-offer" } };

function inline(s: string, key: string) {
  return s.split(/(\*\*[^*]+\*\*|hiring@thezestysolutions\.com)/g).filter(Boolean).map((part, i) => {
    const k = `${key}-${i}`;
    if (part.startsWith("**")) return <strong key={k}>{part.slice(2, -2)}</strong>;
    if (part === CONTACT_EMAIL) return <a key={k} href={`mailto:${CONTACT_EMAIL}`}>{part}</a>;
    return <Fragment key={k}>{part}</Fragment>;
  });
}

export default function FakeJobOffer() {
  return (
    <>
      <SiteHeader />
      <main className="wrap zf-page">
        <article className="card zf-doc" data-fake-job="">
          <h1>{FAKE_JOB.title}</h1>
          <p>{FAKE_JOB.intro}</p>
          <ol style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 10 }}>
            {fakeJobPoints().map((p, i) => <li key={i}>{inline(p, `p${i}`)}</li>)}
          </ol>
          <p style={{ margin: 0, padding: "12px 16px", borderRadius: 14, background: "var(--pink)", color: "var(--purple)", fontWeight: 600 }}>{FAKE_JOB.footer}</p>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
