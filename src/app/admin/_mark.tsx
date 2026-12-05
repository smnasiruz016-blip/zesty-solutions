// RR-434 · the one-click "Mark contacted" button on every worker (src/app/admin/_actions/supply.ts markContacted). Nothing is sent.
import { FOLLOW } from "@/lib/supply/text-rr434";
import { markContacted } from "./_actions/supply";

export function MarkContacted({ workerKey, from, contactedOn }: { workerKey: string; from: string; contactedOn?: string | null }) {
  return (
    <form action={markContacted} style={{ display: "inline" }} data-mark-contacted={workerKey}>
      <input type="hidden" name="key" value={workerKey} />
      <input type="hidden" name="from" value={from} />
      <button type="submit" className="g" title={contactedOn ? `Last marked contacted: ${contactedOn}` : undefined}>{FOLLOW.markContacted}</button>
    </form>
  );
}
