import { readFileSync } from "node:fs";
import * as harfbuzz from "harfbuzzjs";
import opentype from "opentype.js";
import type { Glyph, Layout } from "@sharadox/brand-generator-web-library/text-font/type";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** Text size, baseline and line box height, in user units. */
export const FONT_SIZE = 22;
export const BASELINE = 24;
export const LINE_HEIGHT = 32;
/**
 * A text line is 4 parts of 8: the top and bottom ones are (nearly) always empty, so vertical spacing is measured to
 * the middle ones.
 */
export const LINE_INSET = LINE_HEIGHT / 4;

type Point = [number, number];
/** A segment's points (2: line, 3: quadratic, 4: cubic), in font units with y up. */
type Segment = Point[];

/**
 * A font file, shaped with HarfBuzz (the font's kerning and default features, ligatures off) and outlined from its
 * own glyph data, at the brand's text size.
 *
 * @example
 * const font = new TextFont("/usr/share/fonts/OTF/Geist-SemiBold.otf");
 * font.layout("Sharadox").width; // 126.614
 */
export class TextFont {
  readonly #font: harfbuzz.Font;
  readonly #outlines: opentype.Font;
  readonly #scale: number;

  constructor(path: string) {
    const data = readFileSync(path);
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
    const face = new harfbuzz.Face(new harfbuzz.Blob(buffer), 0);
    this.#font = new harfbuzz.Font(face);
    this.#outlines = opentype.parse(buffer);
    this.#scale = FONT_SIZE / face.upem;
  }

  #shape(text: string, features: string[]) {
    const buffer = new harfbuzz.Buffer();
    buffer.addText(text);
    buffer.guessSegmentProperties();
    harfbuzz.shape(
      this.#font,
      buffer,
      features.map((feature) => harfbuzz.Feature.fromString(feature)!),
    );
    return { infos: buffer.getGlyphInfos(), positions: buffer.getGlyphPositions() };
  }

  /** Whether the font joins some of the text's characters into one glyph by default (a ligature, like `fi`). */
  joins(text: string): boolean {
    return this.#shape(text, []).infos.length !== [...text].length;
  }

  /**
   * The text shaped without ligatures: each glyph with ink, its outline and exact ink extents; `letterSpacing` (in em)
   * is added after every character, as CSS does.
   */
  layout(text: string, letterSpacing = 0): Layout {
    const { infos, positions } = this.#shape(text, ["-liga", "-clig", "-dlig"]);
    const scale = this.#scale;
    const spacing = (letterSpacing * FONT_SIZE) / scale;
    let pen = 0;
    let start: number | undefined;
    let end = 0;
    const glyphs: Glyph[] = [];
    infos.forEach((info, index) => {
      const place = positions[index]!;
      const character = String.fromCodePoint(text.codePointAt(info.cluster)!);
      const contours = this.#contours(info.codepoint);
      const origin = pen + place.xOffset;
      pen += place.xAdvance + spacing;
      const extent = inkExtent(contours);
      if (!extent) return;
      const [minimum, maximum] = extent;
      const inkStart = (origin + minimum) * scale;
      start ??= inkStart;
      end = (origin + maximum) * scale;
      glyphs.push({
        character,
        path: writeOutline(contours, minimum, scale),
        bearing: minimum * scale,
        inkWidth: (maximum - minimum) * scale,
        position: inkStart - start,
      });
    });
    return { glyphs, width: end - (start ?? 0) };
  }

  /** A glyph's contours of segments, in font units with y up. */
  #contours(glyph: number): Segment[][] {
    const contours: Segment[][] = [];
    let current: Point = [0, 0];
    for (const command of this.#outlines.glyphs.get(glyph).path.commands) {
      if (command.type === "Z") continue;
      const point: Point = [command.x, command.y];
      if (command.type === "M") contours.push([]);
      else if (command.type === "L") contours.at(-1)!.push([current, point]);
      else if (command.type === "Q") contours.at(-1)!.push([current, [command.x1, command.y1], point]);
      else contours.at(-1)!.push([current, [command.x1, command.y1], [command.x2, command.y2], point]);
      current = point;
    }
    return contours.filter((contour) => contour.length);
  }
}

/** The exact horizontal ink extent: segment ends and curve extrema. */
export function inkExtent(contours: Segment[][]): [number, number] | undefined {
  const values: number[] = [];
  for (const segment of contours.flat()) {
    const x = segment.map(([value]) => value);
    values.push(x[0]!, x.at(-1)!);
    for (const t of extrema(x)) values.push(evaluate(x, t));
  }
  if (!values.length) return undefined;
  return [values.reduce((a, b) => Math.min(a, b)), values.reduce((a, b) => Math.max(a, b))];
}

/** Absolute, spaced commands (`M`, `L`, `Q`, `C`, `Z`), in user units, the ink starting at x = 0. */
function writeOutline(contours: Segment[][], minimum: number, scale: number): string {
  const xy = ([x, y]: Point) => `${writeNumber((x - minimum) * scale)} ${writeNumber(BASELINE - y * scale)}`;
  const parts: string[] = [];
  for (const contour of contours) {
    parts.push(`M ${xy(contour[0]![0]!)}`);
    for (const segment of contour) {
      const command = segment.length === 2 ? "L" : segment.length === 3 ? "Q" : "C";
      parts.push(`${command} ${segment.slice(1).map(xy).join(" ")}`);
    }
    parts.push("Z");
  }
  return parts.join(" ");
}

/** Parameters in (0, 1) where a quadratic or cubic Bézier coordinate has a local extremum. */
export function extrema(values: number[]): number[] {
  const inside = (t: number) => t > 0 && t < 1;
  if (values.length === 3) {
    const [p0, p1, p2] = values as [number, number, number];
    const denominator = p0 - 2 * p1 + p2;
    if (denominator === 0) return [];
    const t = (p0 - p1) / denominator;
    return inside(t) ? [t] : [];
  }
  if (values.length === 4) {
    const [p0, p1, p2, p3] = values as [number, number, number, number];
    const a = 3 * (-p0 + 3 * p1 - 3 * p2 + p3);
    const b = 6 * (p0 - 2 * p1 + p2);
    const c = 3 * (p1 - p0);
    let roots: number[];
    if (Math.abs(a) < 1e-12) roots = Math.abs(b) < 1e-12 ? [] : [-c / b];
    else {
      const discriminant = b * b - 4 * a * c;
      if (discriminant < 0) roots = [];
      else {
        const root = Math.sqrt(discriminant);
        roots = [(-b + root) / (2 * a), (-b - root) / (2 * a)];
      }
    }
    return roots.filter(inside);
  }
  return [];
}

function evaluate(values: number[], t: number): number {
  const u = 1 - t;
  if (values.length === 3) return u * u * values[0]! + 2 * u * t * values[1]! + t * t * values[2]!;
  return u * u * u * values[0]! + 3 * u * u * t * values[1]! + 3 * u * t * t * values[2]! + t * t * t * values[3]!;
}
