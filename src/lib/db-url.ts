// The database address the app uses at runtime, mapped from what the Vercel Marketplace Neon integration sets.
// The integration sets DATABASE_URL to Neon's POOLED address (PgBouncer, transaction mode) with Neon's copy-paste
// parameters. Prisma on Vercel needs `pgbouncer=true` there (no prepared statements across pooled connections), and
// `channel_binding=require` fails through the pooler. So the mapping is done here, in code, and no secret is ever copied
// by hand. A direct (non-pooler) address is returned unchanged. Nothing here prints or logs the address.
export function runtimeDatabaseUrl(raw: string | undefined): string | undefined {
  if (!raw) return raw;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return raw;
  }
  if (!/^postgres(ql)?:$/.test(u.protocol)) return raw;
  u.searchParams.delete("channel_binding");
  if (u.hostname.includes("-pooler")) u.searchParams.set("pgbouncer", "true");
  if (!u.searchParams.has("sslmode") && !/^(127\.0\.0\.1|localhost)$/.test(u.hostname)) u.searchParams.set("sslmode", "require");
  return u.toString();
}
