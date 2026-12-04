// The agency's public details (Zesty_Content_2026-12-04.md, from the founder's LinkedIn, confirmed by the owner).
// Details not yet supplied stay as visible [brackets] — never invent them. Fill each one here, in one commit, when it arrives.
// scripts/gates/public-repo-gate.mjs allows only these business details in the repo — never a person's private contact data.
export const COMPANY_NAME = "The Zesty Solutions";
export const TAGLINE = "Top Talent, Zero Hassle. That's Zesty.";
export const OEP_LICENCE = "[number]";
export const OFFICE_ADDRESS = "[Full address]"; // the street address is still to be supplied
export const OFFICE_AREA = "DHA Phase 8, Lahore";
export const PHONE = "[Phone]";
export const CONTACT_EMAIL = "hiring@thezestysolutions.com";
export const FOUNDER_NAME = "Saniha Nadeem";
export const FOUNDER_TITLE = "Founder & CEO";
export const FOUNDER_LINKEDIN = "https://www.linkedin.com/in/saniha-nadeem-157117186";
/**
 * THE ONE SETTING for the site's public address: canonical URL (metadataBase), robots, the radar's user-agent, invite links,
 * owner-script messages. Owner decision (RR-431c, 4 Dec 2026): the site goes live on the almiworld subdomain first; the .com
 * follows when the site is complete. To switch, change this one line to "thezestysolutions.com" (and see
 * _handoffs/RR-431b_report.md §9 for the Vercel/GoDaddy steps). tests/unit/site-url.test.mts fails if the host is written
 * anywhere else.
 */
export const SITE_HOST = "thezestysolutions.almiworld.com";
export const SITE_URL = `https://${SITE_HOST}`;
