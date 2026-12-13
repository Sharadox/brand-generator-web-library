import { expect, test } from "vitest";
import { readSvgColor } from "@sharadox/brand-generator-web-library/svg-color-read";

test("reads hexadecimal colors", () => {
  expect(readSvgColor("#abc")).toEqual([170, 187, 204, 255]);
  expect(readSvgColor("#abcd")).toEqual([170, 187, 204, 221]);
  expect(readSvgColor(" #A1a1A1 ")).toEqual([161, 161, 161, 255]);
  expect(readSvgColor("#a1a1a180")).toEqual([161, 161, 161, 128]);
  expect(readSvgColor("#12345")).toBeUndefined();
  expect(readSvgColor("#")).toBeUndefined();
});

test("reads named colors, whatever their case", () => {
  expect(readSvgColor("RED")).toEqual([255, 0, 0, 255]);
  expect(readSvgColor("aliceblue")).toEqual([240, 248, 255, 255]);
  expect(readSvgColor("rebeccapurple")).toBeUndefined();
  expect(readSvgColor("transparent")).toEqual([0, 0, 0, 0]);
  expect(readSvgColor("constructor")).toBeUndefined();
});

test("reads rgb() and rgba() colors, rounding like Rust", () => {
  expect(readSvgColor("rgb(161 161 161)")).toEqual([161, 161, 161, 255]);
  expect(readSvgColor("rgb(1, 2, 3)")).toEqual([1, 2, 3, 255]);
  expect(readSvgColor("RGBA(1 2 3 / 0.5)")).toEqual([1, 2, 3, 128]);
  expect(readSvgColor("rgba(1, 2, 3, 1)")).toEqual([1, 2, 3, 255]);
  expect(readSvgColor("rgb(300 -5 2.5)")).toEqual([255, 0, 3, 255]);
  expect(readSvgColor("rgb(50%, 100%, 0%)")).toEqual([128, 255, 0, 255]);
  expect(readSvgColor("rgb(50% 0.5 1)")).toEqual([128, 128, 255, 255]);
  expect(readSvgColor("rgb(1 50% 2)")).toBeUndefined();
  expect(readSvgColor("rgb(1 2 50%)")).toBeUndefined();
  expect(readSvgColor("rgb(1 2)")).toBeUndefined();
});

test("refuses the color functions this port does not support", () => {
  expect(() => readSvgColor("hsl(0 0% 0%)")).toThrow("the color `hsl(0 0% 0%)` is not supported");
  expect(() => readSvgColor("hwb(0 0% 0%)")).toThrow("is not supported");
});
