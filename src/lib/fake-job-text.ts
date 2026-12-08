// RR-436 point 8 · "How to spot a fake job offer": Content Pack §4, WORD FOR WORD (docs/content-pack-v1.md; checked by
// scripts/gates/rr436-text-gate.mts). With the licence OFF (src/lib/site-settings.ts), point 2 keeps the advice to check any
// agency's OEP licence with the Bureau but drops its last sentence "Ours is [OEP licence number]."; with it ON, that sentence
// prints the number. Markdown bold (**…**) marks each point's lead-in.
import { LICENCE } from "./site-settings";

export const FAKE_JOB = {
  title: "How to spot a fake job offer",
  intro: "Fake job offers cost people money and sometimes much more. Before you send money or documents to anyone, check these points.",
  points: [
    '**You should never pay to apply.** A real employer or licensed agency does not ask for an "application fee", "registration fee" or "file charges" before you have a real, written offer. We never charge job seekers anything.',
    "**Check the licence.** Anyone who sends workers abroad from Pakistan must hold an Overseas Employment Promoter (OEP) licence from the Bureau of Emigration & Overseas Employment. Ask for the licence number, and check it with the Bureau (beoe.gov.pk) or a Protector of Emigrants office.",
    "**Get the offer in writing.** A real offer names the employer, the job, the salary, the city and the contract length. A WhatsApp voice note is not an offer.",
    '**Be careful with "too good to be true".** A very high salary, no interview, or "visa guaranteed in 3 days" are warning signs.',
    "**Never hand over your original passport** to someone who is not a licensed agency or the embassy.",
    "**Check the email address.** Real companies write from their own domain, not from a free email address, and their website matches the company name.",
    "**If something feels wrong, stop and ask.** You can email us at hiring@thezestysolutions.com and we will tell you honestly what we see.",
  ],
  /** the pack's last sentence of point 2; printed only when the licence is on, with the number */
  ours: "Ours is [OEP licence number].",
  footer: "The Zesty Solutions only posts jobs that the employer has confirmed to us. Every job shows its closing date.",
} as const;

/** the seven points as the page prints them, the licence switch applied */
export function fakeJobPoints(licence: { on: boolean; number: string } = LICENCE): string[] {
  return FAKE_JOB.points.map((p, i) => (i === 1 && licence.on && licence.number ? `${p} ${FAKE_JOB.ours.replace("[OEP licence number]", licence.number)}` : p));
}
