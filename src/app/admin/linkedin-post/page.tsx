// RR-436 point 11 · "LinkedIn post": Content Pack §5's template filled from today's newly published or still-open Zesty jobs
// (1–5, newest first), with "Copy". On a day with no confirmed job there is no post. The system posts nothing: staff copy it.
import { requireAdmin } from "@/lib/auth/session";
import { linkedinPost, MAX_JOBS } from "@/lib/linkedin-post";
import { readPublicJobs } from "@/lib/public-jobs";
import { SITE_URL } from "@/lib/site";
import { CopyReply } from "../_copy";
import { AdminShell, pktDay } from "../_ui";

export default async function LinkedInPostPage() {
  const me = await requireAdmin();
  const { jobs } = await readPublicJobs(); // published and not past the closing date, newest first
  const use = (jobs ?? []).slice(0, MAX_JOBS);
  const post = linkedinPost(use, SITE_URL);
  const almi = linkedinPost(use, SITE_URL, { almiworld: true });
  return (
    <AdminShell name={me.name} active="/admin/linkedin-post">
      <h1>LinkedIn post</h1>
      <p className="muted" style={{ margin: 0 }}>
        Filled from the newest {MAX_JOBS} published Zesty jobs that are still open. Copy it, check it, and post it yourself on LinkedIn: the system posts nothing.
      </p>
      {post && almi ? (
        <>
          <div className="panel" data-post-jobs={use.length}>
            <strong>Jobs in this post ({use.length})</strong>
            <ul style={{ margin: "8px 0 0", paddingLeft: 20 }}>{use.map((j) => <li key={j.id}>{j.title} · {j.employer} · closes {pktDay(j.closingDate)}</li>)}</ul>
          </div>
          <div data-linkedin-post="" style={{ whiteSpace: "pre-wrap" }}><CopyReply label="Post from Zesty's page" text={post} /></div>
          <div style={{ whiteSpace: "pre-wrap" }}><CopyReply label="Post from AlmiWorld's page" text={almi} /></div>
        </>
      ) : (
        <p className="panel" data-linkedin-post="none">No post today: no Zesty job is published and open.</p>
      )}
    </AdminShell>
  );
}
