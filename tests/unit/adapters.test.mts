// Every adapter on recorded-shape answers and on every way a board can fail: 404, an empty board, a timeout, a server error,
// a 429, and an answer that is not a job list. A failure must come back as a failure kind (the radar shows BROKEN), never as
// an empty job list (which would read as "0 jobs").
import { test } from "node:test";
import assert from "node:assert/strict";
import { ADAPTERS } from "../../src/lib/radar/adapters.ts";
import { USER_AGENT } from "../../src/lib/radar/http.ts";

type Reply = { status?: number; body?: unknown; raw?: string; headers?: Record<string, string>; hang?: boolean };
function fakeFetch(reply: Reply, seen: { url?: string; ua?: string | null; calls: number } = { calls: 0 }): typeof fetch {
  return (async (url: string | URL, init?: RequestInit) => {
    seen.calls++;
    seen.url = String(url);
    seen.ua = new Headers(init?.headers).get("user-agent");
    if (reply.hang) {
      return new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal!.reason)));
    }
    const text = reply.raw ?? JSON.stringify(reply.body ?? null);
    return new Response(text, { status: reply.status ?? 200, headers: { "content-type": "application/json", ...(reply.headers ?? {}) } });
  }) as typeof fetch;
}

// one job per provider, in the provider's own answer shape (synthetic, no real data)
const OK: Record<keyof typeof ADAPTERS, { body?: unknown; raw?: string; title: string; remote: boolean }> = {
  GREENHOUSE: { body: { jobs: [{ id: 101, title: "Backend Engineer", location: { name: "Remote - Europe" }, absolute_url: "https://boards.greenhouse.io/acme/jobs/101" }], meta: { total: 1 } }, title: "Backend Engineer", remote: true },
  LEVER: { body: [{ id: "a-1", text: "QA Engineer", categories: { location: "Lahore", team: "Quality" }, workplaceType: "onsite", hostedUrl: "https://jobs.lever.co/acme/a-1", descriptionPlain: "Test things." }], title: "QA Engineer", remote: false },
  LEVER_EU: { body: [{ id: "e-1", text: "Data Engineer", categories: { location: "Berlin" }, workplaceType: "remote", hostedUrl: "https://jobs.eu.lever.co/acme/e-1" }], title: "Data Engineer", remote: true },
  ASHBY: { body: { apiVersion: "1", jobs: [{ id: "x1", title: "DevOps Engineer", location: "Dubai", isListed: true, isRemote: false, jobUrl: "https://jobs.ashbyhq.com/acme/x1" }, { id: "x2", title: "Hidden", isListed: false }] }, title: "DevOps Engineer", remote: false },
  WORKABLE: { body: { name: "Acme", jobs: [{ title: "React Developer", shortcode: "ABC123", city: "Karachi", country: "Pakistan", telecommuting: false, url: "https://apply.workable.com/j/ABC123", description: "<p>Build &amp; ship.</p>" }] }, title: "React Developer", remote: false },
  SMARTRECRUITERS: { body: { offset: 0, limit: 100, totalFound: 1, content: [{ id: "744000", name: "Cloud Architect", location: { city: "Munich", country: "de", remote: false } }] }, title: "Cloud Architect", remote: false },
  // RR-434 · the seven new systems
  MANATAL: { body: { count: 1, next: null, previous: null, results: [{ id: 9001, hash: "abc123", position_name: "Finance Officer", location_display: "Lahore, Pakistan", city: "Lahore", country: "Pakistan", is_remote: false }] }, title: "Finance Officer", remote: false },
  RECRUITEE: { body: { offers: [{ id: 77, title: "Support Agent", status: "published", location: "Remote", country: "Germany", remote: true, careers_url: "https://acme.recruitee.com/o/support-agent", slug: "support-agent" }] }, title: "Support Agent", remote: true },
  BREEZY: { body: [{ id: "b1", friendly_id: "b1-ops", name: "Operations Lead", url: "https://acme.breezy.hr/p/b1-ops", location: { name: "Dubai, AE", city: "Dubai", country: { name: "United Arab Emirates" }, is_remote: false }, department: "Ops" }], title: "Operations Lead", remote: false },
  PERSONIO: { raw: "<?xml version=\"1.0\" encoding=\"UTF-8\"?><workzag-jobs><position><id>555</id><office>Berlin</office><department>Engineering</department><name>Backend Developer &amp; SRE</name></position></workzag-jobs>", title: "Backend Developer & SRE", remote: false },
  BAMBOOHR: { body: { meta: { totalCount: 1 }, result: [{ id: "42", jobOpeningName: "HR Generalist", departmentLabel: "People", atsLocation: { city: "Austin", state: "Texas", country: "United States" }, isRemote: null }] }, title: "HR Generalist", remote: false },
  TEAMTAILOR: { raw: "<?xml version=\"1.0\"?><rss version=\"2.0\" xmlns:tt=\"https://teamtailor.com/locations\"><channel><title>Acme</title><item><title><![CDATA[Data Analyst]]></title><guid>https://acme.teamtailor.com/jobs/1-data-analyst</guid><link>https://acme.teamtailor.com/jobs/1-data-analyst</link><remoteStatus>fully</remoteStatus><tt:locations><tt:location><tt:city>Stockholm</tt:city><tt:country>Sweden</tt:country></tt:location></tt:locations></item></channel></rss>", title: "Data Analyst", remote: true },
  HIREHIVE: { body: { publishedJobsCount: 1, nextPage: null, jobs: [{ id: "h1", title: "Site Engineer", location: "Dublin", country: { name: "Ireland" }, hostedUrl: "https://acme.hirehive.com/site-engineer" }] }, title: "Site Engineer", remote: false },
};
const okReply = (ats: keyof typeof ADAPTERS): Reply => (OK[ats].raw ? { raw: OK[ats].raw, headers: { "content-type": "application/xml" } } : { body: OK[ats].body });
const EMPTY: Record<keyof typeof ADAPTERS, Reply> = {
  GREENHOUSE: { body: { jobs: [] } }, LEVER: { body: [] }, LEVER_EU: { body: [] }, ASHBY: { body: { jobs: [] } }, WORKABLE: { body: { name: "Acme", jobs: [] } },
  SMARTRECRUITERS: { body: { offset: 0, limit: 100, totalFound: 0, content: [] } },
  MANATAL: { body: { count: 0, next: null, results: [] } }, RECRUITEE: { body: { offers: [] } }, BREEZY: { body: [] },
  PERSONIO: { raw: "<?xml version=\"1.0\"?><workzag-jobs></workzag-jobs>" }, BAMBOOHR: { body: { result: [] } },
  TEAMTAILOR: { raw: "<?xml version=\"1.0\"?><rss version=\"2.0\"><channel><title>Acme</title></channel></rss>" }, HIREHIVE: { body: { jobs: [], nextPage: null } },
};

