// RR-432 · "Manage or delete my application". The private link is /my-application#<secret>: the part after "#" never leaves the
// browser in the address, so it is in no server log; ManageClient sends it in a POST body. Without a secret this page says how to
// ask for deletion by email (the privacy notice's other route).
import type { Metadata } from "next";
import "../forms.css";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { NAMES } from "@/lib/forms-text";
import { ManageClient } from "./ManageClient";

export const metadata: Metadata = { title: "Manage or delete my application — The Zesty Solutions", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function MyApplicationPage() {
  return (
    <>
      <SiteHeader />
      <main className="wrap zf-page">
        <h1>{NAMES.manageLink}</h1>
        <ManageClient />
      </main>
      <SiteFooter />
    </>
  );
}
