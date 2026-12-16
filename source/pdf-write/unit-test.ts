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

/** The gold of a gradient's stops, with their print colors. */
const GOLD: PdfWriteOptions = {
  ...OPTIONS,
  colors: [
    ...OPTIONS.colors,
    { rgb: [201, 162, 78], cmyk: [12, 29, 73, 17] },
    { rgb: [246, 227, 168], cmyk: [3, 8, 37, 0] },
  ],
};
/** A gradient from black through gold to white across a 10 × 5 drawing, at its stops' offsets. */
const gradient = (stops: string, units = 'gradientUnits="userSpaceOnUse"') =>
  `<defs><linearGradient id="g" x1="0" y1="0" x2="10" y2="5" ${units}>${stops}</linearGradient></defs>`;
const GRADIENT_SVG = (stops: string, rule = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5">${gradient(stops)}` +
  `<rect x="1" y="1" width="8" height="3" fill="url(#g)" ${rule}/></svg>`;

test("paints a gradient as an axial shading inside its shape, each stop in its print color", () => {
  const two = text(
    writePdf(GRADIENT_SVG('<stop offset="0" stop-color="#c9a24e"/><stop offset="1" stop-color="#f6e3a8"/>'), GOLD),
  );
  expect(two).toContain("h\nW\nn\n/Sh0 sh\nQ");
  expect(two).toContain("/Resources <<\n    /Shading <<\n      /Sh0 6 0 R\n    >>\n  >>");
  expect(two).toContain(
    "6 0 obj\n<<\n  /ShadingType 2\n  /ColorSpace /DeviceCMYK\n  /Coords [0 0 10 5]\n  /Function <<\n" +
      "    /FunctionType 2\n    /Domain [0 1]\n    /C0 [0.12 0.29 0.73 0.17]\n    /C1 [0.03 0.08 0.37 0]\n    /N 1\n  >>\n" +
      "  /Extend [true true]\n>>",
  );
  const three = text(
    writePdf(
      GRADIENT_SVG(
        '<stop offset="0.2" stop-color="#000"/><stop offset="0.5" stop-color="#c9a24e"/><stop offset="0.5" stop-color="#fff"/>',
        'fill-rule="evenodd"',
      ),
      GOLD,
    ),
  );
  expect(three).toContain("W*\nn\n/Sh0 sh");
  expect(three).toContain("/FunctionType 3");
  expect(three).toContain("/Bounds [0.2 0.5 0.5]");
  expect(three).toContain("/Encode [0 1 0 1 0 1 0 1]");
});

test("refuses a gradient print cannot reproduce", () => {
  expect(() =>
    writePdf(GRADIENT_SVG('<stop stop-color="#000"/><stop offset="1" stop-color="#fff" stop-opacity="0.5"/>'), GOLD),
  ).toThrow("print has no transparency");
  expect(() =>
    writePdf(GRADIENT_SVG('<stop stop-color="#000"/><stop offset="1" stop-color="#fff"/>', 'fill-opacity="0.5"'), GOLD),
  ).toThrow("print has no transparency");
  const stroked =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5">${gradient('<stop stop-color="#000"/><stop offset="1" stop-color="#fff"/>')}` +
    '<path d="M 0 0 L 1 1" fill="none" stroke="url(#g)"/></svg>';
  expect(() => writePdf(stroked, GOLD)).toThrow("print has no gradient strokes");
});

/** A drawing of an image covering a 10 × 5 box. */
const IMAGE_SVG = (href: string, ratio = "xMidYMid slice") =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5">' +
  `<image x="0" y="0" width="10" height="5" href="${href}" preserveAspectRatio="${ratio}"/></svg>`;

test("draws an image from its print version, a CMYK JPEG, fitted to its box and clipped to it", () => {
  const images = { "data:screen": new Uint8Array(fixture("cmyk.jpg")) };
  const pdf = text(writePdf(IMAGE_SVG("data:screen"), { ...OPTIONS, images }));
  // A 4 × 2 image covers the 10 × 5 box exactly; the image's first row is its top.
  expect(pdf).toContain("q\n1 0 0 1 0 0 cm\n0 0 10 5 re\nW\nn\n10 0 0 -5 0 5 cm\n/Im0 Do\nQ");
  expect(pdf).toContain(
    "/Type /XObject\n  /Subtype /Image\n  /Width 4\n  /Height 2\n  /ColorSpace /DeviceCMYK\n  /BitsPerComponent 8\n" +
      "  /Decode [1 0 1 0 1 0 1 0]\n  /Filter /DCTDecode\n  /Length 290\n>>\nstream\nÿØ",
  );
  expect(pdf).toContain("/XObject <<\n      /Im0 6 0 R\n    >>");
  // Fitted inside, at its end; cut to the box at its start.
  expect(text(writePdf(IMAGE_SVG("data:screen", "xMaxYMax meet"), { ...OPTIONS, images }))).toContain(
    "10 0 0 -5 0 5 cm",
  );
  const square = IMAGE_SVG("data:screen", "xMinYMin slice").replace('height="5"', 'height="10"');
  expect(text(writePdf(square, { ...OPTIONS, images }))).toContain("20 0 0 -10 0 10 cm");
  const wide = IMAGE_SVG("data:screen", "xMaxYMid meet").replace('height="5"', 'height="10"');
  expect(text(writePdf(wide, { ...OPTIONS, images }))).toContain("10 0 0 -5 0 7.5 cm");
  const stretched = IMAGE_SVG("data:screen", "none").replace('height="5"', 'height="10"');
  expect(text(writePdf(stretched, { ...OPTIONS, images }))).toContain("10 0 0 -10 0 10 cm");
});

test("refuses an image without a CMYK JPEG print version", () => {
  expect(() => writePdf(IMAGE_SVG("data:screen"), OPTIONS)).toThrow("the image `data:screen…` has no print version");
  const images = { "data:screen": new Uint8Array(fixture("rgb.jpg")) };
  expect(() => writePdf(IMAGE_SVG("data:screen"), { ...OPTIONS, images })).toThrow(
    "the print version of an image must be a CMYK JPEG",
  );
  const broken = { "data:screen": new Uint8Array([0xff, 0xd8, 0xff, 0xd9]) };
  expect(() => writePdf(IMAGE_SVG("data:screen"), { ...OPTIONS, images: broken })).toThrow(
    "the print version of an image must be a CMYK JPEG",
  );
});

test("writes a two-sided card: one page per side, sharing their resources", () => {
  const images = { "data:screen": new Uint8Array(fixture("cmyk.jpg")) };
  const pdf = text(writePdf([IMAGE_SVG("data:screen"), SMALL_SVG], { ...OPTIONS, images }));
  expect(pdf).toContain("/Kids [3 0 R 5 0 R]\n  /Count 2");
  expect(pdf).toContain("5 0 obj\n<<\n  /Type /Page\n  /Parent 2 0 R");
  expect(pdf).toContain("/Contents 6 0 R");
  expect(pdf).toContain("7 0 obj\n<<\n  /Title");
  expect(pdf).toContain("/Info 7 0 R");
  expect(pdf.match(/\/Im0 8 0 R/g)).toHaveLength(2);
  expect(pdf).not.toContain("9 0 obj");
});

test("names each shading and image once, and writes a JPEG without Adobe's marker as it is", () => {
  const adobe = new Uint8Array(fixture("cmyk.jpg"));
  // Without its Adobe segment (APP14, 16 bytes), the JPEG's inks are not inverted.
  const plain = new Uint8Array([...adobe.subarray(0, 2), ...adobe.subarray(18)]);
  const images = { "data:a": plain, "data:b": adobe };
  const drawing =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 5">${gradient('<stop stop-color="#000"/><stop offset="1" stop-color="#fff"/>')}` +
    '<rect width="1" height="1" fill="url(#g)"/><rect width="1" height="1" fill="url(#g)"/>' +
    '<image width="1" height="1" href="data:a"/><image width="1" height="1" href="data:a"/>' +
    '<image width="1" height="1" href="data:b"/></svg>';
  const pdf = text(writePdf(drawing, { ...GOLD, images }));
  expect(pdf).toContain("/Sh0 6 0 R\n      /Sh1 7 0 R");
  expect(pdf).toContain("/Im0 8 0 R\n      /Im1 9 0 R");
  expect(pdf.match(/\/Decode/g)).toHaveLength(1);
});
