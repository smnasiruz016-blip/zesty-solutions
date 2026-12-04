// RR-431c · the site's public address lives in ONE setting (src/lib/site.ts SITE_HOST), so moving from the almiworld subdomain
// to thezestysolutions.com later is a one-line change. This fails if the host is written anywhere else in the code that ships
// (src/, scripts/owner/). Mail addresses (@thezestysolutions.com) are not the site's address and are allowed.
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { SITE_HOST, SITE_URL } from "../../src/lib/site.ts";

const ROOT = join(import.meta.dirname, "..", "..");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.(m?tsx?|mjs|css)$/.test(f) ? [p] : []; });

test("the live address for now is the almiworld subdomain, over https", () => {
  assert.equal(SITE_HOST, "thezestysolutions.almiworld.com");
  assert.equal(SITE_URL, "https://thezestysolutions.almiworld.com");
});

test("no file but src/lib/site.ts names the site's host", () => {
  const files = [...walk(join(ROOT, "src")), ...walk(join(ROOT, "scripts", "owner"))].map((p) => relative(ROOT, p).split("\\").join("/"));
  const hits: string[] = [];
  for (const f of files) {
    if (f === "src/lib/site.ts") continue;
    readFileSync(join(ROOT, f), "utf8").split(/\r?\n/).forEach((line, i) => {
      if (/(?<![@\w.-])(www\.)?thezestysolutions\.(com|almiworld\.com)\b/.test(line)) hits.push(`${f}:${i + 1}`);
    });
  }
  assert.deepEqual(hits, [], `the site's host is written outside src/lib/site.ts — use SITE_HOST / SITE_URL: ${hits.join(", ")}`);
});
