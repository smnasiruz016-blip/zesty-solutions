// RR-436 · the deploy date, for the privacy notice's "Last updated" (command point 9). next.config.ts stamps ZESTY_BUILD_DATE
// when the site is built, and a Vercel deployment is a build, so this is the day the version went live.
const stamp = process.env.ZESTY_BUILD_DATE;
const when = stamp && !Number.isNaN(Date.parse(stamp)) ? new Date(stamp) : new Date();

/** e.g. "8 December 2026" (the notice's own date style) */
export const DEPLOY_DATE = when.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
