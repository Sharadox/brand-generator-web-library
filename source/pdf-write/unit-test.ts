import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { writePdf } from "@sharadox/brand-generator-web-library/pdf-write";
import type { PdfWriteOptions } from "@sharadox/brand-generator-web-library/pdf-write/type";

/** The black color style's colors and the default print settings. */
const OPTIONS: PdfWriteOptions = {
  canvas: { name: "business-card", width: 89, height: 59, bleed: 2 },
  colors: [
    { rgb: [0, 0, 0], cmyk: [72, 62, 52, 100] },
    { rgb: [255, 255, 255], cmyk: [0, 0, 0, 0] },
    { rgb: [255, 255, 255], cmyk: [0, 0, 0, 0] },
    { rgb: [161, 161, 161], cmyk: [31, 24, 24, 20] },
  ],
  print: {
    outputConditionIdentifier: "FOGRA39",
    outputCondition: "Coated FOGRA39 (ISO 12647-2:2004)",
    registryName: "http://www.color.org",
    date: [2026, 12, 10],
  },
  producer: "sharadox-brand-generator",
};

/** A small drawing: a white rectangle and a black quadratic stroke, on a 10 × 5 mm card with a 1 mm bleed. */
const SMALL_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5"><rect x="1" y="1" width="8" height="3" fill="#fff"/>' +
  '<path d="M 1 1 Q 5 4 9 1" fill="none" stroke="#000" stroke-width="0.5"/></svg>';

/** The PDF text of a PDF's bytes (each byte one character). */
function text(pdf: Uint8Array): string {
  return Buffer.from(pdf).toString("latin1");
}

/** A test fixture beside this file. */
function fixture(name: string): Buffer {
  return readFileSync(resolve(process.cwd(), "source/pdf-write/test-fixture", name));
}

test("writes a small drawing byte for byte", () => {
  const pdf = writePdf(SMALL_SVG, { ...OPTIONS, canvas: { name: "card", width: 10, height: 5, bleed: 1 } });
  // k = f32(72 / f32(25.4)) = 2.8346457; the page is f32(10k) × f32(5k), the trim box the bleed (1k) inside it. The
  // quadratic curve from (1, 1) through (5, 4) to (9, 1) becomes a cubic with the controls p0 + f32(2/3)(c − p0) and
  // p + f32(2/3)(c − p), in f32: (3.6666667, 3) and (6.333333, 3). The ID is FNV-1a of the 189 content bytes from
  // 0xcbf29ce484222325, then from 0x84222325cbf29ce4. The offsets count the bytes before each object.
  const content = [
    "2.8346457 0 0 -2.8346457 0 14.173229 cm",
    "q",
    "1 0 0 1 0 0 cm",
    "0 0 0 0 k",
    "1 1 m",
    "9 1 l",
    "9 4 l",
    "1 4 l",
    "h",
    "f",
    "Q",
    "q",
    "1 0 0 1 0 0 cm",
    "0.72 0.62 0.52 1 K",
    "0.5 w",
    "0 J",
    "0 j",
    "4 M",
    "1 1 m",
    "3.6666667 3 6.333333 3 9 1 c",
    "S",
    "Q",
  ].join("\n");
  const expected = [
    "%PDF-1.3",
    "%\u0080\u0080\u0080\u0080",
    "",
    "1 0 obj",
    "<<",
    "  /Type /Catalog",
    "  /Pages 2 0 R",
    "  /OutputIntents [<<",
    "    /Type /OutputIntent",
    "    /S /GTS_PDFX",
    "    /OutputCondition (Coated FOGRA39 (ISO 12647-2:2004))",
    "    /OutputConditionIdentifier (FOGRA39)",
    "    /RegistryName (http://www.color.org)",
    "    /Info (Coated FOGRA39 (ISO 12647-2:2004))",
    "  >>]",
    ">>",
    "endobj",
    "",
    "2 0 obj",
    "<<",
    "  /Type /Pages",
    "  /Kids [3 0 R]",
    "  /Count 1",
    ">>",
    "endobj",
    "",
    "3 0 obj",
    "<<",
    "  /Type /Page",
    "  /Parent 2 0 R",
    "  /MediaBox [0 0 28.346458 14.173229]",
    "  /BleedBox [0 0 28.346458 14.173229]",
    "  /TrimBox [2.8346457 2.8346457 25.511812 11.338583]",
    "  /Contents 4 0 R",
    ">>",
    "endobj",
    "",
    "4 0 obj",
    "<<",
    "  /Length 189",
    ">>",
    "stream",
    content,
    "endstream",
    "endobj",
    "",
    "5 0 obj",
    "<<",
    "  /Title (card)",
    "  /Producer (sharadox-brand-generator)",
    "  /CreationDate (D:20261210000000Z)",
    "  /ModDate (D:20261210000000Z)",
    "  /Trapped /False",
    "  /GTS_PDFXVersion (PDF/X-1:2001)",
    "  /GTS_PDFXConformance (PDF/X-1a:2001)",
    ">>",
    "endobj",
    "",
    "xref",
    "0 6",
    "0000000000 65535 f\r",
    "0000000016 00000 n\r",
    "0000000323 00000 n\r",
    "0000000387 00000 n\r",
    "0000000586 00000 n\r",
    "0000000829 00000 n\r",
    "trailer",
    "<<",
    "  /Size 6",
    "  /Root 1 0 R",
    "  /Info 5 0 R",
    "  /ID [<D866CC8FA7BCAFFF923C7841C4F1E458> <D866CC8FA7BCAFFF923C7841C4F1E458>]",
    ">>",
    "startxref",
    "1064",
    "%%EOF",
  ].join("\n");
  expect(content).toHaveLength(189);
  expect(text(pdf)).toBe(expected);
});

