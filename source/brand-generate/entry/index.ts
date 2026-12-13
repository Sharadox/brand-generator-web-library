#!/usr/bin/env node
/**
 * `brand-generate [--no-image] [--no-component] [--workers <count>] [<brand repository>]`: generates a brand library
 * (the current folder by default). See `generateBrand`.
 */
import { resolve } from "node:path";
import { generateBrand } from "@sharadox/brand-generator-web-library/brand-generate";

const parameters = process.argv.slice(2);
const workers = parameters.indexOf("--workers");
const positional = parameters.filter((parameter, index) => !parameter.startsWith("--") && index !== workers + 1);
await generateBrand({
  repository: resolve(positional[0] ?? "."),
  images: !parameters.includes("--no-image"),
  components: !parameters.includes("--no-component"),
  ...(workers >= 0 ? { workers: Number(parameters[workers + 1]) } : {}),
});
