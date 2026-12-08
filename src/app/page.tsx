// RR-436 · the public home page, in the order the owner's command gives (adopted from Saniha's demo, with true content):
// hero · stat strip · services · Zesty jobs · how it works · category chips · live job market · about · final call to action.
// Design: docs/rr-436-design-plan.md — one bold device (the logo's double slash at 45°, in the hero), one orchestrated moment
// (the hero's page-load reveal along that slash), everything else calm. Every text comes from src/lib/rr436-text.ts (word for
// word from docs/rr-436-command.md, the demo's wording or the Content Pack); the stat strip ONLY through visibleStats() (an item
// switched off in src/lib/site-settings.ts never renders); the licence switch decides the "where we recruit" line.
// Never from the demo: its numbers, its contact details, its social icons.
// Jobs come ONLY through src/lib/public-jobs.ts (published + not past the closing date); the radar only as counted numbers
// through src/lib/public-worldwide.ts (scripts/gates/radar-isolation-gate.mts).
import type { Metadata } from "next";
import { CATEGORY_ICON, Icon } from "@/components/site/Icon";
import { LiveMarket } from "@/components/site/LiveMarket";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { CATEGORIES, NAMES } from "@/lib/forms-text";
import { ALL_COUNTRIES, jobCountries } from "@/lib/job-country";
import { shortDate } from "@/lib/job-text";
import { countPublicJobs, getPublicJobs, readPublicJobs, type PublicJob } from "@/lib/public-jobs";
import { readWorkerNumbers } from "@/lib/public-stats";
import { readWorldwide } from "@/lib/public-worldwide";
import { ABOUT, CHIPS_HEADING, CTA, HERO, HOME_NEW, HOW, SERVICES, SERVICES_HEADING, SERVICES_SUB, WHATSAPP } from "@/lib/rr436-text";
import { LICENCE, visibleStats } from "@/lib/site-settings";
import { FOUNDER_LINKEDIN, whatsappLink } from "@/lib/site";
import { WORLDWIDE } from "@/lib/supply/text";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The Zesty Solutions — Hire Smarter. Grow Faster.",
  description: "The Zesty Solutions: recruitment and HR services from Lahore. We recruit for jobs in Pakistan and remote roles worldwide. Job seekers never pay a fee.",
};

