import type { PathData } from "@sharadox/brand-generator-web-library/path-builder/type";
import { writePdfNumber } from "@sharadox/brand-generator-web-library/pdf-number-write";
import { writePdfString, writePdfTextString } from "@sharadox/brand-generator-web-library/pdf-string-write";
import type { PdfColor, PdfWriteOptions } from "@sharadox/brand-generator-web-library/pdf-write/type";
import { readSvgShapes } from "@sharadox/brand-generator-web-library/svg-shape-read";
import type { ShapePaint } from "@sharadox/brand-generator-web-library/svg-shape-read/type";

const f32 = Math.fround;

/** PostScript points per millimeter, in f32. */
const POINTS_PER_MILLIMETER = f32(72 / f32(25.4));
/** Two thirds, in f32 (a quadratic curve's control points as a cubic's). */
const TWO_THIRDS = f32(2 / 3);
/** The PDF line cap of each SVG line cap. */
const LINE_CAPS = { butt: 0, round: 1, square: 2 };
/** The PDF line join of each SVG line join. */
const LINE_JOINS = { miter: 0, "miter-clip": 0, round: 1, bevel: 2 };

/**
 * Writes the print PDF of an SVG drawn on a print canvas, byte for byte as the Rust brand generator does
 * (`print::pdf`, with usvg 0.51 and pdf-writer 0.15): PDF/X-1a:2001, the page the canvas in millimeters with its
 * bleed (`MediaBox` = `BleedBox`, `TrimBox` the cut line), every color the CMYK color of its palette, the output
 * intent naming the registered characterization, fixed dates, and a file ID made from the content (FNV-1a, twice).
 *
 * @param svg - The production SVG (`index.svg`), in millimeters.
 * @param options - The canvas, the color style's colors, the print settings and the producer.
 * @returns The PDF file.
 * @throws When the SVG has a color that is not a palette color, a translucent color, or something print does not
 * support (gradients, group opacity, clip paths, masks, filters, images, text).
 * @example
 * const pdf = writePdf(svg, {
 *   canvas: { name: "business-card", width: 89, height: 59, bleed: 2 },
 *   colors: [
 *     { rgb: [0, 0, 0], cmyk: [72, 62, 52, 100] },
 *     { rgb: [255, 255, 255], cmyk: [0, 0, 0, 0] },
 *   ],
 *   print: {
 *     outputConditionIdentifier: "FOGRA39",
 *     outputCondition: "Coated FOGRA39 (ISO 12647-2:2004)",
 *     registryName: "http://www.color.org",
 *     date: [2026, 12, 10],
 *   },
 *   producer: "sharadox-brand-generator",
 * });
 */
