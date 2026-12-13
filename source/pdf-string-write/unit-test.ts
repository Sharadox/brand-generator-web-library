import { expect, test } from "vitest";
import { writePdfString, writePdfTextString } from "@sharadox/brand-generator-web-library/pdf-string-write";

const bytes = (text: string): number[] => [...text].map((character) => character.charCodeAt(0));

test("writes ASCII byte strings as literal strings", () => {
  expect(writePdfString(bytes("A()"))).toBe("(A())");
  expect(writePdfString(bytes("(a(b)c)"))).toBe("((a(b)c))");
  expect(writePdfString(bytes(")("))).toBe("(\\)\\()");
  expect(writePdfString(bytes("(()"))).toBe("(\\(\\(\\))");
  expect(writePdfString(bytes("())("))).toBe("(\\(\\)\\)\\()");
  expect(writePdfString(bytes("a\\b"))).toBe("(a\\\\b)");
  expect(writePdfString([0x0a, 0x0d, 0x09, 0x08, 0x0c, 0x00, 0x7f])).toBe("(\\n\\r\\t\\b\\f\\000\\177)");
});

test("writes other byte strings in hexadecimal", () => {
  expect(writePdfString([0xc5, 0x01, 0x7a])).toBe("<C5017A>");
});

test("writes text strings literally when printable ASCII, otherwise as UTF-16", () => {
  expect(writePdfTextString("Coated FOGRA39 (ISO 12647-2:2004)")).toBe("(Coated FOGRA39 (ISO 12647-2:2004))");
  expect(writePdfTextString("cartão")).toBe("<FEFF006300610072007400E3006F>");
  expect(writePdfTextString("a\nb")).toBe("<FEFF0061000A0062>");
});