for (const [ats, a] of Object.entries(ADAPTERS) as [keyof typeof ADAPTERS, (typeof ADAPTERS)[keyof typeof ADAPTERS]][]) {
  test(`${ats}: reads a board, ONE request, named user-agent`, async () => {
    const seen = { calls: 0 } as { url?: string; ua?: string | null; calls: number };
    const r = await a.fetchBoard("acme", { fetchImpl: fakeFetch(okReply(ats), seen), pauseMs: 0 });
    assert.equal(seen.calls, 1);
    assert.equal(seen.ua, USER_AGENT);
    assert.equal(seen.url, a.endpoint("acme"));
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.equal(r.jobs.length, 1, "the unlisted Ashby job and duplicates are dropped");
    assert.equal(r.jobs[0].title, OK[ats].title);
    assert.equal(r.jobs[0].remote, OK[ats].remote);
    assert.ok(r.jobs[0].externalId);
    assert.match(r.jobs[0].url ?? "", /^https:\/\//);
  });

  test(`${ats}: 404 → broken (not_found), never an empty list`, async () => {
    const r = await a.fetchBoard("nope", { fetchImpl: fakeFetch({ status: 404, raw: "Not Found" }) });
    assert.equal(r.ok, false);
    if (!r.ok) { assert.equal(r.kind, "not_found"); assert.match(r.detail, /404/); }
  });

  test(`${ats}: a timeout → broken (timeout), without crashing`, async () => {
    const r = await a.fetchBoard("slow", { fetchImpl: fakeFetch({ hang: true }), timeoutMs: 50 });
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.kind, "timeout");
  });

  test(`${ats}: HTTP 500, 429 and a non-JSON answer → broken`, async () => {
    const e500 = await a.fetchBoard("x", { fetchImpl: fakeFetch({ status: 500, raw: "oops" }) });
    assert.ok(!e500.ok && e500.kind === "http");
    const e429 = await a.fetchBoard("x", { fetchImpl: fakeFetch({ status: 429, raw: "", headers: { "retry-after": "3600" } }) });
    assert.ok(!e429.ok && e429.kind === "rate_limited" && e429.retryAfterSec === 3600);
    const html = await a.fetchBoard("x", { fetchImpl: fakeFetch({ raw: "<html>login</html>" }) });
    assert.ok(!html.ok && html.kind === "bad_answer");
    const wrong = await a.fetchBoard("x", { fetchImpl: fakeFetch({ body: { error: "something else" } }) });
    assert.ok(!wrong.ok && wrong.kind === "bad_answer", "an answer without a job list is broken, not empty");
  });

  test(`${ats}: an empty board → ok with no jobs (the radar shows "empty", not broken)`, async () => {
    const r = await a.fetchBoard("acme", { fetchImpl: fakeFetch(EMPTY[ats]), pauseMs: 0 });
    assert.ok(r.ok);
    if (r.ok) {
      assert.equal(r.jobs.length, 0);
      assert.equal(r.emptyIsUnverified === true, ats === "SMARTRECRUITERS", "only SmartRecruiters answers a wrong name with an empty list");
    }
  });

  test(`${ats}: a network error → broken`, async () => {
    const r = await a.fetchBoard("x", { fetchImpl: (async () => { throw new TypeError("fetch failed"); }) as typeof fetch });
    assert.ok(!r.ok && r.kind === "network");
  });
}

