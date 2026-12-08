// The agency's public details. RR-436 (owner + Saniha decisions, 8 Dec 2026): the real address, WhatsApp/phone and email, and
// the founder's title. scripts/gates/public-repo-gate.mjs allows the business phone ONLY in this file, and only these business
// details — never a person's private contact data. The licence and the stat strip are switched in src/lib/site-settings.ts.
export const COMPANY_NAME = "The Zesty Solutions";
export const OFFICE_ADDRESS = "89-D Broadway, DHA Phase 8, Lahore, Pakistan";
export const PHONE = "+92 301 0048257";
/** the same number for wa.me links: country code and number, digits only */
export const WHATSAPP_NUMBER = "923010048257";
export const CONTACT_EMAIL = "hiring@thezestysolutions.com";
export const FOUNDER_NAME = "Saniha Nadeem";
export const FOUNDER_TITLE = "Founder, The Zesty Solutions";
export const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/saniha-nadeem-157117186/";
/** RR-436 · LinkedIn's own share link (a link the visitor clicks; nothing is sent by the site, and the radar never reads it) */
export const LINKEDIN_SHARE = "https://www.linkedin.com/sharing/share-offsite/?url=";
/**
 * THE ONE SETTING for the site's public address: canonical URL (metadataBase), robots, the radar's user-agent, invite links,
 * owner-script messages. Owner decision (RR-431c, 4 Dec 2026): the site goes live on the almiworld subdomain first; the .com
 * follows when the site is complete. To switch, change this one line to "thezestysolutions.com" (and see
 * _handoffs/RR-431b_report.md §9 for the Vercel/GoDaddy steps). tests/unit/site-url.test.mts fails if the host is written
 * anywhere else.
 */
export const SITE_HOST = "thezestysolutions.almiworld.com";
export const SITE_URL = `https://${SITE_HOST}`;

/** a wa.me chat link to the agency with a prefilled text (the visitor's own WhatsApp opens; the site sends nothing) */
export const whatsappLink = (text: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
