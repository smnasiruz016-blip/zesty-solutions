// OWNER ONLY · make the first admin account (role OWNER). Every later account comes from an invite link in Admin → Team.
//   Dry run (default):  npx.cmd tsx scripts/owner/create-admin.mts --email you@example.com --name "Your Name"
//   Write:              $env:ZESTY_DB_WRITE="yes"; npx.cmd tsx scripts/owner/create-admin.mts --email you@example.com --name "Your Name" --confirm
// The database address and the password are typed into hidden prompts. Neither is printed, logged or stored anywhere but as
// the bcrypt hash of the password in the database. A Neon address is reached over port 443 (scripts/owner/db-443.mts).
import { hashPassword, passwordProblem } from "../../src/lib/auth/password.ts";
import { isNeon, ownerPrisma } from "./db-443.mts";
import { arg, describeDb, hiddenPrompt, piped, writeAllowed } from "./prompt.mts";

// the owner types the address and the password at a keyboard: this script never takes them from a pipe
if (piped) {
  console.error("Run this in a terminal window and type the answers: create-admin never reads from a pipe. Nothing was done.");
  process.exit(1);
}

const argv = process.argv.slice(2);
const write = writeAllowed(argv);
const email = (arg(argv, "email") ?? "").trim().toLowerCase();
const name = (arg(argv, "name") ?? "").trim();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) {
  console.error('Usage: npx.cmd tsx scripts/owner/create-admin.mts --email you@example.com --name "Your Name" [--confirm]');
  process.exit(1);
}

const url = (await hiddenPrompt("Database address (Neon connection string; hidden): ")).trim();
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("That is not a postgres address. Nothing was done.");
  process.exit(1);
}
console.log(`Database: ${describeDb(url)}${isNeon(url) ? " · over port 443" : ""}`);
console.log(write ? "Mode: WRITE (--confirm and ZESTY_DB_WRITE=yes are both set)" : "Mode: dry run (nothing is written)");

const db = ownerPrisma(url); // Neon over port 443 (scripts/owner/db-443.mts)
try {
  const existing = await db.adminUser.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    console.log(`An account for ${email} already exists. Nothing to do.`);
    process.exit(0);
  }
  const owners = await db.adminUser.count({ where: { role: "OWNER" } });
  console.log(`Accounts with the owner role now: ${owners}.`);
  if (!write) {
    console.log(`Dry run: would create the OWNER account ${email} («${name}»). To create it, set ZESTY_DB_WRITE=yes and add --confirm.`);
    process.exit(0);
  }
  const pw = await hiddenPrompt("Choose the password (hidden, at least 12 characters): ");
  const problem = passwordProblem(pw);
  if (problem) {
    console.error(`${problem} Nothing was written.`);
    process.exit(1);
  }
  if ((await hiddenPrompt("Type it again (hidden): ")) !== pw) {
    console.error("The two passwords are not the same. Nothing was written.");
    process.exit(1);
  }
  await db.adminUser.create({ data: { email, name, role: "OWNER", passwordHash: await hashPassword(pw) } });
  console.log(`Created the OWNER account ${email}. Sign in at /admin/login on the site (https://thezestysolutions.com/admin/login once its DNS is set)`);
} catch (e) {
  const msg = e instanceof Error ? e.message.split("\n").filter((l) => !/postgres(ql)?:\/\//.test(l)).slice(-2).join(" ") : "unknown error";
  console.error(`Failed: ${msg}`);
  process.exit(1);
} finally {
  await db.$disconnect();
}
