#!/usr/bin/env node
/**
 * `brand-asset-copy [<site folder>]`: copies the brand assets listed in the site's `brand-asset.json` into its
 * `public/source/` (the current folder by default). See `copyBrandAssets`. Sites run it in `prepare`, so every install
 * (local, continuous integration, Vercel) has them.
 */
import { resolve } from "node:path";
import { copyBrandAssets, SERVED_FOLDER } from "@sharadox/brand-generator-web-library/brand-asset-copy";

const { files } = copyBrandAssets({ root: resolve(process.argv[2] ?? ".") });
console.log(
  `brand-asset-copy: ${files.length} brand asset${files.length === 1 ? "" : "s"} copied into ${SERVED_FOLDER}`,
);
