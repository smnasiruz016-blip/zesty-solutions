// The public home page of Zesty Solutions: the owner-approved promo (C:\Projects\zesty-promo\index.html, 4 Dec 2026), same look
// and words. Changes from the concept (RR-431): the concept banner is gone; the CV form says "Coming soon" with the email; the
// sample job cards stay labelled "Sample listing" until a real, employer-confirmed job is published; the [bracket] details come
// from src/lib/site.ts and stay visible as brackets until the owner sends the real ones.
// This page reads jobs ONLY through getPublicJobs() (published + not past the closing date). It never reads the radar.
import type { Metadata } from "next";
import { css } from "@/lib/css";
import { getPublicJobs, type PublicJob } from "@/lib/public-jobs";
import { CONTACT_EMAIL, OEP_LICENCE, OFFICE_ADDRESS, PHONE } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Zesty Solutions — IT Recruitment in Pakistan and Abroad",
  description: "Zesty Solutions: licensed IT recruitment for developers, QA, data and cloud specialists — jobs in Pakistan and abroad. Applicants never pay a fee.",
};

const ACCENTS = ["#FF7A1A", "#5B3FD9", "#7FB800"];

function JobCard({ job }: { job: PublicJob }) {
  const accent = ACCENTS[job.id.charCodeAt(job.id.length - 1) % ACCENTS.length];
  const closes = job.closingDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return (
    <article className="card" data-job="published" style={{ ...css("padding:24px;display:flex;flex-direction:column;gap:14px"), borderTop: `5px solid ${accent}` }}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#E8F7B9;color:#3D5A00;padding:4px 10px;font-size:12px")}>Closes {closes}</span><span style={css("font-size:13px;color:var(--muted)")}>{job.workMode}</span></div>
      <h3 style={css("margin:0;font-size:21px")}>{job.title}</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>{job.employer} · {job.location}</p>
      {job.skills.length > 0 && <div style={css("display:flex;flex-wrap:wrap;gap:6px")}>{job.skills.map((s) => <span key={s} className="tag">{s}</span>)}</div>}
      <a href="#apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
    </article>
  );
}

