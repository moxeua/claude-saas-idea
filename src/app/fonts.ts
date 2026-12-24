import localFont from "next/font/local";

/**
 * The two typefaces, served from our own address. The Latin files are asked for at once, and the stand-in shown until
 * then is stretched to the same width (for headings in globals.css), so that nothing jumps. Letters such as ř or ở come from files of their own,
 * which are only loaded when a name needs them.
 */
export const head = localFont({ src: "../../node_modules/@fontsource-variable/hepta-slab/files/hepta-slab-latin-wght-normal.woff2", variable: "--font-hepta", weight: "1 900", display: "swap", adjustFontFallback: false });
export const sans = localFont({ src: "../../node_modules/@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2", variable: "--font-public", weight: "100 900", display: "swap", adjustFontFallback: "Arial" });
const headMore = localFont({ src: "../../node_modules/@fontsource-variable/hepta-slab/files/hepta-slab-latin-ext-wght-normal.woff2", variable: "--font-hepta-more", weight: "1 900", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2C60-2C7F,U+A720-A7FF" }] });
const sansMore = localFont({ src: "../../node_modules/@fontsource-variable/public-sans/files/public-sans-latin-ext-wght-normal.woff2", variable: "--font-public-more", weight: "100 900", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2C60-2C7F,U+A720-A7FF" }] });
const headViet = localFont({ src: "../../node_modules/@fontsource-variable/hepta-slab/files/hepta-slab-vietnamese-wght-normal.woff2", variable: "--font-hepta-viet", weight: "1 900", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+01A0-01A1,U+01AF-01B0,U+1EA0-1EF1" }] });
const sansViet = localFont({ src: "../../node_modules/@fontsource-variable/public-sans/files/public-sans-vietnamese-wght-normal.woff2", variable: "--font-public-viet", weight: "100 900", preload: false, adjustFontFallback: false, declarations: [{ prop: "unicode-range", value: "U+01A0-01A1,U+01AF-01B0,U+1EA0-1EF1" }] });

export const fonts = [head, sans, headMore, sansMore, headViet, sansViet].map((f) => f.variable).join(" ");
