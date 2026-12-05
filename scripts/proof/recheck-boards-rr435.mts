// RR-435 · point 6: re-check ONCE the five boards that were BROKEN on the RR-434 production run, through the radar's own readers
// (src/lib/radar/adapters.ts), one board at a time with a pause. Public job feeds only; nothing is written anywhere.
//   npx tsx scripts/proof/recheck-boards-rr435.mts
import { fetchBoard } from "../../src/lib/radar/adapters.ts";
import type { Ats } from "@prisma/client";

const BOARDS: [string, Exclude<Ats, "MANUAL">, string][] = [
  ["Binance", "LEVER", "binance"],
  ["OKX", "GREENHOUSE", "okx"],
  ["Invisible Technologies", "GREENHOUSE", "invisibletech"],
  ["Toloka", "GREENHOUSE", "toloka"],
  ["Hostaway", "RECRUITEE", "hostaway"],
];
for (const [name, ats, token] of BOARDS) {
  const t0 = Date.now();
  const r = await fetchBoard(ats, token);
  const ms = Date.now() - t0;
  console.log(r.ok ? `${name} (${ats}:${token}): OK — ${r.jobs.length} jobs${r.partial ? " (partial)" : ""} · ${ms} ms` : `${name} (${ats}:${token}): BROKEN ${r.kind} — ${r.detail} · ${ms} ms`);
  await new Promise((res) => setTimeout(res, 1500));
}
