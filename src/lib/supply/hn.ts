// RR-433 · the Hacker News "Who wants to be hired?" feed (supply). People post there themselves, in public, to be found.
// Rules (owner command, point 4), each held by tests/db/supply.test.mts:
//   - read through the OFFICIAL public API only (hacker-news.firebaseio.com), in the daily cron, ONE request per item, one
//     at a time with a pause between requests, a user-agent that names us, and a time budget; nothing from any other site;
//   - keep ONLY what the person wrote in their own post: handle, location, remote yes/no, skills (mapped to a category), the
//     link to the post and the contact they published (an email address, or a link given as their contact);
//   - a post without a contact is skipped; nothing is ever enriched from elsewhere; a re-run adds no duplicates, and a person
//     who was removed is never added again (each post is read once: HnSeen keeps sha256 of its id, never the post).
// Retention (src/lib/intake/retention.ts): a Hacker News worker not marked "contacted" within 30 days is deleted; others
// after 6 months.
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { categoryOf } from "@/lib/radar/category";
import { openingCountry } from "@/lib/radar/country-name";
import { SITE_URL } from "@/lib/site";
import { SIX_MONTHS_MS } from "./workers";

export const HN_API = "https://hacker-news.firebaseio.com/v0";
export const HN_USER_AGENT = `ZestySupply/1.0 (+${SITE_URL}; reads the public Hacker News API once a day)`;
export const PAUSE_MS = 150;
export const BUDGET_MS = 240_000;
export const MAX_ITEMS_PER_RUN = 600;

/** one GET of one API path; null when the API answers nothing usable */
export type HnGet = (path: string) => Promise<unknown>;

