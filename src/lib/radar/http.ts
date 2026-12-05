// Polite reading of public job boards (spec §4.2): a user-agent that names Zesty Radar, a short timeout, one company at a time (RR-434: a big board page by page, with a pause)
// per run (the caller never retries inside a run), a size cap, and the provider's Retry-After honoured on 429.
import { SITE_URL } from "../site";
import type { AdapterOptions, FailKind } from "./types";

export const USER_AGENT = `ZestyRadar/1.0 (+${SITE_URL}; reads public job boards once a day)`;
export const TIMEOUT_MS = 20_000;
export const MAX_BYTES = 20 * 1024 * 1024;

export type GetResult = { ok: true; json: unknown } | { ok: false; kind: FailKind; detail: string; retryAfterSec?: number };
export type TextResult = { ok: true; text: string } | { ok: false; kind: FailKind; detail: string; retryAfterSec?: number };

/** RR-434 · the wait between two pages of one board (SmartRecruiters, Manatal, HireHive read more than one page) */
export const PAGE_PAUSE_MS = 1_000;
export const pause = (opts: AdapterOptions = {}) => new Promise<void>((r) => setTimeout(r, opts.pauseMs ?? PAGE_PAUSE_MS));

export async function getJson(url: string, opts: AdapterOptions = {}): Promise<GetResult> {
  const r = await getText(url, opts, "application/json");
  if (!r.ok) return r;
  try {
    return { ok: true, json: JSON.parse(r.text) };
  } catch {
    return { ok: false, kind: "bad_answer", detail: "the board did not answer with JSON" };
  }
}

/** RR-434 · an XML answer (Personio, Teamtailor): it must look like XML, or the board is broken (a login or home page is not "0 jobs") */
export async function getXml(url: string, opts: AdapterOptions = {}): Promise<TextResult> {
  const r = await getText(url, opts, "application/xml, application/rss+xml, text/xml");
  if (!r.ok) return r;
  if (!/^\s*(<\?xml|<rss|<workzag-jobs)/i.test(r.text)) return { ok: false, kind: "bad_answer", detail: "the board did not answer with XML" };
  return r;
}

export async function getText(url: string, opts: AdapterOptions = {}, accept = "application/json"): Promise<TextResult> {
  const f = opts.fetchImpl ?? fetch;
  const timeoutMs = opts.timeoutMs ?? TIMEOUT_MS;
  let res: Response;
  try {
    res = await f(url, {
      headers: { "user-agent": USER_AGENT, accept },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "follow",
      cache: "no-store",
    });
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") return { ok: false, kind: "timeout", detail: `no answer within ${Math.round(timeoutMs / 1000)} s` };
    return { ok: false, kind: "network", detail: "the board could not be reached" };
  }
  if (res.status === 404 || res.status === 410) return { ok: false, kind: "not_found", detail: `HTTP ${res.status} — board not found (check the careers link)` };
  if (res.status === 429) {
    const ra = Number(res.headers.get("retry-after"));
    return { ok: false, kind: "rate_limited", detail: "HTTP 429 — the board asked us to slow down", retryAfterSec: Number.isFinite(ra) && ra > 0 ? ra : undefined };
  }
  if (!res.ok) return { ok: false, kind: "http", detail: `HTTP ${res.status} from the board` };
  const len = Number(res.headers.get("content-length"));
  if (Number.isFinite(len) && len > MAX_BYTES) return { ok: false, kind: "too_large", detail: "the answer is larger than 20 MB" };
  let text: string;
  try {
    text = await res.text();
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") return { ok: false, kind: "timeout", detail: `no complete answer within ${Math.round(timeoutMs / 1000)} s` };
    return { ok: false, kind: "network", detail: "the answer broke off" };
  }
  if (text.length > MAX_BYTES) return { ok: false, kind: "too_large", detail: "the answer is larger than 20 MB" };
  return { ok: true, text };
}

/** Small helpers for reading untyped JSON safely. */
export const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null);
export const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
