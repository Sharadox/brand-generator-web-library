import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import type {
  BrandAssetConfiguration,
  BrandAssetCopyOptions,
  BrandAssetCopyResult,
} from "@sharadox/brand-generator-web-library/brand-asset-copy/type";

/** The configuration file at a site's root. */
export const BRAND_ASSET_FILE = "brand-asset.json";

/** Where the copies go, under the site's folder: served at `<domain>/source/<generated path>`. */
export const SERVED_FOLDER = "public/source";

/** The asset files a browser can use; code (`.js`, `.d.ts`, `.tsx`, `.map`) never is one. */
const ASSET_EXTENSIONS = [".svg", ".png", ".ico", ".pdf", ".txt"];

/** The editable Inkscape drawing beside every `index.svg`: for designers, never served. */
const EDITABLE = "inkscape.svg";

/** Why brand assets can't be copied (the install or build then fails). */
export class BrandAssetError extends Error {
  override name = "BrandAssetError";
}

const KEYS = new Set(["package", "all", "files"]);

/** Whether a generated path is a served asset file. */
function isAsset(path: string) {
  const name = path.split("/").pop()!;
  return name !== EDITABLE && !name.endsWith(".d.ts") && ASSET_EXTENSIONS.some((extension) => name.endsWith(extension));
}

/** A relative path with forward slashes, inside its folder (no `..`, not absolute, no backslash). */
function isSafePath(path: string) {
  return path !== "" && !path.startsWith("/") && !path.includes("\\") && !path.split("/").includes("..");
}

/**
 * Checks a parsed `brand-asset.json` and fills the defaults (`all: false`, `files: []`).
 *
 * @example
 * readBrandAssetConfiguration({ package: "@sharadox/sharadox-brand-web-library", files: ["name/index.txt"] });
 * // { package: "@sharadox/sharadox-brand-web-library", all: false, files: ["name/index.txt"] }
 */
export function readBrandAssetConfiguration(value: unknown): Required<BrandAssetConfiguration> {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new BrandAssetError(`${BRAND_ASSET_FILE} must be an object.`);
  const record = value as Record<string, unknown>;
  const unknown = Object.keys(record).filter((key) => !KEYS.has(key));
  if (unknown.length) throw new BrandAssetError(`${BRAND_ASSET_FILE} has unknown keys: ${unknown.join(", ")}.`);
  const { package: name, all = false, files = [] } = record;
  if (typeof name !== "string" || name === "")
    throw new BrandAssetError(`${BRAND_ASSET_FILE} needs "package", the brand library's package name.`);
  if (typeof all !== "boolean") throw new BrandAssetError(`${BRAND_ASSET_FILE}: "all" is true or false.`);
  if (!Array.isArray(files) || files.some((file) => typeof file !== "string" || !isSafePath(file)))
    throw new BrandAssetError(
      `${BRAND_ASSET_FILE}: "files" lists generated paths, relative, with forward slashes and no "..".`,
    );
  return { package: name, all, files: files as string[] };
}

/** The installed package's folder, found as Node finds it: `node_modules/<name>` in the site's folder or above. */
function packageFolder(root: string, name: string) {
  for (let folder = root; ; folder = dirname(folder)) {
    const candidate = join(folder, "node_modules", name);
    if (existsSync(join(candidate, "package.json"))) return candidate;
    if (dirname(folder) === folder)
      throw new BrandAssetError(`${name} is not installed in ${root}: add it to the site's dependencies.`);
  }
}

/** Every asset file under a folder, as sorted generated paths. */
function assetFiles(folder: string) {
  return (readdirSync(folder, { recursive: true, withFileTypes: true }) as import("node:fs").Dirent[])
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join("/"))
    .filter(isAsset)
    .sort();
}

/**
 * Copies a brand library's generated assets into a site's `public/source/`, so the site serves them as static files at
 * `<domain>/source/<generated path>` (the same path as in the package: `distribution/<path>`, exported as
 * `<package>/source/<path>`). Configured by the site's `brand-asset.json`:
 *
 * - `files` (the default, the owner's decision): only the assets the site uses (application icons, logo files, share
 *   images, email logos);
 * - `all: true`: every asset file of the package (SVG, PNG, ICO, PDF, TXT; never code, never the editable
 *   `inkscape.svg`). For Sharadox that is about 134 MB, stored again by every Vercel deployment (Deployment Storage
 *   limits and price): it needs the owner's yes before anyone turns it on.
 *
 * A listed file the package doesn't have, an unsafe path or a package that isn't installed throws a `BrandAssetError`,
 * so the install or build fails instead of a site missing a file.
 *
 * @example
 * // brand-asset.json: { "package": "@sharadox/sharadox-brand-web-library", "all": false,
 * //   "files": ["icon/rounded/black/brand/add/background/square/black/background/192x192.png"] }
 * copyBrandAssets({ root: process.cwd() }).files.length; // 1
 */
export function copyBrandAssets({ root, configuration }: BrandAssetCopyOptions): BrandAssetCopyResult {
  let parsed: unknown = configuration;
  if (parsed === undefined) {
    const file = join(root, BRAND_ASSET_FILE);
    if (!existsSync(file)) throw new BrandAssetError(`${file} is missing: it lists the brand assets the site serves.`);
    parsed = JSON.parse(readFileSync(file, "utf8"));
  }
  const { package: name, all, files } = readBrandAssetConfiguration(parsed);
  const source = join(packageFolder(root, name), "distribution");
  for (const file of files)
    if (!isAsset(file) || !existsSync(join(source, file)))
      throw new BrandAssetError(`${name} has no asset ${file} (looked in ${source}).`);
  const copied = all ? [...new Set([...assetFiles(source), ...files])].sort() : files;
  for (const file of copied) {
    const target = join(root, SERVED_FOLDER, file);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(source, file), target);
  }
  return { source, files: copied };
}