function JobRow({ job }: { job: PublicJob }) {
  return (
    <li className="jobrow" data-job="published">
      <div style={{ minWidth: 0 }}>
        <h3><a href={`/jobs/${job.id}`}>{job.title}</a></h3>
        <div className="meta">
          <span><Icon name="briefcase" size={16} />{job.employer}</span>
          <span><Icon name="pin" size={16} />{job.location}</span>
          <span className="tag">{job.category}</span>
        </div>
      </div>
      <div className="side">
        <span className="closes">{job.workMode}, closes {shortDate(job.closingDate)}</span>
        <a href={`/jobs/${job.id}`} className="btn btn-zest">{HOME_NEW.viewJob}</a>
      </div>
    </li>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string; country?: string; category?: string }> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const country = typeof sp.country === "string" ? sp.country.slice(0, 40) : "";
  const category = typeof sp.category === "string" && (CATEGORIES as readonly string[]).includes(sp.category) ? sp.category : "";
  const [{ jobs: all, source }, openJobs, ww, workers] = await Promise.all([readPublicJobs(), countPublicJobs(), readWorldwide(), readWorkerNumbers()]);
  const published = all?.length ?? 0;
  const shown = published ? ((await getPublicJobs({ q, country, category })) ?? []) : [];
  const countryOptions = [ALL_COUNTRIES, ...jobCountries(all ?? [])];
  if (country && !countryOptions.includes(country)) countryOptions.push(country);
  const stats = visibleStats();
  const heroLines = HERO.heading.split(/(?<=\.) /); // "Hire Smarter." / "Grow Faster." / "That's Zesty."
  return (
    <>
      <SiteHeader />
      <main>
        {/* 1 · hero: the slash (the one bold device) and the one page-load moment */}
        <section className="hero" aria-labelledby="hero-h">
          <div className="wrap hero-in">
            <div className="hero-copy">
              <h1 id="hero-h">{heroLines.map((l) => <span key={l}>{l}</span>)}</h1>
              <div className="after" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <p className="hero-sub">{HERO.subLine}</p>
                {!LICENCE.on ? <p className="lead" data-where="">{ABOUT.where}</p> : null}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                  <a href="/request-talent" className="btn btn-zest">{HERO.findTalent}</a>
                  <a href="/#jobs" className="btn btn-ghost">{HERO.findJob}</a>
                </div>
              </div>
            </div>
            <figure className="hero-fig">
              <span className="slash" aria-hidden="true" />
              <span className="slash slash-2" aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/hero-1200.webp" alt="The same young professional before and after finding a job" width={1200} height={675} fetchPriority="high" />
            </figure>
          </div>
        </section>

        {/* 2 · stat strip: only the items switched on in src/lib/site-settings.ts */}
        <section className="statband" aria-label="What we promise">
          <div className="wrap">
            <ul data-stats="">
              {stats.map((s) => (
                <li key={s.id} data-stat={s.id}>
                  <span className="slash-mark" aria-hidden="true" />
                  <span className="s">{s.label}{s.note ? <span className="n">{s.note}</span> : null}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3 · services */}
        <section id="services" aria-labelledby="services-h" className="wrap sec" style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <h2 id="services-h" className="h2">{SERVICES_HEADING}</h2>
            <p className="lead">{SERVICES_SUB}</p>
          </div>
          <ul className="svc">
            {SERVICES.map((sv) => (
              <li key={sv.title} className="cut" data-service={sv.title}>
                <span className="icon-box" style={{ width: 40, height: 40 }}><Icon name={sv.icon} size={28} /></span>
                <h3>{sv.title}</h3>
                <p>{sv.text}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* 4 · Zesty jobs (published, newest first) */}
        <section id="jobs" data-jobs-source={source} aria-labelledby="jobs-h" className="jobs-sec">
          <div className="wrap sec" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 20, alignItems: "flex-end", justifyContent: "space-between" }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <h2 id="jobs-h" className="h2">{WORLDWIDE.zestyName}</h2>
                {openJobs > 0 ? <span className="pill" data-open-jobs={openJobs} style={{ background: "#FFFFFF", alignSelf: "flex-start" }}>{openJobs} open {openJobs === 1 ? "job" : "jobs"}</span> : null}
                <p className="measure" style={{ margin: 0, color: "var(--ink2)" }}>Every job is confirmed with the employer before it is posted, and comes down on its closing date.</p>
              </div>
              <form role="search" action="/#jobs" method="get" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {category ? <input type="hidden" name="category" value={category} /> : null}
                <label htmlFor="q" className="sr">Search jobs</label><input id="q" name="q" defaultValue={q} type="search" placeholder="Role, skill or city" style={{ height: 48, padding: "0 16px", border: "1.5px solid #D9C2DC", borderRadius: 10, font: "inherit", width: 230, maxWidth: "100%", background: "#fff" }} />
                <label htmlFor="country" className="sr">Country</label><select id="country" name="country" defaultValue={country || ALL_COUNTRIES} style={{ height: 48, padding: "0 12px", border: "1.5px solid #D9C2DC", borderRadius: 10, font: "inherit", background: "#fff", maxWidth: "100%" }}>{countryOptions.map((c) => <option key={c}>{c}</option>)}</select>
                <button type="submit" className="btn btn-dark">Search</button>
              </form>
            </div>
            {category ? <p style={{ margin: 0, fontWeight: 600 }} data-category-filter={category}>{category}: <a href="/#jobs">{HOME_NEW.allJobs}</a></p> : null}
            {published === 0 ? (
              <p className="card" style={{ margin: 0, padding: 24, color: "var(--ink2)" }} data-no-jobs="">{HOME_NEW.noJobs} <a href="/apply">{NAMES.sendCv}</a></p>
            ) : shown.length ? (
              <ul className="jobrows">{shown.map((job) => <JobRow key={job.id} job={job} />)}</ul>
            ) : category ? (
              <p style={{ margin: 0, color: "var(--ink2)" }}>{HOME_NEW.noMatch} <a href={`/jobs-worldwide?category=${encodeURIComponent(category)}`}>{HOME_NEW.seeWorldwide}</a></p>
            ) : (
              <p style={{ margin: 0, color: "var(--ink2)" }}>No open job matches that search right now.</p>
            )}
            <a href="/jobs-worldwide" data-worldwide-teaser="" style={{ display: "flex", flexWrap: "wrap", gap: "12px 24px", alignItems: "center", justifyContent: "space-between", textDecoration: "none", color: "var(--ink)", paddingTop: 8 }}>
              <span style={{ display: "flex", flexDirection: "column", gap: 6, flex: "1 1 320px", minWidth: 0 }}><span className="disp" style={{ fontSize: 24, fontWeight: 800 }}>{WORLDWIDE.name}{ww ? `: ${ww.numbers.openings.toLocaleString("en-US")} openings` : ""}</span><span className="measure" style={{ fontSize: 15, color: "var(--ink2)" }}>{WORLDWIDE.label}</span></span>
              <span className="btn btn-ghost">{WORLDWIDE.name}</span>
            </a>
          </div>
        </section>

        {/* 5 · how it works: two numbered tracks (a real sequence) */}
        <section id="how" aria-labelledby="how-h" className="wrap sec" style={{ display: "flex", flexDirection: "column", gap: 36 }}>
          <h2 id="how-h" className="h2">{HOW.heading}</h2>
          <div className="tracks">
            <div id="employers" className="track" data-track="employers">
              <h3 style={{ margin: 0, fontSize: 27 }}>{HOW.employers.title}</h3>
              <ol>{HOW.employers.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              <p className="track-note">{HOW.employers.note}</p>
              <a href="/request-talent" className="btn btn-zest" style={{ alignSelf: "flex-start" }}>{NAMES.requestTalent}</a>
            </div>
            <div className="track track-b" data-track="seekers">
              <h3 style={{ margin: 0, fontSize: 27 }}>{HOW.seekers.title}</h3>
              <ol>{HOW.seekers.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              <p className="track-note">{HOW.seekers.note}</p>
              <a href="/apply" className="btn btn-dark" style={{ alignSelf: "flex-start" }}>{NAMES.sendCv}</a>
            </div>
          </div>
        </section>

        {/* 6 · category chips → filtered Zesty jobs */}
        <section aria-labelledby="chips-h" className="wrap" style={{ paddingBottom: 32, display: "flex", flexDirection: "column", gap: 18 }}>
          <h2 id="chips-h" style={{ margin: 0, fontSize: 27 }}>{CHIPS_HEADING}</h2>
          <nav className="chips" aria-label={CHIPS_HEADING}>
            {CATEGORIES.map((c) => (
              <a key={c} className="chip-cat" href={`/?category=${encodeURIComponent(c)}#jobs`} aria-current={c === category ? "true" : undefined} data-chip={c}>
                <Icon name={CATEGORY_ICON[c] ?? "dots"} size={18} />{c}
              </a>
            ))}
          </nav>
        </section>

        {/* 7 · live job market (RR-433, restyled) */}
        <LiveMarket market={ww?.numbers ?? null} workers={workers} />

        {/* 8 · about */}
        <section id="about" aria-labelledby="about-h" className="wrap sec">
          <div className="about">
            <figure className="about-photo" data-founder-photo="photo" style={{ margin: 0, display: "flex", flexDirection: "column", gap: 14 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/saniha-nadeem-640.jpg" alt={`${ABOUT.founderName}, ${ABOUT.founderTitle}`} width={640} height={700} loading="lazy" />
              <figcaption style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" className="disp" style={{ fontWeight: 800, fontSize: 21, color: "var(--ink)", textDecoration: "none" }}>{ABOUT.founderName}</a>
                <span style={{ color: "var(--ink2)" }}>{ABOUT.founderTitle}</span>
              </figcaption>
            </figure>
            <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
              <h2 id="about-h" className="h2">{ABOUT.heading}</h2>
              <ul className="points">
                {ABOUT.points.map((p) => (
                  <li key={p.title}><span className="slash-mark" aria-hidden="true" /><span><strong style={{ color: "var(--ink)" }}>{p.title}:</strong> {p.text}</span></li>
                ))}
              </ul>
              {!LICENCE.on ? <p className="lead" data-where="about" style={{ color: "var(--purple)", fontWeight: 600 }}>{ABOUT.where}</p> : null}
            </div>
          </div>
        </section>

        {/* 9 · final call to action: the plum band, its corner cut at the slash angle */}
        <section className="cta cut-tl" aria-labelledby="cta-h">
          <div className="wrap sec" style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <h2 id="cta-h" className="h2">{CTA.heading}</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              <a href="/request-talent" className="btn btn-white">{NAMES.requestTalent}</a>
              <a href={whatsappLink(WHATSAPP.greeting)} target="_blank" rel="noopener noreferrer" className="btn btn-zest" data-cta-whatsapp=""><Icon name="chat" size={18} />{CTA.whatsapp}</a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
