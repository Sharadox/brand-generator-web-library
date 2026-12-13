import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { formatFiles } from "@sharadox/brand-generator-web-library/svg-format";

test("formats files with the brand's own Prettier, 500 patterns at a time", async () => {
  const command = vi.fn(async () => {});
  const patterns = Array.from({ length: 501 }, (_, index) => `source/${index}/**/*.svg`);
  await formatFiles("/brand", patterns, undefined, command);
  expect(command).toHaveBeenCalledTimes(2);
  expect(command).toHaveBeenNthCalledWith(
    2,
    "node",
    [
      "/brand/node_modules/prettier/bin/prettier.cjs",
      "--write",
      "--no-error-on-unmatched-pattern",
      "--log-level",
      "warn",
      "source/500/**/*.svg",
    ],
    "/brand",
  );
});

test("runs Prettier for real by default", async () => {
  const repository = mkdtempSync(join(tmpdir(), "svg-format-"));
  await expect(formatFiles(repository, ["*.svg"])).rejects.toThrow();
  await formatFiles(repository, ["*.svg"], join(process.cwd(), "node_modules/prettier/bin/prettier.cjs"));
});
