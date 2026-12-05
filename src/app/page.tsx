// The public home page of The Zesty Solutions: the owner-approved promo layout (C:\Projects\zesty-promo\index.html), with the
// name, tagline, services, founder section, contact details and violet/green brand of Zesty_Content_2026-12-04.md (RR-431b).
// Changes from the concept (RR-431): the concept banner is gone; the CV form said "Coming soon" with the email (RR-432: it is now
// the real form at /apply, and "Request talent" at /request-talent; the AlmiWorld family bar is on top); the
// sample job cards stay labelled "Sample listing" until a real, employer-confirmed job is published; the [bracket] details come
// from src/lib/site.ts and stay visible as brackets until the owner sends the real ones.
// This page reads jobs ONLY through getPublicJobs() (published + not past the closing date). It never reads the radar.
import type { Metadata } from "next";
import { AlmiWorldBar } from "@/components/almiworld/AlmiWorldBar";
import { SiteFooter } from "@/components/site/SiteFooter";
import { css } from "@/lib/css";
import { APPLY, NAMES } from "@/lib/forms-text";
import { ALL_COUNTRIES, jobCountries } from "@/lib/job-country";
import { countPublicJobs, getPublicJobs, readPublicJobs, type PublicJob } from "@/lib/public-jobs";
import { readWorkerNumbers } from "@/lib/public-stats";
import { readWorldwide } from "@/lib/public-worldwide";
import { WORLDWIDE } from "@/lib/supply/text";
import { LiveMarket } from "@/components/site/LiveMarket";
import { COMPANY_NAME, FOUNDER_LINKEDIN, FOUNDER_NAME, FOUNDER_TITLE, OEP_LICENCE } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "The Zesty Solutions — Top Talent, Zero Hassle",
  description: "The Zesty Solutions connects top tech talent from Pakistan with employers worldwide: remote hiring, staff augmentation and onsite placements. Applicants never pay a fee.",
};

// Zesty_Content_2026-12-04.md — the four service cards, word for word
const SERVICES = [
  { title: "Talent Acquisition", text: "Screened engineers, data and AI specialists for your open roles.", accent: "#6D28D9" },
  { title: "Startup Hiring", text: "Your first key hires, found fast and fitted to how startups work.", accent: "#22C55E" },
  { title: "Team Scaling", text: "Staff augmentation when you need a team, not just one hire.", accent: "#5B21B6" },
  { title: "Global Talent", text: "Remote professionals from Pakistan for MENA and US companies.", accent: "#16A34A" },
];

const ACCENTS = ["#6D28D9", "#5B21B6", "#22C55E"];

function JobCard({ job }: { job: PublicJob }) {
  const accent = ACCENTS[job.id.charCodeAt(job.id.length - 1) % ACCENTS.length];
  const closes = job.closingDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <article className="card" data-job="published" style={{ ...css("padding:24px;display:flex;flex-direction:column;gap:14px"), borderTop: `5px solid ${accent}` }}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#DCFCE7;color:#166534;padding:4px 10px;font-size:12px")}>Closes {closes}</span><span style={css("font-size:13px;color:var(--muted)")}>{job.workMode}</span></div>
      <h3 style={css("margin:0;font-size:21px")}>{job.title}</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>{job.employer} · {job.location}</p>
      {job.skills.length > 0 && <div style={css("display:flex;flex-wrap:wrap;gap:6px")}>{job.skills.map((s) => <span key={s} className="tag">{s}</span>)}</div>}
      <a href={`/apply?job=${encodeURIComponent(job.id)}`} className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
    </article>
  );
}

