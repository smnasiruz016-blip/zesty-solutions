// RR-436 point 4 · the contact page: address, WhatsApp button, email, and the Request talent form link. No map embed.
import type { Metadata } from "next";
import "../forms.css";
import { Icon } from "@/components/site/Icon";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { NAMES } from "@/lib/forms-text";
import { CONTACT_PAGE, WHATSAPP } from "@/lib/rr436-text";
import { CONTACT_EMAIL, OFFICE_ADDRESS, PHONE, whatsappLink } from "@/lib/site";

export const metadata: Metadata = { title: "Contact — The Zesty Solutions", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  const row = { padding: 22, display: "flex", gap: 16, alignItems: "flex-start" } as const;
  return (
    <>
      <SiteHeader />
      <main className="wrap zf-page" data-contact="">
        <h1>{CONTACT_PAGE.heading}</h1>
        <div style={{ display: "grid", gap: 14 }}>
          <div className="card" style={row}>
            <span className="icon-box"><Icon name="pin" /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><strong>{CONTACT_PAGE.address}</strong><span data-address="">{OFFICE_ADDRESS}</span></span>
          </div>
          <div className="card" style={row}>
            <span className="icon-box"><Icon name="chat" /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 10 }}><strong>{CONTACT_PAGE.whatsapp}</strong><span>{PHONE}</span>
              <a className="btn btn-zest" href={whatsappLink(WHATSAPP.greeting)} target="_blank" rel="noopener noreferrer" data-contact-whatsapp="" style={{ alignSelf: "flex-start" }}>{WHATSAPP.button}</a></span>
          </div>
          <div className="card" style={row}>
            <span className="icon-box"><Icon name="mail" /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 4 }}><strong>{CONTACT_PAGE.email}</strong><a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></span>
          </div>
          <div className="card" style={{ ...row, background: "var(--pink)" }}>
            <span className="icon-box" style={{ background: "#FFFFFF" }}><Icon name="briefcase" /></span>
            <span style={{ display: "flex", flexDirection: "column", gap: 10 }}><strong>{CONTACT_PAGE.requestLead}</strong>
              <a className="btn btn-dark" href="/request-talent" style={{ alignSelf: "flex-start" }}>{NAMES.requestTalent}</a></span>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
