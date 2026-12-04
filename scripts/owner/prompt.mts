// Hidden prompts for the owner's scripts: what is typed is never shown, printed, logged or stored.
import { stdin, stdout } from "node:process";

/** True when the answer comes from a pipe (another program), not a keyboard. Nothing piped is ever shown. */
export const piped = !stdin.isTTY;

export function hiddenPrompt(question: string): Promise<string> {
  // Piped: read the first line of stdin, show nothing. Lets a value travel program → program without screen or disk.
  if (piped) {
    return new Promise((resolve, reject) => {
      let buf = "";
      stdin.setEncoding("utf8");
      const finish = () => { stdin.removeAllListeners("data"); stdin.pause(); resolve(buf.split(/\r?\n/)[0] ?? ""); };
      stdin.on("data", (c: string) => { buf += c; if (/\r?\n/.test(buf)) finish(); });
      stdin.on("end", finish);
      stdin.on("error", reject);
    });
  }
  return new Promise((resolve, reject) => {
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const done = (err?: Error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      stdout.write("\n");
      err ? reject(err) : resolve(value);
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return done();
        if (ch === "\u0003") return done(new Error("cancelled"));
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else if (ch >= " ") value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

/** What the owner may see about a database address: the host and database name only (never the user or password). */
export function describeDb(url: string): string {
  try {
    const u = new URL(url);
    if (!/^postgres(ql)?:$/.test(u.protocol)) return "(not a postgres address)";
    return `${u.hostname}/${u.pathname.replace(/^\//, "") || "(default)"}`;
  } catch {
    return "(not a valid address)";
  }
}

/** Writes need BOTH: the --confirm flag and ZESTY_DB_WRITE=yes in the environment. Anything else is a dry run. */
export function writeAllowed(argv: string[]): boolean {
  return argv.includes("--confirm") && process.env.ZESTY_DB_WRITE === "yes";
}

export function arg(argv: string[], name: string): string | null {
  const i = argv.indexOf(`--${name}`);
  if (i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--")) return argv[i + 1];
  const eq = argv.find((a) => a.startsWith(`--${name}=`));
  return eq ? eq.slice(name.length + 3) : null;
}