function SampleJobs() {
  return (
    <>
      <article className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:14px;border-top:5px solid #6D28D9")}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#F3EEFF;color:#5B21B6;padding:4px 10px;font-size:12px")}>Sample listing</span><span style={css("font-size:13px;color:var(--muted)")}>On-site</span></div>
      <h3 style={css("margin:0;font-size:21px")}>Senior React Developer</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>[Employer] · Lahore, Pakistan</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:6px")}><span className="tag">React</span><span className="tag">TypeScript</span><span className="tag">4+ years</span></div>
      <a href="/apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
      </article>
      <article className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:14px;border-top:5px solid #5B21B6")}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#F3EEFF;color:#5B21B6;padding:4px 10px;font-size:12px")}>Sample listing</span><span style={css("font-size:13px;color:var(--muted)")}>Visa sponsored</span></div>
      <h3 style={css("margin:0;font-size:21px")}>QA Automation Engineer</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>[Employer] · Dubai, UAE</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:6px")}><span className="tag">Selenium</span><span className="tag">Cypress</span><span className="tag">3+ years</span></div>
      <a href="/apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
      </article>
      <article className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:14px;border-top:5px solid #22C55E")}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#F3EEFF;color:#5B21B6;padding:4px 10px;font-size:12px")}>Sample listing</span><span style={css("font-size:13px;color:var(--muted)")}>Remote</span></div>
      <h3 style={css("margin:0;font-size:21px")}>Cloud / DevOps Engineer</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>[Employer] · Remote (EU time zone)</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:6px")}><span className="tag">AWS</span><span className="tag">Kubernetes</span><span className="tag">5+ years</span></div>
      <a href="/apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
      </article>
    </>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string; country?: string }> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const country = typeof sp.country === "string" ? sp.country.slice(0, 40) : "";
  const [{ jobs: all, source }, openJobs, ww, workers] = await Promise.all([readPublicJobs(), countPublicJobs(), readWorldwide(), readWorkerNumbers()]);
  const published = all?.length ?? 0;
  const shown = published ? ((await getPublicJobs({ q, country })) ?? []) : [];
  // RR-432a (8b): every country that has a published job, never a fixed short list (src/lib/job-country.ts)
  const countryOptions = [ALL_COUNTRIES, ...jobCountries(all ?? [])];
  if (country && !countryOptions.includes(country)) countryOptions.push(country);
  return (
    <>
      <AlmiWorldBar />
      <header className="wrap" style={css("padding-top:18px;padding-bottom:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between")}>
      <a href="/" aria-label="The Zesty Solutions home" style={css("display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--ink)")}>
      <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#6D28D9"/><circle cx="24" cy="24" r="16" fill="#A78BFA"/><g stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round"><path d="M24 8v32M8 24h32M12.7 12.7l22.6 22.6M35.3 12.7 12.7 35.3"/></g><circle cx="24" cy="24" r="4" fill="#FFFFFF"/><path d="M30 4c4 0 8 2 9 6-4 0-8-2-9-6Z" fill="#4ADE80"/></svg>
      <span style={css("display:flex;flex-direction:column;line-height:1.1")}><span className="disp" style={css("font-weight:700;font-size:20px")}>The Zesty <span style={css("color:var(--zest-d)")}>Solutions</span></span><span style={css("font-size:12px;color:var(--muted)")}>IT recruitment · An AlmiWorld partner agency</span></span>
      </a>
      <nav aria-label="Main" style={css("display:flex;flex-wrap:wrap;gap:4px;align-items:center")}>
      <a href="#services" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>Services</a>
      <a href="#jobs" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>Jobs</a>
      <a href="/jobs-worldwide" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>{WORLDWIDE.name}</a>
      <a href="#how" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>How it works</a>
      <a href="#employers" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>For employers</a>
      <a href="#about" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>About</a>
      <a href="#apply" className="btn btn-zest" style={css("margin-left:6px")}>Drop your CV</a>
      </nav>
      </header>

      <section style={css("position:relative;overflow:hidden")}>
      <div className="blob" style={css("width:520px;height:520px;background:#EDE9FE;right:-120px;top:-80px")}></div>
      <div className="blob" style={css("width:260px;height:260px;background:#DCFCE7;left:-80px;bottom:-60px")}></div>
      <div className="wrap sec" style={css("position:relative;z-index:1;padding-top:40px;padding-bottom:72px;display:flex;flex-wrap:wrap;gap:48px;align-items:center")}>
      <div style={css("flex:1 1 460px;min-width:0;display:flex;flex-direction:column;gap:20px")}>
      <span className="pill" style={css("align-self:flex-start;background:#fff;border:1px solid var(--line)")}><span style={css("width:8px;height:8px;border-radius:50%;background:#3BB273")}></span>Licensed IT recruitment · Pakistan and abroad</span>
      <h1 style={css("margin:0;font-size:62px;line-height:1.02;letter-spacing:-0.03em")}>Top Talent, Zero Hassle.<br /><span style={css("background:linear-gradient(transparent 62%,#BBF7D0 62%);padding:0 4px")}>That&apos;s Zesty.</span></h1>
      <p style={css("margin:0;font-size:19px;line-height:1.55;color:var(--ink2);max-width:540px")}>We connect top tech talent from Pakistan with employers worldwide, through remote hiring, staff augmentation and onsite placements.</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:12px")}><a href="#jobs" className="btn btn-zest">Browse open jobs →</a><a href="#apply" className="btn btn-ghost">Drop your CV</a></div>
      <ul style={css("margin:4px 0 0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px 22px;font-size:14px;color:var(--ink2)")}>
      <li style={css("display:flex;gap:8px;align-items:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Applicants never pay a fee</li>
      <li style={css("display:flex;gap:8px;align-items:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Verified employers only</li>
      <li style={css("display:flex;gap:8px;align-items:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Delete your CV any time</li>
      </ul>
      </div>
      <div style={css("flex:1 1 500px;min-width:0;position:relative;padding:24px 0")}>
      <img src="/images/hero.jpg" alt="The same young professional before and after finding a job" style={css("width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:26px;box-shadow:0 30px 70px rgba(20,17,43,.22);border:6px solid #fff")} />
      <div className="card float hide-sm" style={css("position:absolute;left:-18px;bottom:-8px;padding:14px 16px;display:flex;gap:12px;align-items:center;box-shadow:0 14px 30px rgba(20,17,43,.16)")}>
      <span style={css("width:40px;height:40px;border-radius:12px;background:#DCFCE7;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></span>
      <span style={css("display:flex;flex-direction:column")}><span style={css("font-weight:700;font-size:14px")}>Offer accepted</span><span style={css("font-size:12px;color:var(--muted)")}>Illustration</span></span>
      </div>
      <div className="card float2 hide-sm" style={css("position:absolute;right:-14px;top:0;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 14px 30px rgba(20,17,43,.16)")}>
      <span style={css("width:36px;height:36px;border-radius:50%;background:var(--zest);color:#FFFFFF;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
      <span style={css("display:flex;flex-direction:column")}><span style={css("font-weight:700;font-size:14px")}>Recruiter call booked</span><span style={css("font-size:12px;color:var(--muted)")}>Illustration</span></span>
      </div>
      </div>
      </div>
      </section>

      <div aria-hidden="true" style={css("background:var(--ink);overflow:hidden;padding:14px 0")}>
      <div className="marquee" style={css("color:#EDEAF7;font-weight:600;font-size:15px")}>
      <span>React</span><span style={css("color:#6D28D9")}>✦</span><span>Node.js</span><span style={css("color:#4ADE80")}>✦</span><span>Python</span><span style={css("color:#6D28D9")}>✦</span><span>Java</span><span style={css("color:#4ADE80")}>✦</span><span>.NET</span><span style={css("color:#6D28D9")}>✦</span><span>Flutter</span><span style={css("color:#4ADE80")}>✦</span><span>QA Automation</span><span style={css("color:#6D28D9")}>✦</span><span>DevOps</span><span style={css("color:#4ADE80")}>✦</span><span>AWS</span><span style={css("color:#6D28D9")}>✦</span><span>Data Engineering</span><span style={css("color:#4ADE80")}>✦</span><span>UI/UX</span><span style={css("color:#6D28D9")}>✦</span><span>Cybersecurity</span><span style={css("color:#4ADE80")}>✦</span>
      <span>React</span><span style={css("color:#6D28D9")}>✦</span><span>Node.js</span><span style={css("color:#4ADE80")}>✦</span><span>Python</span><span style={css("color:#6D28D9")}>✦</span><span>Java</span><span style={css("color:#4ADE80")}>✦</span><span>.NET</span><span style={css("color:#6D28D9")}>✦</span><span>Flutter</span><span style={css("color:#4ADE80")}>✦</span><span>QA Automation</span><span style={css("color:#6D28D9")}>✦</span><span>DevOps</span><span style={css("color:#4ADE80")}>✦</span><span>AWS</span><span style={css("color:#6D28D9")}>✦</span><span>Data Engineering</span><span style={css("color:#4ADE80")}>✦</span><span>UI/UX</span><span style={css("color:#6D28D9")}>✦</span><span>Cybersecurity</span><span style={css("color:#4ADE80")}>✦</span>
      </div>
      </div>

      <section aria-label="Trust" className="wrap sec" style={css("padding-top:48px;padding-bottom:16px")}>
      <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px")}>
      <div className="card" style={css("padding:22px;display:flex;gap:14px;align-items:flex-start")}><span style={css("flex:none;width:44px;height:44px;border-radius:12px;background:#EEE9FF;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5B21B6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg></span><span style={css("display:flex;flex-direction:column;gap:4px")}><span style={css("font-weight:700")}>Licensed for overseas placement</span><span style={css("font-size:14px;color:var(--muted)")}>OEP Licence No. {OEP_LICENCE}, Bureau of Emigration &amp; Overseas Employment</span></span></div>
      <div className="card" style={css("padding:22px;display:flex;gap:14px;align-items:flex-start")}><span style={css("flex:none;width:44px;height:44px;border-radius:12px;background:var(--soft);display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5B21B6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6 18.4 18.4"/></svg></span><span style={css("display:flex;flex-direction:column;gap:4px")}><span style={css("font-weight:700")}>No fee to apply. Ever.</span><span style={css("font-size:14px;color:var(--muted)")}>Employers pay for our service, not job seekers.</span></span></div>
      <div className="card" style={css("padding:22px;display:flex;gap:14px;align-items:flex-start")}><span style={css("flex:none;width:44px;height:44px;border-radius:12px;background:#DCFCE7;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><span style={css("display:flex;flex-direction:column;gap:4px")}><span style={css("font-weight:700")}>Your CV, your choice</span><span style={css("font-size:14px;color:var(--muted)")}>Kept 6 months (12 in our talent pool), then deleted.</span></span></div>
      </div>
      </section>

      <section id="services" aria-labelledby="services-h" className="wrap sec" style={css("padding-top:64px;padding-bottom:8px;display:flex;flex-direction:column;gap:26px")}>
      <h2 id="services-h" style={css("margin:0;font-size:40px")}>What we do</h2>
      <ul style={css("margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px")}>
      {SERVICES.map((sv) => (
        <li key={sv.title} className="card" data-service={sv.title} style={{ ...css("padding:24px;display:flex;flex-direction:column;gap:10px"), borderTop: `5px solid ${sv.accent}` }}>
        <h3 style={css("margin:0;font-size:20px")}>{sv.title}</h3>
        <p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.55")}>{sv.text}</p>
        </li>
      ))}
      </ul>
      </section>

      <section id="jobs" data-jobs-source={source} className="wrap sec" style={css("padding-top:64px;padding-bottom:24px;display:flex;flex-direction:column;gap:26px")}>
      <div style={css("display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between")}>
      <div style={css("display:flex;flex-direction:column;gap:8px")}><h2 style={css("margin:0;font-size:40px")}>{WORLDWIDE.zestyName}</h2>{openJobs > 0 ? <span className="pill" data-open-jobs={openJobs} style={css("align-self:flex-start;background:#DCFCE7;color:#166534")}>{openJobs} open {openJobs === 1 ? "job" : "jobs"}</span> : null}<p style={css("margin:0;color:var(--muted);font-size:16px")}>Every job is confirmed with the employer before it is posted, and comes down on its closing date.</p></div>
      <form role="search" action="/#jobs" method="get" style={css("display:flex;flex-wrap:wrap;gap:8px")}>
      <label htmlFor="q" className="sr">Search jobs</label><input id="q" name="q" defaultValue={q} type="search" placeholder="Role, skill or city" style={css("height:48px;padding:0 16px;border:1.5px solid #D4CCE6;border-radius:14px;font:inherit;width:240px;background:#fff")} />
      <label htmlFor="country" className="sr">Country</label><select id="country" name="country" defaultValue={country || ALL_COUNTRIES} style={css("height:48px;padding:0 12px;border:1.5px solid #D4CCE6;border-radius:14px;font:inherit;background:#fff")}>{countryOptions.map((c) => <option key={c}>{c}</option>)}</select>
      <button type="submit" className="btn" style={css("border:0;background:var(--ink);color:#fff;font:inherit;font-weight:600")}>Search</button>
      </form>
      </div>
      <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px")}>
      {published === 0 ? <SampleJobs /> : shown.length ? shown.map((job) => <JobCard key={job.id} job={job} />) : <p style={css("margin:0;color:var(--muted)")}>No open job matches that search right now.</p>}
      </div>
      </section>

      <section aria-label={WORLDWIDE.name} className="wrap" style={css("padding-top:8px")}>
      <a href="/jobs-worldwide" className="card" data-worldwide-teaser="" style={css("padding:22px 24px;display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between;text-decoration:none;color:var(--ink);background:linear-gradient(120deg,#F3EEFF,#F0FDF4)")}>
      <span style={css("display:flex;flex-direction:column;gap:6px;flex:1 1 320px;min-width:0")}><span className="disp" style={css("font-size:24px;font-weight:700")}>{WORLDWIDE.name}{ww ? ` · ${ww.numbers.openings.toLocaleString("en-US")}` : ""}</span><span style={css("font-size:15px;color:var(--ink2);line-height:1.5")}>{WORLDWIDE.label}</span></span>
      <span className="btn btn-zest">{WORLDWIDE.name} →</span>
      </a>
      </section>

      <LiveMarket market={ww?.numbers ?? null} workers={workers} />

      <section id="how" className="wrap sec" style={css("padding-top:72px;padding-bottom:64px;display:flex;flex-direction:column;gap:28px")}>
      <h2 style={css("margin:0;font-size:40px")}>How it works</h2>
      <ol style={css("margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px")}>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#F5F3FF;border-color:#DDD6FE")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#6D28D9;color:#FFFFFF;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>1</span><h3 style={css("margin:0;font-size:19px")}>Find a job</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>Search by role, skill or country. Every listing is confirmed with the employer.</p></li>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#F3F0FF;border-color:#E0D9FF")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#5B21B6;color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>2</span><h3 style={css("margin:0;font-size:19px")}>Apply in 2 minutes</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>Upload your CV in any format. We read it and fill the form for you.</p></li>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#F0FDF4;border-color:#BBF7D0")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#4ADE80;color:#14532D;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>3</span><h3 style={css("margin:0;font-size:19px")}>A recruiter calls you</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>If your profile fits, a real person contacts you and prepares you for the interview.</p></li>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#EEF3FA;border-color:#DCE4F0")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#14112B;color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>4</span><h3 style={css("margin:0;font-size:19px")}>Interview and offer</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>For jobs abroad, we handle the licensed emigration steps with you.</p></li>
      </ol>
      </section>

      <section style={css("background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line)")}>
      <div className="wrap sec" style={css("padding-top:72px;padding-bottom:72px;display:flex;flex-wrap:wrap;gap:48px;align-items:center")}>
      <img src="/images/story.jpg" alt="A job seeker before and after getting hired" style={css("flex:1 1 480px;min-width:0;width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:26px;box-shadow:0 24px 60px rgba(20,17,43,.18)")} />
      <div style={css("flex:1 1 400px;min-width:0;display:flex;flex-direction:column;gap:18px")}>
      <h2 style={css("margin:0;font-size:40px;line-height:1.1")}>Stop sending CVs into silence.</h2>
      <p style={css("margin:0;font-size:17px;line-height:1.6;color:var(--ink2)")}>Most online applications are never answered. Here, every CV is read by a recruiter who knows the employer and the role — and you hear back either way.</p>
      <div style={css("display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px")}>
      <div style={css("background:#FDECEA;border-radius:16px;padding:16px")}><span style={css("font-size:12px;font-weight:700;color:#8A2A1E;text-transform:uppercase;letter-spacing:.06em")}>Before</span><p style={css("margin:6px 0 0;font-size:15px;color:#3A2420")}>Hundreds of applications, no replies, no idea what went wrong.</p></div>
      <div style={css("background:#DCFCE7;border-radius:16px;padding:16px")}><span style={css("font-size:12px;font-weight:700;color:#166534;text-transform:uppercase;letter-spacing:.06em")}>After</span><p style={css("margin:6px 0 0;font-size:15px;color:#14532D")}>One application, a recruiter on your side, a job that fits.</p></div>
      </div>
      </div>
      </div>
      </section>

      <section id="employers" className="wrap sec" style={css("padding-top:80px;padding-bottom:80px;display:flex;flex-wrap:wrap;gap:36px;align-items:center")}>
      <div style={css("flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:16px")}>
      <span className="pill" style={css("align-self:flex-start;background:#EEE9FF;color:#3B2A99")}>For IT companies</span>
      <h2 style={css("margin:0;font-size:40px;line-height:1.1")}>Hiring developers? Tell us the role.</h2>
      <p style={css("margin:0;font-size:17px;line-height:1.6;color:var(--ink2)")}>We shortlist screened candidates from our talent pool and send you only the people who fit — in Pakistan, or placed with you abroad through the licensed process.</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:12px")}><a href="/request-talent" className="btn btn-zest">{NAMES.requestTalent}</a><a href="#contact" className="btn" style={css("background:var(--ink);color:#fff")}>Talk to a recruiter</a></div>
      </div>
      <div style={css("flex:1 1 560px;min-width:0;background:var(--ink);color:#EDEAF7;border-radius:28px;padding:26px;display:flex;flex-direction:column;gap:16px;box-shadow:0 30px 70px rgba(20,17,43,.25)")}>
      <div style={css("display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap")}><span className="disp" style={css("font-size:20px;font-weight:700")}>Recruiter dashboard</span><span className="pill" style={css("background:#2A2550;color:#C4B5FD;font-size:12px")}>Illustration · sample data</span></div>
      <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px")}>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px")}>
      <span style={css("font-weight:600")}>Job radar — new openings this week</span>
      <svg role="img" aria-label="Sample bar chart of new IT openings per day" viewBox="0 0 260 124" style={css("width:100%;height:auto")}>
      <g fill="#6D28D9"><rect className="bar" x="8" y="60" width="26" height="50" rx="5"/><rect className="bar" x="44" y="38" width="26" height="72" rx="5" style={css("animation-delay:.1s")}/><rect className="bar" x="80" y="70" width="26" height="40" rx="5" style={css("animation-delay:.2s")}/><rect className="bar" x="116" y="24" width="26" height="86" rx="5" style={css("animation-delay:.3s")}/><rect className="bar" x="152" y="46" width="26" height="64" rx="5" style={css("animation-delay:.4s")}/></g>
      <g fill="#4ADE80"><rect className="bar" x="188" y="16" width="26" height="94" rx="5" style={css("animation-delay:.5s")}/><rect className="bar" x="224" y="30" width="26" height="80" rx="5" style={css("animation-delay:.6s")}/></g>
      <g fill="#A9A3CC" fontSize="10" fontFamily="Inter,sans-serif"><text x="12" y="122">Mon</text><text x="49" y="122">Tue</text><text x="84" y="122">Wed</text><text x="121" y="122">Thu</text><text x="159" y="122">Fri</text><text x="193" y="122">Sat</text><text x="228" y="122">Sun</text></g>
      </svg>
      </div>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px")}>
      <span style={css("font-weight:600")}>Applicant pipeline</span>
      <div style={css("display:flex;flex-direction:column;gap:9px;font-size:13px")}>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>New</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:92%;height:100%;background:#A9A3CC;border-radius:6px")}></span></span></div>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>Shortlisted</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:58%;height:100%;background:#8C7BFF;border-radius:6px")}></span></span></div>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>Interview</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:34%;height:100%;background:#6D28D9;border-radius:6px")}></span></span></div>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>Placed</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:16%;height:100%;background:#4ADE80;border-radius:6px")}></span></span></div>
      </div>
      </div>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px")}>
      <span style={css("font-weight:600")}>Talent pool by skill</span>
      <div style={css("display:flex;align-items:center;gap:16px")}>
      <svg role="img" aria-label="Sample donut chart of talent pool by skill" viewBox="0 0 42 42" width="96" height="96"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#2E2960" strokeWidth="6"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#6D28D9" strokeWidth="6" strokeDasharray="40 60" strokeDashoffset="25"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#8C7BFF" strokeWidth="6" strokeDasharray="30 70" strokeDashoffset="85"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#4ADE80" strokeWidth="6" strokeDasharray="30 70" strokeDashoffset="55"/></svg>
      <ul style={css("margin:0;padding:0;list-style:none;font-size:13px;display:flex;flex-direction:column;gap:6px")}><li><span className="dot" style={css("background:#6D28D9")}></span>Web &amp; mobile</li><li><span className="dot" style={css("background:#8C7BFF")}></span>QA &amp; testing</li><li><span className="dot" style={css("background:#4ADE80")}></span>Cloud &amp; data</li></ul>
      </div>
      </div>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:8px")}>
      <span style={css("font-weight:600")}>Google Jobs</span>
      <span style={css("font-size:14px;color:#C9C4E6;line-height:1.5")}>Each confirmed job is published so it can appear in Google's job search, and is removed on its closing date.</span>
      </div>
      </div>
      </div>
      </section>

      <section id="about" aria-labelledby="about-h" style={css("background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line)")}>
      <div className="wrap sec" style={css("padding-top:72px;padding-bottom:72px;display:flex;flex-wrap:wrap;gap:40px;align-items:center")}>
      <div data-founder-photo="placeholder" role="img" aria-label={`Photo of ${FOUNDER_NAME} — coming soon`} style={css("flex:0 1 300px;min-width:220px;aspect-ratio:4/5;border-radius:26px;background:linear-gradient(160deg,#EDE9FE,#DCFCE7);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--muted)")}>
      <svg aria-hidden="true" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#7C6FA8" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>
      <span style={css("font-size:13px;font-weight:600")}>Photo coming soon</span>
      </div>
      <div style={css("flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:16px")}>
      <h2 id="about-h" style={css("margin:0;font-size:40px;line-height:1.1")}>About the founder</h2>
      <p className="disp" style={css("margin:0;font-size:22px;font-weight:700")}>{FOUNDER_NAME} — {FOUNDER_TITLE}</p>
      <p style={css("margin:0;font-size:17px;line-height:1.6;color:var(--ink2)")}>Saniha is a Lahore-based recruiter and HR professional who has worked in human resources and technical recruitment since 2020, including senior HR roles at technology companies. She founded {COMPANY_NAME} in March 2025 to connect top tech talent from Pakistan with companies in MENA and the US.</p>
      <blockquote style={css("margin:0;padding:16px 20px;border-left:5px solid #22C55E;background:#F0FDF4;border-radius:0 16px 16px 0;font-size:18px;line-height:1.55;color:var(--ink)")}>&ldquo;Recruitment is much more than matching CVs with job descriptions. It is about understanding business needs, recognising potential and building trust.&rdquo;</blockquote>
      <a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" className="btn btn-ghost" style={css("align-self:flex-start")}>{FOUNDER_NAME} on LinkedIn ↗</a>
      </div>
      </div>
      </section>

      <section id="apply" style={css("background:linear-gradient(135deg,#6D28D9,#7C3AED);color:#FFFFFF")}>
      <div className="wrap sec" style={css("padding-top:72px;padding-bottom:72px;display:flex;flex-wrap:wrap;gap:40px;align-items:center")}>
      <div style={css("flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:12px")}><h2 style={css("margin:0;font-size:42px;line-height:1.05")}>No job that fits yet?</h2><p style={css("margin:0;font-size:18px;line-height:1.6;color:#F5F3FF")}>Drop your CV and we will call you when a matching role opens. Free, and you can delete it any time.</p></div>
      <div data-cv="open" style={css("flex:1 1 460px;min-width:0;background:#fff;color:var(--ink);border-radius:24px;padding:26px;display:flex;flex-direction:column;gap:12px;box-shadow:0 24px 60px rgba(46,16,101,.25)")}>
      <p className="disp" style={css("margin:0;font-size:24px;font-weight:700;line-height:1.25")}>{APPLY.heading}</p>
      <p style={css("margin:0;font-size:15px;line-height:1.6;color:var(--ink2)")}>{APPLY.subLine}</p>
      <a href="/apply" className="btn btn-zest" style={css("align-self:flex-start")}>{NAMES.sendCv}</a>
      </div>
      </div>
      </section>

      <SiteFooter />
    </>
  );
}
