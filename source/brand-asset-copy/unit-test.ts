import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import {
  BRAND_ASSET_FILE,
  BrandAssetError,
  copyBrandAssets,
  readBrandAssetConfiguration,
} from "@sharadox/brand-generator-web-library/brand-asset-copy";

const NAME = "@example/example-brand-web-library";

/** A site with an installed brand package holding a few generated files and some code. */
function site(): string {
  const root = mkdtempSync(join(tmpdir(), "brand-asset-copy-"));
  writeFileSync(join(root, "package.json"), JSON.stringify({ name: "site" }));
  const brand = join(root, "node_modules", NAME);
  const files: Record<string, string> = {
    "package.json": JSON.stringify({ name: NAME, exports: { "./source/*": "./distribution/*" } }),
    "distribution/icon/square/black/brand/192x192.png": "png 192",
    "distribution/icon/square/black/brand/index.svg": "<svg/>",
    "distribution/icon/square/black/brand/inkscape.svg": "<svg inkscape/>",
    "distribution/icon/square/black/brand/favicon.ico": "ico",
    "distribution/icon/square/black/brand/index.tsx": "component",
    "distribution/icon/square/black/brand/index.js": "component",
    "distribution/icon/square/black/brand/index.d.ts": "types",
    "distribution/icon/square/black/brand/index.js.map": "map",
    "distribution/name/index.txt": "Example",
    "distribution/card/index.pdf": "pdf",
  };
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(brand, path)), { recursive: true });
    writeFileSync(join(brand, path), contents);
  }
  return root;
}

const served = (root: string, path: string) => join(root, "public/source", path);

test("copies only the listed files into public/source, at their generated paths", () => {
  const root = site();
  const result = copyBrandAssets({
    root,
    configuration: { package: NAME, files: ["icon/square/black/brand/192x192.png", "name/index.txt"] },
  });
  expect(result.files).toEqual(["icon/square/black/brand/192x192.png", "name/index.txt"]);
  expect(result.source).toBe(join(root, "node_modules", NAME, "distribution"));
  expect(readFileSync(served(root, "icon/square/black/brand/192x192.png"), "utf8")).toBe("png 192");
  expect(readFileSync(served(root, "name/index.txt"), "utf8")).toBe("Example");
  expect(existsSync(served(root, "icon/square/black/brand/index.svg"))).toBe(false);
});

test("all: every asset file a browser needs, never code or the editable inkscape.svg", () => {
  const root = site();
  const result = copyBrandAssets({ root, configuration: { package: NAME, all: true } });
  expect(result.files).toEqual([
    "card/index.pdf",
    "icon/square/black/brand/192x192.png",
    "icon/square/black/brand/favicon.ico",
    "icon/square/black/brand/index.svg",
    "name/index.txt",
  ]);
  expect(existsSync(served(root, "icon/square/black/brand/inkscape.svg"))).toBe(false);
  expect(existsSync(served(root, "icon/square/black/brand/index.js"))).toBe(false);
});

test("all with files listed too copies each once", () => {
  const root = site();
  const result = copyBrandAssets({
    root,
    configuration: { package: NAME, all: true, files: ["name/index.txt"] },
  });
  expect(result.files.filter((file) => file === "name/index.txt")).toHaveLength(1);
});

test("reads brand-asset.json from the site's folder when no configuration is given", () => {
  const root = site();
  writeFileSync(join(root, BRAND_ASSET_FILE), JSON.stringify({ package: NAME, all: false, files: ["name/index.txt"] }));
  expect(copyBrandAssets({ root }).files).toEqual(["name/index.txt"]);
});

test("a listed file the package doesn't have fails, naming it", () => {
  const root = site();
  expect(() => copyBrandAssets({ root, configuration: { package: NAME, files: ["icon/missing/index.png"] } })).toThrow(
    /icon\/missing\/index\.png/,
  );
});

test("a listed file that is code or an editable inkscape.svg fails", () => {
  const root = site();
  for (const file of ["icon/square/black/brand/index.js", "icon/square/black/brand/inkscape.svg"])
    expect(() => copyBrandAssets({ root, configuration: { package: NAME, files: [file] } })).toThrow(BrandAssetError);
});

test("a package that isn't installed fails", () => {
  const root = site();
  expect(() =>
    copyBrandAssets({ root, configuration: { package: "@example/missing-brand-web-library", files: [] } }),
  ).toThrow(/@example\/missing-brand-web-library.*not installed/);
});

test("a site without brand-asset.json fails, naming the file", () => {
  expect(() => copyBrandAssets({ root: site() })).toThrow(/brand-asset\.json/);
});

test("the configuration is checked: object, package, all, files, no unknown key, safe paths", () => {
  const wrong: unknown[] = [
    [],
    "text",
    {},
    { package: "" },
    { package: NAME, all: "yes" },
    { package: NAME, files: "name/index.txt" },
    { package: NAME, files: [3] },
    { package: NAME, files: [""] },
    { package: NAME, files: ["../secret.txt"] },
    { package: NAME, files: ["name/../../secret.txt"] },
    { package: NAME, files: ["/etc/passwd"] },
    { package: NAME, files: ["name\\index.txt"] },
    { package: NAME, extra: true },
  ];
  for (const value of wrong)
    expect(() => readBrandAssetConfiguration(value), JSON.stringify(value)).toThrow(BrandAssetError);
  expect(readBrandAssetConfiguration({ package: NAME })).toEqual({ package: NAME, all: false, files: [] });
  expect(readBrandAssetConfiguration({ package: NAME, all: true, files: ["name/index.txt"] })).toEqual({
    package: NAME,
    all: true,
    files: ["name/index.txt"],
  });
});

test("an error says what went wrong under its own name", () => {
  expect(new BrandAssetError("x").name).toBe("BrandAssetError");
});
