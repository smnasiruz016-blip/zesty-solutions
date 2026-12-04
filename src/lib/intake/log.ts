// RR-432 · the ONLY log line the forms write. It carries where it happened and the error's NAME and CODE — never a message (which
// can quote input), never a form field, never a byte of a CV. scripts/gates/private-files-gate.mts fails the build if any other
// file of the forms calls console.*.
export function logFailure(where: string, e: unknown): void {
  const name = (e as { name?: string })?.name ?? "Error";
  const code = (e as { code?: string; errorCode?: string })?.code ?? (e as { errorCode?: string })?.errorCode ?? "";
  console.error(`intake ${where}: failed (${String(name).slice(0, 40)} ${String(code).slice(0, 20)})`.trim());
}
