import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { traceModules, traceQrCode, writeCodePath } from "@sharadox/brand-generator-web-library/qr-code-trace";

const fixture = (name: string) =>
  readFileSync(join(process.cwd(), "source/qr-code-trace/test-fixture", name), "utf8").trim();

test("traces a block of modules as one outline, clockwise, without collinear points", () => {
  expect(traceModules([true, true, true, true], 2)).toEqual([
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
    ],
  ]);
});

test("keeps modules touching only at a corner apart", () => {
  expect(traceModules([true, false, false, true], 2)).toEqual([
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    [
      [1, 1],
      [2, 1],
      [2, 2],
      [1, 2],
    ],
  ]);
});

test("traces a hole the other way round", () => {
  const ring = [true, true, true, true, false, true, true, true, true];
  expect(traceModules(ring, 3)).toEqual([
    [
      [0, 0],
      [3, 0],
      [3, 3],
      [0, 3],
    ],
    [
      [2, 1],
      [1, 1],
      [1, 2],
      [2, 2],
    ],
  ]);
});

test("traces nothing for light modules", () => {
  expect(traceModules([false], 1)).toEqual([]);
});

test("places a code's outlines at its origin, in its module size", () => {
  const { outlines, module } = traceQrCode("mailto:contact@sharadox.com", 2, "L", 25, [10, 20]);
  expect(module).toBe(1);
  expect(outlines[0]).toEqual([
    [10, 20],
    [17, 20],
    [17, 27],
    [10, 27],
  ]);
});

test("writes the committed square QR code of the email", () => {
  const { outlines } = traceQrCode("mailto:contact@sharadox.com", 2, "L", 32, [0, 0]);
  expect(writeCodePath(outlines, 0, 0, 0)).toBe(fixture("email-square.txt"));
});

test("writes the committed rounded QR code of the email, its outer corners rounded", () => {
  const { outlines, module } = traceQrCode("mailto:contact@sharadox.com", 2, "L", 32, [0, 0]);
  expect(writeCodePath(outlines, 0, 0, 0.25 * module)).toBe(fixture("email-rounded.txt"));
});

test("moves a code's path", () => {
  const outlines: [number, number][][] = [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  ];
  expect(writeCodePath(outlines, 2, 3, 0)).toBe("M 2 3 L 3 3 L 3 4 L 2 4 Z");
});
