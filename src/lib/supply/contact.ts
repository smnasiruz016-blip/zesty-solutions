// RR-433 · the contact texts (src/lib/supply/text.ts CONTACT) with their [brackets] filled from the record. A value that is
// missing leaves its [bracket] visible, so Saniha sees what to fill before she sends. The system never sends anything.
import { CONTACT } from "./text";

export type Fill = Partial<Record<"Name" | "Job title" | "Company" | "Location" | "N" | "Month Year" | "Apply link", string | number | null | undefined>>;

export function fill(template: string, values: Fill): string {
  return template.replace(/\[(Name|Job title|Company|Location|N|Month Year|Apply link)\]/g, (all, key: keyof Fill) => {
    const v = values[key];
    return v === null || v === undefined || String(v).trim() === "" ? all : String(v).trim();
  });
}

export type Message = { to: string; subject: string; body: string };

export function message(kind: keyof Omit<typeof CONTACT, "email" | "whatsapp">, to: string | null | undefined, values: Fill): Message {
  const t = CONTACT[kind];
  return { to: to?.trim() ?? "", subject: fill(t.subject, values), body: fill(t.body, values) };
}

type W = { name: string; email: string | null; source: string; hnMonth: string | null };
type D = { title: string; company: string; location: string };

/** a) to a company about an opening, with the number of workers who fit it */
export const toCompany = (d: D, fitting: number) => message("toCompany", null, { "Job title": d.title, Company: d.company, Location: d.location, N: fitting });
/** b) first contact with a Hacker News worker, naming one opening that may fit (or [brackets] when none does) */
export const toHnWorker = (w: W, example: D | null, applyLink: string) => message("toHnWorker", w.email, { Name: w.name, "Month Year": w.hnMonth, "Job title": example?.title, Company: example?.company, "Apply link": applyLink });
/** c) to a worker in our list about one job */
export const toWorkerAboutJob = (w: W, d: D | null) => message("toWorkerAboutJob", w.email, { Name: w.name, "Job title": d?.title, Company: d?.company, Location: d?.location });

/** a mailto: link that opens the user's own email program with the subject and text filled in */
export function mailto(m: Message): string {
  return `mailto:${encodeURIComponent(m.to).replace(/%40/g, "@")}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
}
