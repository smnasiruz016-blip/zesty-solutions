// RR-436 · THE brand palette, from the logo: magenta #C717A2 and deep purple #4D0B6F as the main pair, soft tints, white and
// near-black text. No green accent. src/app/globals.css declares the same values as CSS variables (scripts/gates/rr436-text-gate.mts
// checks they are equal), and scripts/proof/contrast.mts computes every text/background pair from here: each must pass WCAG AA.
export const BRAND = {
  magenta: "#C717A2",
  purple: "#4D0B6F",
  /** the darker purple of the footer and the dark bands */
  night: "#2A0840",
  ink: "#1A1320",
  ink2: "#3D3448",
  muted: "#5E5468",
  bg: "#FFFFFF",
  /** soft tints */
  pink: "#FCEFF9",
  lilac: "#F4ECFA",
  line: "#EEE2F0",
  /** light text on the dark bands */
  onDark: "#F7E9F4",
  onDarkLink: "#F9C9EE",
} as const;

export type BrandKey = keyof typeof BRAND;

/** the CSS variable each colour is declared as in globals.css */
export const CSS_VAR: Record<BrandKey, string> = {
  magenta: "--magenta",
  purple: "--purple",
  night: "--night",
  ink: "--ink",
  ink2: "--ink2",
  muted: "--muted",
  bg: "--bg",
  pink: "--pink",
  lilac: "--lilac",
  line: "--line",
  onDark: "--on-dark",
  onDarkLink: "--on-dark-link",
};
