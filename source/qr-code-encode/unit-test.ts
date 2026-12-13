import { createHash } from "node:crypto";
import { expect, test } from "vitest";
import { encodeQrCode } from "@sharadox/brand-generator-web-library/qr-code-encode";
import reference from "./test-fixture/reference.json" with { type: "json" };
import type { QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";

/** A case checked against the Rust crate `qrcode` 0.15.0 (`test-fixture/reference.json`). */
interface ReferenceCase {
  content: string;
  level: QrErrorCorrection;
  /** The version asked for; absent when the smallest that fits is wanted. */
  version?: number;
  /** The crate's error, when it refused the content. */
  error?: string;
  expectedVersion?: number;
  width?: number;
  /** SHA-256 of the modules, row by row, "1" dark and "0" light. */
  sha256?: string;
}

const cases = reference as ReferenceCase[];

const fingerprint = (dark: boolean[]): string =>
  createHash("sha256")
    .update(dark.map((module) => (module ? "1" : "0")).join(""))
    .digest("hex");

test("covers the reference cases", () => {
  expect(cases.length).toBeGreaterThanOrEqual(300);
});

test.for(cases.map((reference, index) => ({ ...reference, index })))(
  "matches the Rust crate, case $index (level $level)",
  (reference) => {
    const encode = (): ReturnType<typeof encodeQrCode> =>
      encodeQrCode(reference.content, reference.level, reference.version);
    if (reference.error !== undefined) {
      expect(encode).toThrow(/does not fit/);
      return;
    }
    const code = encode();
    expect(code.version).toBe(reference.expectedVersion);
    expect(code.width).toBe(reference.width);
    expect(code.dark).toHaveLength(code.width * code.width);
    expect(fingerprint(code.dark)).toBe(reference.sha256);
  },
);

test("draws https://sharadox.com at level L as the crate does", () => {
  const code = encodeQrCode("https://sharadox.com", "L");
  const rows = Array.from({ length: code.width }, (_, row) =>
    code.dark
      .slice(row * code.width, (row + 1) * code.width)
      .map((module) => (module ? "#" : "."))
      .join(""),
  );
  expect(code.version).toBe(2);
  expect(rows.slice(0, 9)).toEqual([
    "#######...#...##..#######",
    "#.....#..#.....#..#.....#",
    "#.###.#.#..#...#..#.###.#",
    "#.###.#..#..#.#...#.###.#",
    "#.###.#..#..#####.#.###.#",
    "#.....#...###.##..#.....#",
    "#######.#.#.#.#.#.#######",
    "........#..#.###.........",
    "###.#####...##.#.##...#..",
  ]);
});

test("refuses a version outside 1 to 40", () => {
  expect(() => encodeQrCode("a", "L", 0)).toThrow(/version/);
  expect(() => encodeQrCode("a", "L", 41)).toThrow(/version/);
  expect(() => encodeQrCode("a", "L", 2.5)).toThrow(/version/);
});