export const hnGet: HnGet = async (path) => {
  const res = await fetch(`${HN_API}/${path}`, { headers: { "user-agent": HN_USER_AGENT, accept: "application/json" }, signal: AbortSignal.timeout(15_000), cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const seenHash = (itemId: number) => createHash("sha256").update(`hn:${itemId}`).digest("hex");

const TITLE = /^Ask HN: Who wants to be hired\? \(([A-Z][a-z]+ \d{4})\)$/;

/** the newest "Who wants to be hired?" thread posted by the whoishiring account */
export async function findThread(get: HnGet): Promise<{ id: number; month: string; kids: number[] } | null> {
  const user = (await get("user/whoishiring.json")) as { submitted?: number[] } | null;
  for (const id of (user?.submitted ?? []).slice(0, 12)) {
    const it = (await get(`item/${id}.json`)) as { title?: string; kids?: number[]; type?: string } | null;
    const m = TITLE.exec(it?.title?.trim() ?? "");
    if (m) return { id, month: m[1], kids: (it?.kids ?? []).filter((k) => Number.isInteger(k)) };
  }
  return null;
}

/** HN item text (HTML) → plain lines */
export function plainLines(html: string): string[] {
  const text = html
    .replace(/<a\s[^>]*href="([^"]*)"[^>]*>[^<]*<\/a>/gi, (_, href: string) => href)
    .replace(/<p>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x2F;/gi, "/").replace(/&#x27;|&#39;/gi, "'").replace(/&quot;/gi, '"').replace(/&gt;/gi, ">").replace(/&lt;/gi, "<").replace(/&amp;/gi, "&").replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)));
  return text.split("\n").map((l) => l.trim()).filter(Boolean);
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
/** "jane [at] example [dot] com" → "jane@example.com" */
export function deobfuscate(s: string): string {
  return s
    .replace(/\s*[[(<{]\s*at\s*[\])>}]\s*/gi, "@").replace(/\s+at\s+/gi, "@")
    .replace(/\s*[[(<{]\s*dot\s*[\])>}]\s*/gi, ".").replace(/\s+dot\s+/gi, ".");
}

export type ParsedPost = { location: string | null; remote: boolean | null; skills: string[]; email: string | null; link: string | null };

/** What the person wrote, in the thread's usual "Field: value" lines. Nothing else of the post is kept. */
export function parsePost(html: string): ParsedPost {
  const lines = plainLines(html);
  const field = (re: RegExp) => { for (const l of lines) { const m = re.exec(l); if (m) return m[1].trim(); } return null; };
  const location = field(/^location\s*:\s*(.+)$/i)?.slice(0, 120) ?? null;
  const remoteText = field(/^remote\s*:\s*(.+)$/i);
  const remote = remoteText === null ? null : /^(yes|y\b|true|ok|only|preferred|remote|absolutely|sure)/i.test(remoteText) ? true : /^no\b/i.test(remoteText) ? false : null;
  const tech = field(/^(?:technologies|skills|tech stack|stack|tech)\s*:\s*(.+)$/i) ?? "";
  const skills = tech.split(/[,;|•]|\s\/\s/).map((s) => s.trim().replace(/\.$/, "")).filter((s) => s && s.length <= 40).slice(0, 30);
  const contactLine = field(/^(?:email|e-mail|contact)\s*:\s*(.+)$/i);
  const fromLine = contactLine ? EMAIL.exec(deobfuscate(contactLine))?.[0] ?? null : null;
  const anywhere = fromLine ?? EMAIL.exec(lines.join("\n"))?.[0] ?? null;
  const link = !anywhere && contactLine && /^https?:\/\/\S+$/i.test(contactLine) ? contactLine.slice(0, 300) : null;
  return { location, remote, skills, email: anywhere?.toLowerCase() ?? null, link };
}

export type HnRunResult = { month: string | null; threadId: number | null; posts: number; read: number; added: number; noContact: number; alreadyRead: number; leftForNextRun: number; dryRun: boolean; wouldAdd: number };

/**
 * One run over the current thread. dryRun: reads Hacker News only, writes nothing and reads no database (the owner's check).
 */
export async function runHnFeed(opts: { get?: HnGet; now?: Date; dryRun?: boolean; budgetMs?: number; maxItems?: number; pauseMs?: number } = {}): Promise<HnRunResult> {
  const get = opts.get ?? hnGet;
  const now = opts.now ?? new Date();
  const dryRun = opts.dryRun ?? false;
  const pause = opts.pauseMs ?? PAUSE_MS;
  const deadline = Date.now() + (opts.budgetMs ?? BUDGET_MS);
  const maxItems = opts.maxItems ?? MAX_ITEMS_PER_RUN;
  const out: HnRunResult = { month: null, threadId: null, posts: 0, read: 0, added: 0, noContact: 0, alreadyRead: 0, leftForNextRun: 0, dryRun, wouldAdd: 0 };
  const thread = await findThread(get);
  if (!thread) return out;
  out.month = thread.month;
  out.threadId = thread.id;
  out.posts = thread.kids.length;
  const seen = dryRun ? new Set<string>() : new Set((await prisma.hnSeen.findMany({ where: { idHash: { in: thread.kids.map(seenHash) } }, select: { idHash: true } })).map((s) => s.idHash));
  for (const id of thread.kids) {
    const h = seenHash(id);
    if (seen.has(h)) { out.alreadyRead++; continue; }
    if (out.read >= maxItems || Date.now() > deadline) { out.leftForNextRun++; continue; }
    if (out.read > 0 && pause) await new Promise((r) => setTimeout(r, pause));
    let item: { id?: number; by?: string; text?: string; deleted?: boolean; dead?: boolean; parent?: number } | null;
    try { item = (await get(`item/${id}.json`)) as typeof item; } catch { out.leftForNextRun++; continue; } // tried again next run
    out.read++;
    const p = item && !item.deleted && !item.dead && item.by && item.text && item.parent === thread.id ? parsePost(item.text) : null;
    if (!p || (!p.email && !p.link)) {
      out.noContact++;
      if (!dryRun) await prisma.hnSeen.upsert({ where: { idHash: h }, create: { idHash: h }, update: {} });
      continue;
    }
    if (dryRun) { out.wouldAdd++; continue; }
    const country = p.location ? openingCountry({ country: null, location: p.location, remote: false, companyCountry: null }) : "";
    const created = await prisma.worker.createMany({
      data: [{
        source: "HACKER_NEWS",
        name: item!.by!.slice(0, 60),
        location: p.location,
        country: country && country !== "unknown" && country !== "Remote" ? country : null,
        category: categoryOf(p.skills.join(", ")),
        skills: p.skills,
        remote: p.remote,
        openTo: p.remote ? ["Remote jobs"] : [],
        contactEmail: p.email,
        contactLink: p.link,
        hnItemId: id,
        hnMonth: thread.month,
        postUrl: `https://news.ycombinator.com/item?id=${id}`,
        createdAt: now,
        expiresAt: new Date(now.getTime() + SIX_MONTHS_MS),
      }],
      skipDuplicates: true,
    });
    out.added += created.count;
    await prisma.hnSeen.upsert({ where: { idHash: h }, create: { idHash: h }, update: {} });
  }
  return out;
}
