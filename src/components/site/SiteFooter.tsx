// RR-436 · the public footer (every public page; never the admin): the white logo on the dark purple, the real contact details,
// LinkedIn as the ONLY social link (Saniha's profile), the privacy notice, "Delete my data", "How to spot a fake job offer",
// the AlmiWorld family line — and the floating "Chat on WhatsApp" button, which therefore shows on public pages only.
// With the licence OFF (src/lib/site-settings.ts) no licence number or licence claim is printed here.
import { ALMIWORLD_FAMILY } from "@/lib/almiworld-family";
import { NAMES } from "@/lib/forms-text";
import { FAKE_JOB_TITLE, MENU, WHATSAPP } from "@/lib/rr436-text";
import { LICENCE } from "@/lib/site-settings";
import { COMPANY_NAME, CONTACT_EMAIL, FOUNDER_LINKEDIN, OFFICE_ADDRESS, PHONE, whatsappLink } from "@/lib/site";
import { Icon } from "./Icon";
import { MENU_HREF } from "./SiteHeader";

export function SiteFooter() {
  return (
    <>
      <footer className="zf-foot" id="site-footer">
        <div className="wrap zf-foot-in">
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/zesty-logo-white-512.png" alt={COMPANY_NAME} width={180} height={180} style={{ width: 150, height: "auto" }} />
            {LICENCE.on && LICENCE.number ? <span>OEP Licence No. {LICENCE.number}</span> : null}
          </div>
          <div>
            <h3>{MENU[6]}</h3>
            <ul>
              <li>{OFFICE_ADDRESS}</li>
              <li><a href={whatsappLink(WHATSAPP.greeting)} target="_blank" rel="noopener noreferrer">{PHONE}</a></li>
              <li><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></li>
              <li><a href={FOUNDER_LINKEDIN} target="_blank" rel="noopener noreferrer" data-social="linkedin">LinkedIn</a></li>
            </ul>
          </div>
          <div>
            <h3>{COMPANY_NAME}</h3>
            <ul>
              {MENU.slice(0, 6).map((m) => <li key={m}><a href={MENU_HREF[m]}>{m}</a></li>)}
              <li><a href="/request-talent">{NAMES.requestTalent}</a></li>
            </ul>
          </div>
          <div>
            <h3>Good to know</h3>
            <ul>
              <li><a href="/how-to-spot-a-fake-job-offer">{FAKE_JOB_TITLE}</a></li>
              <li><a href="/privacy">Privacy notice</a></li>
              <li><a href="/my-application">{NAMES.deleteMyData}</a></li>
              <li><a href={ALMIWORLD_FAMILY.home} data-almiworld-family-link="">Part of the AlmiWorld family</a></li>
            </ul>
          </div>
        </div>
        <div className="wrap zf-foot-bottom">Job seekers never pay a fee.</div>
      </footer>
      <a className="wa-float" href={whatsappLink(WHATSAPP.greeting)} target="_blank" rel="noopener noreferrer" data-wa-float="">
        <Icon name="chat" size={22} />
        <span className="wa-label">{WHATSAPP.button}</span>
      </a>
    </>
  );
}
