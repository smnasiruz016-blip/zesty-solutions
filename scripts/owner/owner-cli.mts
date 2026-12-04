// The common start of every owner command: the database address from a hidden prompt (or a pipe, never shown), the mode
// line, and a Neon address reached over port 443 (scripts/owner/db-443.mts). Writes need --confirm AND ZESTY_DB_WRITE=yes.
import { isNeon, ownerPrisma } from "./db-443.mts";
import { describeDb, hiddenPrompt, piped, writeAllowed } from "./prompt.mts";

export async function openOwnerDb(argv = process.argv.slice(2)) {
  const write = writeAllowed(argv);
  const url = (await hiddenPrompt("Database address (Neon connection string; hidden): ")).trim();
  if (!/^postgres(ql)?:\/\//.test(url)) {
    console.error("That is not a postgres address. Nothing was done.");
    process.exit(1);
  }
  console.log(`Database: ${piped ? "(given through a pipe — not shown)" : describeDb(url)}${isNeon(url) ? " · over port 443" : ""}`);
  console.log(write ? "Mode: WRITE (--confirm and ZESTY_DB_WRITE=yes are both set)" : "Mode: dry run (nothing is written)");
  return { db: ownerPrisma(url), url, write };
}

/** An error line the owner may see: never an address. */
export const safeError = (e: unknown) => `${(e as Error)?.name ?? "Error"}: ${String((e as Error)?.message ?? e).replace(/postgres(ql)?:\/\/\S+/g, "<address hidden>").replace(/[\w.-]+\.neon\.tech/g, "<neon host hidden>").slice(0, 300)}`;