export function writePdf(svg: string, options: PdfWriteOptions): Uint8Array {
  const { canvas, print } = options;
  const shapes = readSvgShapes(svg);
  const colors = options.colors.map(({ rgb, cmyk }: PdfColor) => ({
    rgb,
    cmyk: cmyk.map((value) => f32(value / 100)),
  }));
  const cmykOf = (paint: ShapePaint): string => {
    if (paint.opacity !== 1) {
      throw new Error("print has no transparency");
    }
    const found = colors.filter(({ rgb }) => rgb.every((channel, index) => channel === paint.rgb[index]));
    const first = found[0];
    if (first === undefined) {
      throw new Error(`the print color [${paint.rgb.join(", ")}] is not a palette color`);
    }
    if (!found.every(({ cmyk }) => cmyk.every((value, index) => value === first.cmyk[index]))) {
      throw new Error(`palettes with the color [${paint.rgb.join(", ")}] have different CMYK colors`);
    }
    return numbers(first.cmyk);
  };

  const k = POINTS_PER_MILLIMETER;
  const lines = [`${numbers([k, 0, 0, -k, 0, f32(f32(canvas.height) * k)])} cm`];
  for (const { path, transform: t, fill, stroke } of shapes) {
    lines.push("q", `${numbers([t.sx, t.ky, t.kx, t.sy, t.tx, t.ty])} cm`);
    if (fill !== undefined) {
      lines.push(`${cmykOf(fill)} k`, ...outline(path), fill.rule === "evenodd" ? "f*" : "f");
    }
    if (stroke !== undefined) {
      lines.push(
        `${cmykOf(stroke)} K`,
        `${numbers([stroke.width])} w`,
        `${LINE_CAPS[stroke.lineCap]} J`,
        `${LINE_JOINS[stroke.lineJoin]} j`,
        `${numbers([stroke.miterLimit])} M`,
      );
      if (stroke.dashArray !== undefined) {
        lines.push(`[${numbers(stroke.dashArray)}] ${numbers([stroke.dashOffset])} d`);
      }
      lines.push(...outline(path), "S");
    }
    lines.push("Q");
  }
  const content = lines.join("\n");

  const width = f32(f32(canvas.width) * k);
  const height = f32(f32(canvas.height) * k);
  const bleed = f32(f32(canvas.bleed) * k);
  const box = numbers([0, 0, width, height]);
  const date = writeDate(print.date);
  const identifier = writePdfString(fileIdentifier(content));

  const objects = [
    dictionary([
      "/Type /Catalog",
      "/Pages 2 0 R",
      `/OutputIntents [${dictionary(
        [
          "/Type /OutputIntent",
          "/S /GTS_PDFX",
          `/OutputCondition ${writePdfTextString(print.outputCondition)}`,
          `/OutputConditionIdentifier ${writePdfTextString(print.outputConditionIdentifier)}`,
          `/RegistryName ${writePdfTextString(print.registryName)}`,
          `/Info ${writePdfTextString(print.outputCondition)}`,
        ],
        "  ",
      )}]`,
    ]),
    dictionary(["/Type /Pages", "/Kids [3 0 R]", "/Count 1"]),
    dictionary([
      "/Type /Page",
      "/Parent 2 0 R",
      `/MediaBox [${box}]`,
      `/BleedBox [${box}]`,
      `/TrimBox [${numbers([bleed, bleed, f32(width - bleed), f32(height - bleed)])}]`,
      "/Contents 4 0 R",
    ]),
    `${dictionary([`/Length ${content.length}`])}\nstream\n${content}\nendstream`,
    dictionary([
      `/Title ${writePdfTextString(canvas.name)}`,
      `/Producer ${writePdfTextString(options.producer)}`,
      `/CreationDate ${date}`,
      `/ModDate ${date}`,
      "/Trapped /False",
      `/GTS_PDFXVersion ${writePdfTextString("PDF/X-1:2001")}`,
      `/GTS_PDFXConformance ${writePdfTextString("PDF/X-1a:2001")}`,
    ]),
  ];

  let file = "%PDF-1.3\n%\u0080\u0080\u0080\u0080\n\n";
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(file.length);
    file += `${index + 1} 0 obj\n${object}\nendobj\n\n`;
  });
  const crossReference = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f\r\n`;
  for (const offset of offsets) {
    file += `${String(offset).padStart(10, "0")} 00000 n\r\n`;
  }
  file += "trailer\n";
  file += dictionary([
    `/Size ${objects.length + 1}`,
    "/Root 1 0 R",
    "/Info 5 0 R",
    `/ID [${identifier} ${identifier}]`,
  ]);
  file += `\nstartxref\n${crossReference}\n%%EOF`;
  return Uint8Array.from(file, (character) => character.charCodeAt(0));
}

/** The path operators of a path (a quadratic curve as a cubic one, in f32). */
function outline({ verbs, points }: PathData): string[] {
  const lines: string[] = [];
  let index = 0;
  let lastX = 0;
  let lastY = 0;
  const take = (count: number): number[] => {
    const taken = points.slice(index, index + count);
    index += count;
    return taken;
  };
  for (const verb of verbs) {
    if (verb === "close") {
      lines.push("h");
      continue;
    }
    if (verb === "quadratic") {
      const [controlX, controlY, x, y] = take(4) as [number, number, number, number];
      lines.push(
        `${numbers([
          f32(lastX + f32(TWO_THIRDS * f32(controlX - lastX))),
          f32(lastY + f32(TWO_THIRDS * f32(controlY - lastY))),
          f32(x + f32(TWO_THIRDS * f32(controlX - x))),
          f32(y + f32(TWO_THIRDS * f32(controlY - y))),
          x,
          y,
        ])} c`,
      );
    } else {
      const values = take(verb === "cubic" ? 6 : 2);
      lines.push(`${numbers(values)} ${verb === "move" ? "m" : verb === "line" ? "l" : "c"}`);
    }
    lastX = points[index - 2]!;
    lastY = points[index - 1]!;
  }
  return lines;
}

/** f32 numbers as pdf-writer writes them, separated by spaces. */
function numbers(values: readonly number[]): string {
  return values.map(writePdfNumber).join(" ");
}

/** A pretty-printed PDF dictionary, its entries indented two spaces deeper than the dictionary. */
function dictionary(entries: string[], indent = ""): string {
  return `<<${entries.map((entry) => `\n${indent}  ${entry}`).join("")}\n${indent}>>`;
}

/** pdf-writer's `Date` with every part set and a UTC offset of zero: `(D:yyyymmdd000000Z)`. */
function writeDate([year, month, day]: readonly [number, number, number]): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  // Rust's `as u16` and `as u8` casts, then pdf-writer's limits.
  const fullYear = Math.min(year & 0xffff, 9999);
  const fullMonth = Math.min(Math.max(month & 0xff, 1), 12);
  const fullDay = Math.min(Math.max(day & 0xff, 1), 31);
  return `(D:${String(fullYear).padStart(4, "0")}${two(fullMonth)}${two(fullDay)}000000Z)`;
}

/** The file ID: FNV-1a (64 bits) of the content with two seeds, big-endian, one after the other. */
function fileIdentifier(content: string): number[] {
  return [...fnv(content, 0xcbf29ce4, 0x84222325), ...fnv(content, 0x84222325, 0xcbf29ce4)];
}

/** 64-bit FNV-1a of a byte string from a seed (high and low 32 bits), as 8 big-endian bytes. */
function fnv(content: string, seedHigh: number, seedLow: number): number[] {
  const twoTo32 = 4294967296;
  let high = seedHigh;
  let low = seedLow;
  for (let index = 0; index < content.length; index += 1) {
    low = (low ^ content.charCodeAt(index)) >>> 0;
    // × 0x100000001b3 = × 2^40 + × 0x1b3, modulo 2^64.
    const lowProduct = low * 0x1b3;
    const carry = Math.floor(lowProduct / twoTo32);
    const nextLow = lowProduct % twoTo32;
    high = (high * 0x1b3 + carry + (low % 0x1000000) * 256) % twoTo32;
    low = nextLow;
  }
  const bytes: number[] = [];
  for (const word of [high, low]) {
    bytes.push((word >>> 24) & 0xff, (word >>> 16) & 0xff, (word >>> 8) & 0xff, word & 0xff);
  }
  return bytes;
}
