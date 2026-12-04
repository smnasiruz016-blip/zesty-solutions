import type { Metadata } from "next";
import "./admin.css";

// The whole admin is private: never indexed, never cached (next.config.ts adds no-store and X-Robots-Tag too).
export const metadata: Metadata = { title: "Zesty admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
