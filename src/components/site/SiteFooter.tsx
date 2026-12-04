// The public footer (home and every public page). RR-432: the privacy notice and "Delete my data" are real links now (they said
// "(coming soon)"), and the AlmiWorld family line links to almiworld.com.
import { css } from "@/lib/css";
import { ALMIWORLD_FAMILY } from "@/lib/almiworld-family";
import { NAMES } from "@/lib/forms-text";
import { CONTACT_EMAIL, FOUNDER_LINKEDIN, FOUNDER_NAME, FOUNDER_TITLE, OEP_LICENCE, OFFICE_ADDRESS, OFFICE_AREA, PHONE, SITE_HOST } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer id="contact" style={css("background:var(--ink);color:#C9C4E6")}>
      <div className="wrap" style={css("padding-top:44px;padding-bottom:44px;display:flex;flex-wrap:wrap;gap:28px;justify-content:space-between;font-size:14px;line-height:1.6")}>
        <div style={css("display:flex;flex-direction:column;gap:4px")}><span className="disp" style={css("color:#fff;font-weight:700;font-size:18px")}>The Zesty <span style={css("color:#A78BFA")}>Solutions</span></span><span>{FOUNDER_TITLE}: {FOUNDER_NAME}</span><span>{OFFICE_ADDRESS}, {OFFICE_AREA} · {PHONE}</span><span><a href={`mailto:${CONTACT_EMAIL}`} style={css("color:#C4B5FD")}>{CONTACT_EMAIL}</a> · <a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" style={css("color:#C4B5FD")}>LinkedIn</a></span><span>OEP Licence No. {OEP_LICENCE}</span><span>{SITE_HOST}</span></div>
        <div style={css("display:flex;flex-direction:column;gap:4px;max-width:420px")}>
          <span style={css("color:#fff;font-weight:600")}>An AlmiWorld partner agency</span>
          <span>AlmiWorld works directly with this licensed agency. Job seekers never pay a fee.</span>
          <a href="/privacy" style={css("color:#C4B5FD")}>Privacy notice</a>
          <a href="/my-application" style={css("color:#C4B5FD")}>{NAMES.deleteMyData}</a>
          <a href={ALMIWORLD_FAMILY.home} data-almiworld-family-link="" style={css("color:#C4B5FD")}>Part of the AlmiWorld family</a>
        </div>
      </div>
    </footer>
  );
}
