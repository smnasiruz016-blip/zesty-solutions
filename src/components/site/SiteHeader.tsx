// The top of every public page other than the home page: the AlmiWorld family bar, then Zesty's own short header.
import { AlmiWorldBar } from "@/components/almiworld/AlmiWorldBar";
import { css } from "@/lib/css";
import { NAMES } from "@/lib/forms-text";

export function SiteHeader() {
  return (
    <>
      <AlmiWorldBar />
      <header className="wrap" style={css("display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-top:18px;padding-bottom:18px")}>
        <a href="/" aria-label="The Zesty Solutions home" className="disp" style={css("text-decoration:none;color:var(--ink);font-weight:800;font-size:22px")}>The Zesty <span style={css("color:var(--violet)")}>Solutions</span></a>
        <nav aria-label="Zesty" style={css("display:flex;flex-wrap:wrap;gap:4px;align-items:center")}>
          <a href="/#jobs" style={css("padding:10px 12px;text-decoration:none;color:var(--ink);font-weight:500")}>Jobs</a>
          <a href="/request-talent" style={css("padding:10px 12px;text-decoration:none;color:var(--ink);font-weight:500")}>{NAMES.requestTalent}</a>
          <a href="/apply" className="btn btn-zest">{NAMES.sendCv}</a>
        </nav>
      </header>
    </>
  );
}
