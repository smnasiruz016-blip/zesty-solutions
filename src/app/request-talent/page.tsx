// RR-432 · "Request talent": the company form.
import type { Metadata } from "next";
import "../forms.css";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { REQUEST } from "@/lib/forms-text";
import { RequestForm } from "./RequestForm";

export const metadata: Metadata = { title: "Request talent — The Zesty Solutions", alternates: { canonical: "/request-talent" } };

export default function RequestTalentPage() {
  return (
    <>
      <SiteHeader />
      <main className="wrap zf-page">
        <h1>{REQUEST.heading}</h1>
        <p className="zf-sub">{REQUEST.subLine}</p>
        <RequestForm />
      </main>
      <SiteFooter />
    </>
  );
}
