// RR-436 · the top of EVERY public page (home included): the AlmiWorld family bar with its Home button, then Zesty's header with
// the real logo (colour on light) and the menu the command gives, in its order. On a phone the menu folds into a <details>
// panel: no JavaScript needed to open it.
import { AlmiWorldBar } from "@/components/almiworld/AlmiWorldBar";
import { Labels } from "@/components/site/Labels";
import { organizationLabels } from "@/lib/labels";
import { MENU } from "@/lib/rr436-text";
import { COMPANY_NAME } from "@/lib/site";

/** where each menu item goes (MENU, in order: Services · About · For Employers · Find Jobs · Jobs worldwide · Upload CV · Contact) */
export const MENU_HREF: Record<(typeof MENU)[number], string> = {
  Services: "/#services",
  About: "/#about",
  "For Employers": "/#employers",
  "Find Jobs": "/#jobs",
  "Jobs worldwide": "/jobs-worldwide",
  "Upload CV": "/apply",
  Contact: "/contact",
};

export function SiteHeader() {
  return (
    <>
      <Labels data={organizationLabels()} />
      <AlmiWorldBar />
      <header className="zh" data-zesty-header="">
        <div className="wrap zh-in">
          <a href="/" className="zh-logo" aria-label={`${COMPANY_NAME} home`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/zesty-mark-96.png" alt="" width={40} height={40} />
            <span>{COMPANY_NAME}</span>
          </a>
          <nav className="zh-nav" aria-label="Zesty">
            {MENU.map((m) => (
              <a key={m} href={MENU_HREF[m]} className={m === "Contact" ? "zh-cta" : undefined}>{m}</a>
            ))}
          </nav>
          <details className="zh-mob">
            <summary aria-label="Menu">Menu ☰</summary>
            <nav className="zh-mob-panel" aria-label="Zesty (phone)">
              {MENU.map((m) => <a key={m} href={MENU_HREF[m]}>{m}</a>)}
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}
