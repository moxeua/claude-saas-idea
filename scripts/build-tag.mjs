// Turns src/tag into the one small file that customers' websites load.
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { readFileSync } from "node:fs";

const outfile = process.argv[2] ?? "public/stub.js";
await build({ entryPoints: ["src/tag/index.ts"], outfile, bundle: true, minify: true, format: "iife", target: "es2020", legalComments: "none" });
const size = gzipSync(readFileSync(outfile)).length;
console.log(`${outfile}: ${(size / 1024).toFixed(1)} KB compressed`);
if (size > 6 * 1024) throw new Error("The website tag has a limit of 6 KB: it loads on every page of every customer.");
