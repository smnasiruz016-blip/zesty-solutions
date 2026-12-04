import { requireAdmin } from "@/lib/auth/session";
import { DEFAULT_IT_KEYWORDS } from "@/lib/radar/keywords";
import { getItKeywords } from "@/lib/radar/settings";
import { saveKeywordsAction } from "../_actions/radar";
import { AdminShell, Flash, one, type SP } from "../_ui";

export default async function Settings({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const keywords = await getItKeywords();
  return (
    <AdminShell name={me.name} active="/admin/settings">
      <h1>IT keywords</h1>
      <Flash msg={one(sp.msg).slice(0, 300)} />
      <form action={saveKeywordsAction} className="panel">
        <p className="muted" style={{ margin: 0 }}>
          An opening counts as an IT role when its title contains one of these words (whole words, any case). One per line or
          comma-separated. The change applies at once to «New today» and «Openings»; nothing is fetched again.
        </p>
        <textarea name="keywords" defaultValue={keywords.join("\n")} style={{ minHeight: 360, fontFamily: "ui-monospace, monospace" }} />
        <div className="row"><button className="z" type="submit">Save keywords</button><span className="muted">{keywords.length} keywords</span></div>
      </form>
      <details className="panel">
        <summary>The starting list</summary>
        <p className="muted" style={{ margin: 0 }}>{DEFAULT_IT_KEYWORDS.join(", ")}</p>
      </details>
    </AdminShell>
  );
}
