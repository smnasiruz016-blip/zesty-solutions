// RR-432 · /privacy: the owner-approved privacy notice (Content Pack §3), rendered from src/lib/privacy-text.ts word for word. The
// only additions are links on words already there: the email address, and the "Delete my data" link.
import type { Metadata } from "next";
import { Fragment } from "react";
import "../forms.css";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { PRIVACY_MARKDOWN } from "@/lib/privacy-text";
import { CONTACT_EMAIL } from "@/lib/site";
import { DEPLOY_DATE } from "@/lib/deploy-date";

export const metadata: Metadata = { title: "Privacy notice — The Zesty Solutions", alternates: { canonical: "/privacy" } };

// **bold**, *italic*, the email address and "Delete my data" as links; everything else is plain text
function inline(s: string, key: string): React.ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|hiring@thezestysolutions\.com|"Delete my data")/g).filter(Boolean).map((part, i) => {
    const k = `${key}-${i}`;
    if (part.startsWith("**")) return <strong key={k}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*")) return <em key={k}>{part.slice(1, -1)}</em>;
    if (part === CONTACT_EMAIL) return <a key={k} href={`mailto:${CONTACT_EMAIL}`}>{part}</a>;
    if (part === '"Delete my data"') return <Fragment key={k}>&quot;<a href="/my-application">Delete my data</a>&quot;</Fragment>;
    return <Fragment key={k}>{part}</Fragment>;
  });
}

export default function PrivacyPage() {
  // RR-436: "[deploy date]" is filled with the day this version was built and deployed (src/lib/deploy-date.ts)
  const [title, updated, ...rest] = PRIVACY_MARKDOWN.replace("[deploy date]", DEPLOY_DATE).split("\n");
  const blocks = rest.join("\n").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      <SiteHeader />
      <main className="wrap zf-page">
        <article className="card zf-doc" data-privacy-notice="">
          <h1>{title.replace(/^\*\*|\*\*$/g, "")}</h1>
          <p>{inline(updated, "u")}</p>
          {blocks.map((b, i) => {
            const lines = b.split("\n");
            const items = lines.filter((l) => l.startsWith("- "));
            const head = lines.filter((l) => !l.startsWith("- "));
            return (
              <Fragment key={i}>
                {head.length ? <p>{inline(head.join(" "), `p${i}`)}</p> : null}
                {items.length ? <ul>{items.map((l, j) => <li key={j}>{inline(l.slice(2), `l${i}-${j}`)}</li>)}</ul> : null}
              </Fragment>
            );
          })}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
