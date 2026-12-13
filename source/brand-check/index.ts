import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { BrandCheck } from "@sharadox/brand-generator-web-library/brand-check/type";

/** The checksum list of a brand library: one `<sha256>  <path under source/>` line per generated file, sorted. */
export const CHECKSUM_FILE = "source/generator/checksum.txt";

const hash = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

/** Every file below a folder, relative to it, sorted. */
function listFiles(folder: string, prefix = ""): string[] {
  return readdirSync(join(folder, prefix), { withFileTypes: true })
    .flatMap((entry) => {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      return entry.isDirectory() ? listFiles(folder, path) : [path];
    })
    .sort();
}

/**
 * Writes the checksum list of every file in the generated folders (under `source/`).
 *
 * @example
 * writeChecksums("/home/ubuntu/source/sharadox-brand-web-library", ["icon", "logotype", "text/separator"]);
 */
export function writeChecksums(repository: string, folders: string[]): void {
  const source = join(repository, "source");
  const files = folders
    .filter((folder) => existsSync(join(source, folder)))
    .flatMap((folder) => listFiles(join(source, folder)).map((file) => `${folder}/${file}`))
    .sort();
  writeFileSync(
    join(repository, CHECKSUM_FILE),
    files.map((file) => `${hash(join(source, file))}  ${file}\n`).join(""),
  );
}

/**
 * Compares a brand library's generated files with its checksum list: what is missing, changed, or not listed in a
 * folder the list covers (its paths' first folders). All empty means every generated file is exactly as generated.
 *
 * @example
 * checkBrand("/home/ubuntu/source/sharadox-brand-web-library"); // { missing: [], changed: [], unlisted: [] }
 */
export function checkBrand(repository: string): BrandCheck {
  const source = join(repository, "source");
  const listed = new Map(
    readFileSync(join(repository, CHECKSUM_FILE), "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => [line.slice(66), line.slice(0, 64)] as const),
  );
  const result: BrandCheck = { missing: [], changed: [], unlisted: [] };
  for (const [file, checksum] of listed) {
    if (!existsSync(join(source, file))) result.missing.push(file);
    else if (hash(join(source, file)) !== checksum) result.changed.push(file);
  }
  const folders = new Set([...listed.keys()].map((file) => file.split("/")[0]!));
  for (const folder of folders) {
    if (!existsSync(join(source, folder))) continue;
    for (const file of listFiles(join(source, folder))) {
      if (!listed.has(`${folder}/${file}`)) result.unlisted.push(`${folder}/${file}`);
    }
  }
  return result;
}
