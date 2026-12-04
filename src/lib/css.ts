import type { CSSProperties } from "react";

// The approved promo page was written with inline CSS. css("a:b;c:d") keeps those declarations word for word in the JSX, so
// the Next.js page matches the concept exactly (and any later diff against it stays readable).
const cache = new Map<string, CSSProperties>();

export function css(text: string): CSSProperties {
  const hit = cache.get(text);
  if (hit) return hit;
  const out: Record<string, string> = {};
  for (const decl of text.split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim();
    const value = decl.slice(i + 1).trim();
    if (!prop || !value) continue;
    const key = prop.startsWith("--") ? prop : prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    out[key] = value;
  }
  cache.set(text, out as CSSProperties);
  return out as CSSProperties;
}