// RR-434 · a big board is read page by page (100 a page), up to 1,000 openings, with a pause between pages
function pagedFetch(total: number, seen: { urls: string[] }, failAt = -1): typeof fetch {
  return (async (url: string | URL) => {
    seen.urls.push(String(url));
    const offset = Number(/[?&]offset=(\d+)/.exec(String(url))?.[1] ?? 0);
    if (offset === failAt) return new Response("oops", { status: 500 });
    const content = Array.from({ length: Math.max(0, Math.min(100, total - offset)) }, (_, i) => ({ id: String(offset + i), name: `Engineer ${offset + i}`, location: {} }));
    return new Response(JSON.stringify({ offset, limit: 100, totalFound: total, content }), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
}

test("SmartRecruiters: every page is read, up to 1,000 per company; a bigger board → partial (openings not seen are not closed)", async () => {
  const seen = { urls: [] as string[] };
  const r = await ADAPTERS.SMARTRECRUITERS.fetchBoard("big", { fetchImpl: pagedFetch(5112, seen), pauseMs: 0 });
  assert.ok(r.ok && r.partial === true && r.total === 5112 && r.jobs.length === 1000);
  assert.equal(seen.urls.length, 10, "10 pages of 100");
  const small = { urls: [] as string[] };
  const s = await ADAPTERS.SMARTRECRUITERS.fetchBoard("mid", { fetchImpl: pagedFetch(250, small), pauseMs: 0 });
  assert.ok(s.ok && !s.partial && s.jobs.length === 250);
  assert.equal(small.urls.length, 3);
});

test("SmartRecruiters: a page that fails → partial, the pages read are kept (never \"0 jobs\")", async () => {
  const r = await ADAPTERS.SMARTRECRUITERS.fetchBoard("big", { fetchImpl: pagedFetch(450, { urls: [] }, 200), pauseMs: 0 });
  assert.ok(r.ok && r.partial === true && r.jobs.length === 200);
});

test("SmartRecruiters: the pause between pages is kept", async () => {
  const t0 = Date.now();
  await ADAPTERS.SMARTRECRUITERS.fetchBoard("mid", { fetchImpl: pagedFetch(250, { urls: [] }), pauseMs: 60 });
  assert.ok(Date.now() - t0 >= 110, "two pauses of 60 ms");
});

test("Manatal and HireHive: the next pages are followed; a failing next page → partial", async () => {
  const page = (n: number, next: string | null) => ({ count: 25, next, results: Array.from({ length: 10 }, (_, i) => ({ id: n * 10 + i, hash: `h${n}${i}`, position_name: `Role ${n * 10 + i}` })) });
  const base = ADAPTERS.MANATAL.endpoint("acme");
  const answers: Record<string, unknown> = { [base]: page(0, `${base}?page=2`), [`${base}?page=2`]: page(1, `${base}?page=3`) };
  const f = (async (url: string | URL) => { const b = answers[String(url)]; return b ? new Response(JSON.stringify(b), { status: 200 }) : new Response("x", { status: 500 }); }) as typeof fetch;
  const r = await ADAPTERS.MANATAL.fetchBoard("acme", { fetchImpl: f, pauseMs: 0 });
  assert.ok(r.ok && r.jobs.length === 20 && r.partial === true);
  const hh = await ADAPTERS.HIREHIVE.fetchBoard("acme", { fetchImpl: fakeFetch({ body: { publishedJobsCount: 1, nextPage: null, jobs: [{ id: "1", title: "A", hostedUrl: "https://acme.hirehive.com/a" }] } }), pauseMs: 0 });
  assert.ok(hh.ok && hh.jobs.length === 1 && !hh.partial);
});

test("BambooHR: an unknown board sends us to an HTML page → BROKEN (bad_answer), never \"0 jobs\"", async () => {
  const r = await ADAPTERS.BAMBOOHR.fetchBoard("nope", { fetchImpl: fakeFetch({ raw: "<!DOCTYPE html><html>BambooHR</html>", headers: { "content-type": "text/html" } }) });
  assert.ok(!r.ok && r.kind === "bad_answer");
});

test("Workable: HTML descriptions become plain text", async () => {
  const r = await ADAPTERS.WORKABLE.fetchBoard("acme", { fetchImpl: fakeFetch({ body: OK.WORKABLE.body }) });
  assert.ok(r.ok && r.jobs[0].descriptionText === "Build & ship.");
});