function SampleJobs() {
  return (
    <>
      <article className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:14px;border-top:5px solid #FF7A1A")}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#FFF1D6;color:#7A4B00;padding:4px 10px;font-size:12px")}>Sample listing</span><span style={css("font-size:13px;color:var(--muted)")}>On-site</span></div>
      <h3 style={css("margin:0;font-size:21px")}>Senior React Developer</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>[Employer] · Lahore, Pakistan</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:6px")}><span className="tag">React</span><span className="tag">TypeScript</span><span className="tag">4+ years</span></div>
      <a href="#apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
      </article>
      <article className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:14px;border-top:5px solid #5B3FD9")}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#FFF1D6;color:#7A4B00;padding:4px 10px;font-size:12px")}>Sample listing</span><span style={css("font-size:13px;color:var(--muted)")}>Visa sponsored</span></div>
      <h3 style={css("margin:0;font-size:21px")}>QA Automation Engineer</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>[Employer] · Dubai, UAE</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:6px")}><span className="tag">Selenium</span><span className="tag">Cypress</span><span className="tag">3+ years</span></div>
      <a href="#apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
      </article>
      <article className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:14px;border-top:5px solid #7FB800")}>
      <div style={css("display:flex;justify-content:space-between;gap:8px")}><span className="pill" style={css("background:#FFF1D6;color:#7A4B00;padding:4px 10px;font-size:12px")}>Sample listing</span><span style={css("font-size:13px;color:var(--muted)")}>Remote</span></div>
      <h3 style={css("margin:0;font-size:21px")}>Cloud / DevOps Engineer</h3><p style={css("margin:0;color:var(--muted);font-size:15px")}>[Employer] · Remote (EU time zone)</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:6px")}><span className="tag">AWS</span><span className="tag">Kubernetes</span><span className="tag">5+ years</span></div>
      <a href="#apply" className="btn btn-zest" style={css("margin-top:auto")}>Apply in 2 minutes</a>
      </article>
    </>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string; country?: string }> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const country = typeof sp.country === "string" ? sp.country.slice(0, 40) : "";
  const all = await getPublicJobs();
  const published = all?.length ?? 0;
  const shown = published ? ((await getPublicJobs({ q, country })) ?? []) : [];
  return (
    <>
      <header className="wrap" style={css("padding-top:18px;padding-bottom:18px;display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between")}>
      <a href="/" aria-label="Zesty Solutions home" style={css("display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--ink)")}>
      <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#FF7A1A"/><circle cx="24" cy="24" r="16" fill="#FFB25C"/><g stroke="#FFF6E5" strokeWidth="2.4" strokeLinecap="round"><path d="M24 8v32M8 24h32M12.7 12.7l22.6 22.6M35.3 12.7 12.7 35.3"/></g><circle cx="24" cy="24" r="4" fill="#FFF6E5"/><path d="M30 4c4 0 8 2 9 6-4 0-8-2-9-6Z" fill="#B9E23A"/></svg>
      <span style={css("display:flex;flex-direction:column;line-height:1.1")}><span className="disp" style={css("font-weight:700;font-size:20px")}>Zesty <span style={css("color:var(--zest-d)")}>Solutions</span></span><span style={css("font-size:12px;color:var(--muted)")}>IT recruitment · An AlmiWorld partner agency</span></span>
      </a>
      <nav aria-label="Main" style={css("display:flex;flex-wrap:wrap;gap:4px;align-items:center")}>
      <a href="#jobs" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>Jobs</a>
      <a href="#how" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>How it works</a>
      <a href="#employers" style={css("padding:12px 14px;text-decoration:none;color:var(--ink);font-weight:500")}>For employers</a>
      <a href="#apply" className="btn btn-zest" style={css("margin-left:6px")}>Drop your CV</a>
      </nav>
      </header>

      <section style={css("position:relative;overflow:hidden")}>
      <div className="blob" style={css("width:520px;height:520px;background:#FFE2C4;right:-120px;top:-80px")}></div>
      <div className="blob" style={css("width:260px;height:260px;background:#E8F7B9;left:-80px;bottom:-60px")}></div>
      <div className="wrap sec" style={css("position:relative;z-index:1;padding-top:40px;padding-bottom:72px;display:flex;flex-wrap:wrap;gap:48px;align-items:center")}>
      <div style={css("flex:1 1 460px;min-width:0;display:flex;flex-direction:column;gap:20px")}>
      <span className="pill" style={css("align-self:flex-start;background:#fff;border:1px solid var(--line)")}><span style={css("width:8px;height:8px;border-radius:50%;background:#3BB273")}></span>Licensed IT recruitment · Pakistan and abroad</span>
      <h1 style={css("margin:0;font-size:62px;line-height:1.02;letter-spacing:-0.03em")}>From job search<br />to <span style={css("background:linear-gradient(transparent 62%,#FFC58F 62%);padding:0 4px")}>job offer.</span></h1>
      <p style={css("margin:0;font-size:19px;line-height:1.55;color:var(--ink2);max-width:540px")}>We match software developers, QA engineers, data and cloud specialists with IT companies that are hiring now — in Pakistan and overseas. You apply once; a real recruiter calls you back.</p>
      <div style={css("display:flex;flex-wrap:wrap;gap:12px")}><a href="#jobs" className="btn btn-zest">Browse open jobs →</a><a href="#apply" className="btn btn-ghost">Drop your CV</a></div>
      <ul style={css("margin:4px 0 0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px 22px;font-size:14px;color:var(--ink2)")}>
      <li style={css("display:flex;gap:8px;align-items:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3D8F00" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Applicants never pay a fee</li>
      <li style={css("display:flex;gap:8px;align-items:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3D8F00" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Verified employers only</li>
      <li style={css("display:flex;gap:8px;align-items:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3D8F00" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>Delete your CV any time</li>
      </ul>
      </div>
      <div style={css("flex:1 1 500px;min-width:0;position:relative;padding:24px 0")}>
      <img src="/images/hero.jpg" alt="The same young professional before and after finding a job" style={css("width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:26px;box-shadow:0 30px 70px rgba(20,17,43,.22);border:6px solid #fff")} />
      <div className="card float hide-sm" style={css("position:absolute;left:-18px;bottom:-8px;padding:14px 16px;display:flex;gap:12px;align-items:center;box-shadow:0 14px 30px rgba(20,17,43,.16)")}>
      <span style={css("width:40px;height:40px;border-radius:12px;background:#E8F7B9;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3D5A00" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg></span>
      <span style={css("display:flex;flex-direction:column")}><span style={css("font-weight:700;font-size:14px")}>Offer accepted</span><span style={css("font-size:12px;color:var(--muted)")}>Illustration</span></span>
      </div>
      <div className="card float2 hide-sm" style={css("position:absolute;right:-14px;top:0;padding:12px 14px;display:flex;gap:10px;align-items:center;box-shadow:0 14px 30px rgba(20,17,43,.16)")}>
      <span style={css("width:36px;height:36px;border-radius:50%;background:var(--zest);color:#1A0A00;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1A0A00" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
      <span style={css("display:flex;flex-direction:column")}><span style={css("font-weight:700;font-size:14px")}>Recruiter call booked</span><span style={css("font-size:12px;color:var(--muted)")}>Illustration</span></span>
      </div>
      </div>
      </div>
      </section>

      <div aria-hidden="true" style={css("background:var(--ink);overflow:hidden;padding:14px 0")}>
      <div className="marquee" style={css("color:#EDEAF7;font-weight:600;font-size:15px")}>
      <span>React</span><span style={css("color:#FF7A1A")}>✦</span><span>Node.js</span><span style={css("color:#B9E23A")}>✦</span><span>Python</span><span style={css("color:#FF7A1A")}>✦</span><span>Java</span><span style={css("color:#B9E23A")}>✦</span><span>.NET</span><span style={css("color:#FF7A1A")}>✦</span><span>Flutter</span><span style={css("color:#B9E23A")}>✦</span><span>QA Automation</span><span style={css("color:#FF7A1A")}>✦</span><span>DevOps</span><span style={css("color:#B9E23A")}>✦</span><span>AWS</span><span style={css("color:#FF7A1A")}>✦</span><span>Data Engineering</span><span style={css("color:#B9E23A")}>✦</span><span>UI/UX</span><span style={css("color:#FF7A1A")}>✦</span><span>Cybersecurity</span><span style={css("color:#B9E23A")}>✦</span>
      <span>React</span><span style={css("color:#FF7A1A")}>✦</span><span>Node.js</span><span style={css("color:#B9E23A")}>✦</span><span>Python</span><span style={css("color:#FF7A1A")}>✦</span><span>Java</span><span style={css("color:#B9E23A")}>✦</span><span>.NET</span><span style={css("color:#FF7A1A")}>✦</span><span>Flutter</span><span style={css("color:#B9E23A")}>✦</span><span>QA Automation</span><span style={css("color:#FF7A1A")}>✦</span><span>DevOps</span><span style={css("color:#B9E23A")}>✦</span><span>AWS</span><span style={css("color:#FF7A1A")}>✦</span><span>Data Engineering</span><span style={css("color:#B9E23A")}>✦</span><span>UI/UX</span><span style={css("color:#FF7A1A")}>✦</span><span>Cybersecurity</span><span style={css("color:#B9E23A")}>✦</span>
      </div>
      </div>

      <section aria-label="Trust" className="wrap sec" style={css("padding-top:48px;padding-bottom:16px")}>
      <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px")}>
      <div className="card" style={css("padding:22px;display:flex;gap:14px;align-items:flex-start")}><span style={css("flex:none;width:44px;height:44px;border-radius:12px;background:#EEE9FF;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#5B3FD9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></svg></span><span style={css("display:flex;flex-direction:column;gap:4px")}><span style={css("font-weight:700")}>Licensed for overseas placement</span><span style={css("font-size:14px;color:var(--muted)")}>OEP Licence No. {OEP_LICENCE}, Bureau of Emigration &amp; Overseas Employment</span></span></div>
      <div className="card" style={css("padding:22px;display:flex;gap:14px;align-items:flex-start")}><span style={css("flex:none;width:44px;height:44px;border-radius:12px;background:var(--soft);display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C2500A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M5.6 5.6 18.4 18.4"/></svg></span><span style={css("display:flex;flex-direction:column;gap:4px")}><span style={css("font-weight:700")}>No fee to apply. Ever.</span><span style={css("font-size:14px;color:var(--muted)")}>Employers pay for our service, not job seekers.</span></span></div>
      <div className="card" style={css("padding:22px;display:flex;gap:14px;align-items:flex-start")}><span style={css("flex:none;width:44px;height:44px;border-radius:12px;background:#E8F7B9;display:flex;align-items:center;justify-content:center")}><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3D5A00" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg></span><span style={css("display:flex;flex-direction:column;gap:4px")}><span style={css("font-weight:700")}>Your CV, your choice</span><span style={css("font-size:14px;color:var(--muted)")}>Kept 6 months (12 in our talent pool), then deleted.</span></span></div>
      </div>
      </section>

      <section id="jobs" className="wrap sec" style={css("padding-top:64px;padding-bottom:24px;display:flex;flex-direction:column;gap:26px")}>
      <div style={css("display:flex;flex-wrap:wrap;gap:16px;align-items:flex-end;justify-content:space-between")}>
      <div style={css("display:flex;flex-direction:column;gap:8px")}><h2 style={css("margin:0;font-size:40px")}>Open jobs</h2><p style={css("margin:0;color:var(--muted);font-size:16px")}>Every job is confirmed with the employer before it is posted, and comes down on its closing date.</p></div>
      <form role="search" action="/#jobs" method="get" style={css("display:flex;flex-wrap:wrap;gap:8px")}>
      <label htmlFor="q" className="sr">Search jobs</label><input id="q" name="q" defaultValue={q} type="search" placeholder="Role, skill or city" style={css("height:48px;padding:0 16px;border:1.5px solid #D9D1C2;border-radius:14px;font:inherit;width:240px;background:#fff")} />
      <label htmlFor="country" className="sr">Country</label><select id="country" name="country" defaultValue={country || "All countries"} style={css("height:48px;padding:0 12px;border:1.5px solid #D9D1C2;border-radius:14px;font:inherit;background:#fff")}><option>All countries</option><option>Pakistan</option><option>Abroad</option></select>
      <button type="submit" className="btn" style={css("border:0;background:var(--ink);color:#fff;font:inherit;font-weight:600")}>Search</button>
      </form>
      </div>
      <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px")}>
      {published === 0 ? <SampleJobs /> : shown.length ? shown.map((job) => <JobCard key={job.id} job={job} />) : <p style={css("margin:0;color:var(--muted)")}>No open job matches that search right now.</p>}
      </div>
      </section>

      <section id="how" className="wrap sec" style={css("padding-top:72px;padding-bottom:64px;display:flex;flex-direction:column;gap:28px")}>
      <h2 style={css("margin:0;font-size:40px")}>How it works</h2>
      <ol style={css("margin:0;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:18px")}>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#FFF4E8;border-color:#FFE0C2")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#FF7A1A;color:#1A0A00;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>1</span><h3 style={css("margin:0;font-size:19px")}>Find a job</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>Search by role, skill or country. Every listing is confirmed with the employer.</p></li>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#F3F0FF;border-color:#E0D9FF")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#5B3FD9;color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>2</span><h3 style={css("margin:0;font-size:19px")}>Apply in 2 minutes</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>Upload your CV in any format. We read it and fill the form for you.</p></li>
      <li className="card" style={css("padding:24px;display:flex;flex-direction:column;gap:10px;background:#F4FBE3;border-color:#DDEFB0")}><span className="disp" style={css("width:44px;height:44px;border-radius:12px;background:#B9E23A;color:#1E2A00;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:700")}>3</span><h3 style={css("margin:0;font-size:19px")}>A recruiter calls you</h3><p style={css("margin:0;color:var(--ink2);font-size:15px;line-height:1.5")}>If your profile fits, a real person contacts you and prepares you for the interview.</p></li>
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
      <div style={css("background:#E8F7B9;border-radius:16px;padding:16px")}><span style={css("font-size:12px;font-weight:700;color:#3D5A00;text-transform:uppercase;letter-spacing:.06em")}>After</span><p style={css("margin:6px 0 0;font-size:15px;color:#1E2A00")}>One application, a recruiter on your side, a job that fits.</p></div>
      </div>
      </div>
      </div>
      </section>

      <section id="employers" className="wrap sec" style={css("padding-top:80px;padding-bottom:80px;display:flex;flex-wrap:wrap;gap:36px;align-items:center")}>
      <div style={css("flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:16px")}>
      <span className="pill" style={css("align-self:flex-start;background:#EEE9FF;color:#3B2A99")}>For IT companies</span>
      <h2 style={css("margin:0;font-size:40px;line-height:1.1")}>Hiring developers? Tell us the role.</h2>
      <p style={css("margin:0;font-size:17px;line-height:1.6;color:var(--ink2)")}>We shortlist screened candidates from our talent pool and send you only the people who fit — in Pakistan, or placed with you abroad through the licensed process.</p>
      <a href="#contact" className="btn" style={css("align-self:flex-start;background:var(--ink);color:#fff")}>Talk to a recruiter</a>
      </div>
      <div style={css("flex:1 1 560px;min-width:0;background:var(--ink);color:#EDEAF7;border-radius:28px;padding:26px;display:flex;flex-direction:column;gap:16px;box-shadow:0 30px 70px rgba(20,17,43,.25)")}>
      <div style={css("display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap")}><span className="disp" style={css("font-size:20px;font-weight:700")}>Recruiter dashboard</span><span className="pill" style={css("background:#2A2550;color:#FFC58F;font-size:12px")}>Illustration · sample data</span></div>
      <div style={css("display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px")}>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px")}>
      <span style={css("font-weight:600")}>Job radar — new openings this week</span>
      <svg role="img" aria-label="Sample bar chart of new IT openings per day" viewBox="0 0 260 124" style={css("width:100%;height:auto")}>
      <g fill="#FF7A1A"><rect className="bar" x="8" y="60" width="26" height="50" rx="5"/><rect className="bar" x="44" y="38" width="26" height="72" rx="5" style={css("animation-delay:.1s")}/><rect className="bar" x="80" y="70" width="26" height="40" rx="5" style={css("animation-delay:.2s")}/><rect className="bar" x="116" y="24" width="26" height="86" rx="5" style={css("animation-delay:.3s")}/><rect className="bar" x="152" y="46" width="26" height="64" rx="5" style={css("animation-delay:.4s")}/></g>
      <g fill="#B9E23A"><rect className="bar" x="188" y="16" width="26" height="94" rx="5" style={css("animation-delay:.5s")}/><rect className="bar" x="224" y="30" width="26" height="80" rx="5" style={css("animation-delay:.6s")}/></g>
      <g fill="#A9A3CC" fontSize="10" fontFamily="Inter,sans-serif"><text x="12" y="122">Mon</text><text x="49" y="122">Tue</text><text x="84" y="122">Wed</text><text x="121" y="122">Thu</text><text x="159" y="122">Fri</text><text x="193" y="122">Sat</text><text x="228" y="122">Sun</text></g>
      </svg>
      </div>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px")}>
      <span style={css("font-weight:600")}>Applicant pipeline</span>
      <div style={css("display:flex;flex-direction:column;gap:9px;font-size:13px")}>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>New</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:92%;height:100%;background:#A9A3CC;border-radius:6px")}></span></span></div>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>Shortlisted</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:58%;height:100%;background:#8C7BFF;border-radius:6px")}></span></span></div>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>Interview</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:34%;height:100%;background:#FF7A1A;border-radius:6px")}></span></span></div>
      <div style={css("display:flex;align-items:center;gap:8px")}><span style={css("width:80px")}>Placed</span><span style={css("flex:1;height:10px;background:#2E2960;border-radius:6px")}><span style={css("display:block;width:16%;height:100%;background:#B9E23A;border-radius:6px")}></span></span></div>
      </div>
      </div>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:10px")}>
      <span style={css("font-weight:600")}>Talent pool by skill</span>
      <div style={css("display:flex;align-items:center;gap:16px")}>
      <svg role="img" aria-label="Sample donut chart of talent pool by skill" viewBox="0 0 42 42" width="96" height="96"><circle cx="21" cy="21" r="15.9" fill="none" stroke="#2E2960" strokeWidth="6"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#FF7A1A" strokeWidth="6" strokeDasharray="40 60" strokeDashoffset="25"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#8C7BFF" strokeWidth="6" strokeDasharray="30 70" strokeDashoffset="85"/><circle cx="21" cy="21" r="15.9" fill="none" stroke="#B9E23A" strokeWidth="6" strokeDasharray="30 70" strokeDashoffset="55"/></svg>
      <ul style={css("margin:0;padding:0;list-style:none;font-size:13px;display:flex;flex-direction:column;gap:6px")}><li><span className="dot" style={css("background:#FF7A1A")}></span>Web &amp; mobile</li><li><span className="dot" style={css("background:#8C7BFF")}></span>QA &amp; testing</li><li><span className="dot" style={css("background:#B9E23A")}></span>Cloud &amp; data</li></ul>
      </div>
      </div>
      <div style={css("background:#221E45;border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:8px")}>
      <span style={css("font-weight:600")}>Google Jobs</span>
      <span style={css("font-size:14px;color:#C9C4E6;line-height:1.5")}>Each confirmed job is published so it can appear in Google's job search, and is removed on its closing date.</span>
      </div>
      </div>
      </div>
      </section>

      <section id="apply" style={css("background:linear-gradient(135deg,#FF7A1A,#FF9E45);color:#1A0A00")}>
      <div className="wrap sec" style={css("padding-top:72px;padding-bottom:72px;display:flex;flex-wrap:wrap;gap:40px;align-items:center")}>
      <div style={css("flex:1 1 360px;min-width:0;display:flex;flex-direction:column;gap:12px")}><h2 style={css("margin:0;font-size:42px;line-height:1.05")}>No job that fits yet?</h2><p style={css("margin:0;font-size:18px;line-height:1.6;color:#3A1C00")}>Drop your CV and we will call you when a matching role opens. Free, and you can delete it any time.</p></div>
      <div data-cv="coming-soon" style={css("flex:1 1 460px;min-width:0;background:#fff;color:var(--ink);border-radius:24px;padding:26px;display:flex;flex-direction:column;gap:12px;box-shadow:0 24px 60px rgba(90,30,0,.25)")}>
      <span className="pill" style={css("align-self:flex-start;background:#FFF1D6;color:#7A4B00;font-size:12px")}>Coming soon</span>
      <p className="disp" style={css("margin:0;font-size:24px;font-weight:700;line-height:1.25")}>Coming soon — email us your CV at {CONTACT_EMAIL}</p>
      <p style={css("margin:0;font-size:15px;line-height:1.6;color:var(--ink2)")}>The online CV form opens once our privacy notice is published. Until then, email your CV and we will reply. Free, and you can ask us to delete it any time.</p>
      </div>
      </div>
      </section>

      <footer id="contact" style={css("background:var(--ink);color:#C9C4E6")}>
      <div className="wrap" style={css("padding-top:44px;padding-bottom:44px;display:flex;flex-wrap:wrap;gap:28px;justify-content:space-between;font-size:14px;line-height:1.6")}>
      <div style={css("display:flex;flex-direction:column;gap:4px")}><span className="disp" style={css("color:#fff;font-weight:700;font-size:18px")}>Zesty <span style={css("color:#FFB25C")}>Solutions</span></span><span>Recruitment lead: Saniha Nadeem</span><span>{OFFICE_ADDRESS} · {PHONE} · {CONTACT_EMAIL === "[email]" ? "[Email]" : CONTACT_EMAIL}</span><span>OEP Licence No. {OEP_LICENCE}</span><span>thezestysolutions.almiworld.com</span></div>
      <div style={css("display:flex;flex-direction:column;gap:4px;max-width:420px")}><span style={css("color:#fff;font-weight:600")}>An AlmiWorld partner agency</span><span>AlmiWorld works directly with this licensed agency. Job seekers never pay a fee.</span><span style={css("color:#FFC58F")}>Privacy notice (coming soon)</span><span style={css("color:#FFC58F")}>Delete my data (coming soon)</span></div>
      </div>
      </footer>
    </>
  );
}
