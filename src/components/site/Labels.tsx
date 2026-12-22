// One block of labels for search engines (JSON-LD). It shows nothing on the page; the facts come from src/lib/labels.ts.
import { labelText } from "@/lib/labels";

export function Labels({ data }: { data: Record<string, unknown> | null }) {
  return data ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: labelText(data) }} /> : null;
}
