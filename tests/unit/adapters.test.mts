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
const OK: Record<keyof typeof ADAPTERS, { body: unknown; title: string; remote: boolean }> = {
  GREENHOUSE: { body: { jobs: [{ id: 101, title: "Backend Engineer", location: { name: "Remote - Europe" }, absolute_url: "https://boards.greenhouse.io/acme/jobs/101" }], meta: { total: 1 } }, title: "Backend Engineer", remote: true },
  LEVER: { body: [{ id: "a-1", text: "QA Engineer", categories: { location: "Lahore", team: "Quality" }, workplaceType: "onsite", hostedUrl: "https://jobs.lever.co/acme/a-1", descriptionPlain: "Test things." }], title: "QA Engineer", remote: false },
  LEVER_EU: { body: [{ id: "e-1", text: "Data Engineer", categories: { location: "Berlin" }, workplaceType: "remote", hostedUrl: "https://jobs.eu.lever.co/acme/e-1" }], title: "Data Engineer", remote: true },
  ASHBY: { body: { apiVersion: "1", jobs: [{ id: "x1", title: "DevOps Engineer", location: "Dubai", isListed: true, isRemote: false, jobUrl: "https://jobs.ashbyhq.com/acme/x1" }, { id: "x2", title: "Hidden", isListed: false }] }, title: "DevOps Engineer", remote: false },
  WORKABLE: { body: { name: "Acme", jobs: [{ title: "React Developer", shortcode: "ABC123", city: "Karachi", country: "Pakistan", telecommuting: false, url: "https://apply.workable.com/j/ABC123", description: "<p>Build &amp; ship.</p>" }] }, title: "React Developer", remote: false },
  SMARTRECRUITERS: { body: { offset: 0, limit: 100, totalFound: 1, content: [{ id: "744000", name: "Cloud Architect", location: { city: "Munich", country: "de", remote: false } }] }, title: "Cloud Architect", remote: false },
};

for (const [ats, a] of Object.entries(ADAPTERS) as [keyof typeof ADAPTERS, (typeof ADAPTERS)[keyof typeof ADAPTERS]][]) {
  test(`${ats}: reads a board, ONE request, named user-agent`, async () => {
    const seen = { calls: 0 } as { url?: string; ua?: string | null; calls: number };
    const r = await a.fetchBoard("acme", { fetchImpl: fakeFetch({ body: OK[ats].body }, seen) });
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
    const empty = ats === "LEVER" || ats === "LEVER_EU" ? [] : ats === "SMARTRECRUITERS" ? { offset: 0, limit: 100, totalFound: 0, content: [] } : ats === "WORKABLE" ? { name: "Acme", jobs: [] } : { jobs: [] };
    const r = await a.fetchBoard("acme", { fetchImpl: fakeFetch({ body: empty }) });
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

test("SmartRecruiters: more than one page → partial (openings not seen are not closed)", async () => {
  const content = Array.from({ length: 100 }, (_, i) => ({ id: String(i), name: `Engineer ${i}`, location: {} }));
  const r = await ADAPTERS.SMARTRECRUITERS.fetchBoard("big", { fetchImpl: fakeFetch({ body: { offset: 0, limit: 100, totalFound: 5112, content } }) });
  assert.ok(r.ok && r.partial === true && r.total === 5112 && r.jobs.length === 100);
});

test("Workable: HTML descriptions become plain text", async () => {
  const r = await ADAPTERS.WORKABLE.fetchBoard("acme", { fetchImpl: fakeFetch({ body: OK.WORKABLE.body }) });
  assert.ok(r.ok && r.jobs[0].descriptionText === "Build & ship.");
});
