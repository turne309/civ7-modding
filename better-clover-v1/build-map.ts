// Compiles maps/better-clover-map.ts into the maps/better-clover-map.js that
// the mod actually ships. This is a type-stripping transform only (esbuild's
// single-file `transform`, not `build`) - it never resolves or bundles the
// engine's absolute-path imports (e.g. "/base-standard/maps/..."), so those
// specifiers pass through untouched, exactly as the Civ VII engine expects.
//
// Run with: npx tsx build-map.ts   (from this mod's own directory)
import { transformSync } from "esbuild";
import { readFileSync, writeFileSync } from "fs";
import { join } from "path";

const srcPath = join(__dirname, "maps", "better-clover-map.ts");
const outPath = join(__dirname, "maps", "better-clover-map.js");

const source = readFileSync(srcPath, "utf8");
const result = transformSync(source, {
    loader: "ts",
    format: "esm",
    target: "es2022",
    sourcemap: false,
});

writeFileSync(outPath, result.code, "utf8");
console.log(`compiled ${srcPath} -> ${outPath}`);