test("writes what the Rust generator writes for every supported feature", () => {
  // every-feature.pdf is the Rust generator's print code (usvg 0.51, pdf-writer 0.15) run on every-feature.svg: the
  // viewBox scale, rotations and skews, circles, ellipses, lines, rounded rectangles, relative and smooth path
  // commands, arcs, dashes, line caps and joins, even-odd fills, and the elements usvg drops.
  const pdf = writePdf(fixture("every-feature.svg").toString("utf8"), OPTIONS);
  expect(text(pdf)).toBe(fixture("every-feature.pdf").toString("latin1"));
});

test("writes non-ASCII titles as UTF-16 and keeps the date within its limits", () => {
  const pdf = text(
    writePdf(SMALL_SVG, {
      ...OPTIONS,
      canvas: { name: "cartão", width: 10, height: 5, bleed: 1 },
      print: { ...OPTIONS.print, date: [10000, 0, 40] },
    }),
  );
  expect(pdf).toContain("/Title <FEFF006300610072007400E3006F>");
  expect(pdf).toContain("/CreationDate (D:99990131000000Z)");
  const late = text(writePdf(SMALL_SVG, { ...OPTIONS, print: { ...OPTIONS.print, date: [5, 13, 0] } }));
  expect(late).toContain("/ModDate (D:00051201000000Z)");
});

test("refuses colors print cannot reproduce", () => {
  const svg = (paint: string): string =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1" ${paint} /></svg>`;
  expect(() => writePdf(svg('fill="#fff" fill-opacity="0.5"'), OPTIONS)).toThrow("print has no transparency");
  expect(() => writePdf(svg('fill="#123456"'), OPTIONS)).toThrow("the print color [18, 52, 86] is not a palette color");
  const conflicting = { ...OPTIONS, colors: [...OPTIONS.colors, { rgb: [0, 0, 0], cmyk: [0, 0, 0, 100] } as const] };
  expect(() => writePdf(svg('fill="#000"'), conflicting)).toThrow(
    "palettes with the color [0, 0, 0] have different CMYK colors",
  );
});
