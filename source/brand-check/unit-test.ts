import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { checkBrand, CHECKSUM_FILE, writeChecksums } from "@sharadox/brand-generator-web-library/brand-check";

function brand() {
  const repository = mkdtempSync(join(tmpdir(), "brand-check-"));
  mkdirSync(join(repository, "source/generator"), { recursive: true });
  mkdirSync(join(repository, "source/icon/square"), { recursive: true });
  mkdirSync(join(repository, "source/text/separator"), { recursive: true });
  writeFileSync(join(repository, "source/icon/square/index.svg"), "<svg />");
  writeFileSync(join(repository, "source/icon/index.txt"), "icon");
  writeFileSync(join(repository, "source/text/separator/index.txt"), " · ");
  writeChecksums(repository, ["icon", "text/separator", "name"]);
  return repository;
}

test("lists every generated file with its SHA-256, sorted, skipping folders that are not there", () => {
  expect(readFileSync(join(brand(), CHECKSUM_FILE), "utf8")).toBe(
    "c2d4b446a44ce54fab8e01150e24dd24f3d850c7c14dcfe31f6321341dd86874  icon/index.txt\n" +
      "f68e724d27d8f77658c3fefb57fba1f236c3f0592e66bfbaac3547ffdcdadc8b  icon/square/index.svg\n" +
      "588da410532073f8daec0cc62c6904f9d8a150b41ae3b1565c10069742cb18fc  text/separator/index.txt\n",
  );
});

test("finds no difference in an untouched brand", () => {
  expect(checkBrand(brand())).toEqual({ missing: [], changed: [], unlisted: [] });
});

test("finds missing, changed and unlisted files", () => {
  const repository = brand();
  rmSync(join(repository, "source/icon/index.txt"));
  writeFileSync(join(repository, "source/icon/square/index.svg"), "<svg/>");
  writeFileSync(join(repository, "source/icon/square/index.tsx"), "");
  rmSync(join(repository, "source/text"), { recursive: true });
  expect(checkBrand(repository)).toEqual({
    missing: ["icon/index.txt", "text/separator/index.txt"],
    changed: ["icon/square/index.svg"],
    unlisted: ["icon/square/index.tsx"],
  });
});
