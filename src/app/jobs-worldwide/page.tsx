// RR-433 · "Jobs worldwide": the radar's open openings, clearly labelled as the companies' own jobs (owner decision 5 Dec 2026).
// Each opening shows ONLY its title, company, city/country, category and the link-out button (the company's own link, new tab)
// — never a copied description. Read only through src/lib/public-worldwide.ts. Never indexed (metadata here + X-Robots-Tag in
// next.config.ts) and never in the sitemap: scripts/gates/radar-isolation-gate.mts. Updates with the radar every morning;
// an opening gone from the company's board disappears the same day.
import type { Metadata } from "next";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { css } from "@/lib/css";
import { CATEGORIES } from "@/lib/forms-text";
import { readWorldwide } from "@/lib/public-worldwide";
import { WORLDWIDE } from "@/lib/supply/text";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `${WORLDWIDE.name} — The Zesty Solutions`, robots: { index: false, follow: true } };

const PER_PAGE = 50;
const ALL = "All";

export default async function JobsWorldwide({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (k: string) => { const x = sp[k]; return (Array.isArray(x) ? x[0] : x) ?? ""; };
  const category = (CATEGORIES as readonly string[]).includes(one("category")) ? one("category") : "";
  const data = await readWorldwide();
  const countries = data ? [...new Set(data.openings.map((o) => o.country).filter((c) => c && c !== "unknown"))].sort((a, b) => (a === "Remote" ? 1 : b === "Remote" ? -1 : a.localeCompare(b))) : [];
  const country = countries.includes(one("country")) ? one("country") : "";
  const shown = (data?.openings ?? []).filter((o) => (!category || o.category === category) && (!country || o.country === country));
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const page = Math.min(Math.max(1, Number.parseInt(one("page"), 10) || 1), pages);
  const slice = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const link = (p: number) => `/jobs-worldwide?${new URLSearchParams(Object.entries({ category, country, page: p > 1 ? String(p) : "" }).filter(([, x]) => x)).toString()}`;
  return (
    <>
      <SiteHeader />
      <main className="wrap" data-worldwide="" style={css("padding-top:24px;padding-bottom:64px;display:flex;flex-direction:column;gap:22px")}>
        <div style={css("display:flex;flex-direction:column;gap:12px")}>
          <h1 style={css("margin:0;font-size:46px;line-height:1.05")}>{WORLDWIDE.name}</h1>
          <p data-worldwide-label="" style={css("margin:0;padding:14px 18px;background:#F4ECFA;border-left:5px solid #C717A2;border-radius:0 14px 14px 0;font-size:16px;line-height:1.55;color:var(--ink)")}>{WORLDWIDE.label}</p>
          <p style={css("margin:0;font-size:15px;color:var(--muted)")}><a href="/#jobs">{WORLDWIDE.zestyName}</a> · {WORLDWIDE.name}</p>
        </div>
        <form method="get" action="/jobs-worldwide" style={css("display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end")}>
          <label style={css("display:flex;flex-direction:column;gap:4px;font-size:14px;font-weight:600")}>Category
            <select name="category" defaultValue={category} style={css("height:48px;padding:0 12px;border:1.5px solid #E4C3DF;border-radius:14px;font:inherit;font-weight:400;background:#fff;max-width:100%")}><option value="">{ALL}</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label style={css("display:flex;flex-direction:column;gap:4px;font-size:14px;font-weight:600")}>Country
            <select name="country" defaultValue={country} style={css("height:48px;padding:0 12px;border:1.5px solid #E4C3DF;border-radius:14px;font:inherit;font-weight:400;background:#fff;max-width:100%")}><option value="">{ALL}</option>{countries.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <button type="submit" className="btn" style={css("border:0;background:var(--ink);color:#fff;font:inherit;font-weight:600")}>Show</button>
        </form>
        {data ? <p data-worldwide-count={shown.length} style={css("margin:0;color:var(--muted)")}>{shown.length.toLocaleString("en-US")} openings{pages > 1 ? ` · page ${page} of ${pages}` : ""}</p> : <p style={css("margin:0;color:var(--muted)")}>The list is not available right now.</p>}
        <ul style={css("margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:10px")}>
          {slice.map((o, i) => (
            <li key={`${o.url}-${i}`} className="card ww-row" data-opening="">
              <div style={css("display:flex;flex-direction:column;gap:6px;min-width:0")}>
                <h2 style={css("margin:0;font-size:19px;line-height:1.3;overflow-wrap:anywhere")}>{o.title}</h2>
                <p style={css("margin:0;color:var(--ink2);font-size:15px;overflow-wrap:anywhere")}>{o.company}{o.place ? ` · ${o.place}` : ""}{o.country && o.country !== "unknown" && !o.place.includes(o.country) ? ` · ${o.country}` : ""}</p>
                <span className="tag" style={css("align-self:flex-start;background:#FCEFF9;color:#4D0B6F")}>{o.category}</span>
              </div>
              <a href={o.url} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-zest">{WORLDWIDE.button}</a>
            </li>
          ))}
        </ul>
        {pages > 1 ? (
          <nav aria-label="Pages" style={css("display:flex;gap:8px;flex-wrap:wrap")}>
            {page > 1 ? <a className="btn btn-ghost" href={link(page - 1)}>← Previous</a> : null}
            {page < pages ? <a className="btn btn-ghost" href={link(page + 1)}>Next →</a> : null}
          </nav>
        ) : null}
        <p data-worldwide-under="" style={css("margin:8px 0 0;font-size:18px;font-weight:600")}><a href="/apply">{WORLDWIDE.under}</a></p>
      </main>
      <SiteFooter />
    </>
  );
}
