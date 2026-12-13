import type { QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";

/*
 * A port of the Rust crate `qrcode` 0.15.0 (`canvas.rs`) for normal versions, kept step for step so that the same
 * codewords give the same modules: the same placement, the same mask chosen by the crate's own penalty rules, the same
 * format and version information.
 */

/** A module not drawn yet (`Module::Empty`). */
const EMPTY = 0;
/** A function or masked module (`Module::Masked`). */
const LIGHT = 1;
const DARK = 2;
/** A data module before masking (`Module::Unmasked`). */
const DATA_LIGHT = 3;
const DATA_DARK = 4;

/** The centers of the alignment patterns of versions 7 to 40, on both axes. */
// prettier-ignore
const ALIGNMENT_PATTERN_POSITIONS: readonly (readonly number[])[] = [
  [6, 22, 38], [6, 24, 42], [6, 26, 46],
  [6, 28, 50], [6, 30, 54], [6, 32, 58],
  [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
  [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82],
  [6, 30, 58, 86], [6, 34, 62, 90], [6, 28, 50, 72, 94],
  [6, 26, 50, 74, 98], [6, 30, 54, 78, 102], [6, 28, 54, 80, 106],
  [6, 32, 58, 84, 110], [6, 30, 58, 86, 114], [6, 34, 62, 90, 118],
  [6, 26, 50, 74, 98, 122], [6, 30, 54, 78, 102, 126], [6, 26, 52, 78, 104, 130],
  [6, 30, 56, 82, 108, 134], [6, 34, 60, 86, 112, 138], [6, 30, 58, 86, 114, 142],
  [6, 34, 62, 90, 118, 146], [6, 30, 54, 78, 102, 126, 150], [6, 24, 50, 76, 102, 128, 154],
  [6, 28, 54, 80, 106, 132, 158], [6, 32, 58, 84, 110, 136, 162], [6, 26, 54, 82, 110, 138, 166],
  [6, 30, 58, 86, 114, 142, 170],
];

/** The format information's two level bits: L is 01, M 00, Q 11, H 10. */
const LEVEL_BITS: Record<QrErrorCorrection, number> = { L: 0b01, M: 0b00, Q: 0b11, H: 0b10 };

/** The 15-bit format information: the level and mask, their BCH(15, 5) code, then the fixed mask 0x5412. */
function formatInformation(level: QrErrorCorrection, mask: number): number {
  const data = (LEVEL_BITS[level] << 3) | mask;
  let remainder = data;
  for (let bit = 0; bit < 10; bit += 1) remainder = (remainder << 1) ^ ((remainder >> 9) * 0x537);
  return ((data << 10) | remainder) ^ 0x5412;
}

/** The 18-bit version information of versions 7 to 40: the version and its BCH(18, 6) code. */
function versionInformation(version: number): number {
  let remainder = version;
  for (let bit = 0; bit < 12; bit += 1) remainder = (remainder << 1) ^ ((remainder >> 11) * 0x1f25);
  return (version << 12) | remainder;
}

type Point = readonly [number, number];

/** Where the format information goes, most significant bit first: around the top left finder… */
// prettier-ignore
const FORMAT_MAIN: readonly Point[] = [
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8],
  [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
];
/** …and split between the other two (negative coordinates count from the far side). */
// prettier-ignore
const FORMAT_SIDE: readonly Point[] = [
  [8, -1], [8, -2], [8, -3], [8, -4], [8, -5], [8, -6], [8, -7], [-8, 8],
  [-7, 8], [-6, 8], [-5, 8], [-4, 8], [-3, 8], [-2, 8], [-1, 8],
];
/** Where the version information goes, most significant bit first, bottom left; the top right mirrors it. */
const VERSION_BOTTOM_LEFT: readonly Point[] = [5, 4, 3, 2, 1, 0].flatMap((x) =>
  [-9, -10, -11].map((y) => [x, y] as const),
);

/** The eight mask conditions (`mask_functions`), x the column and y the row. */
const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** The finder pattern's rows across, after which the crate's penalty looks for light space. */
const FINDER = [true, false, true, true, true, false, true];

/** A square of modules, `-1` meaning the last row or column as in the crate's `Canvas`. */
class Canvas {
  readonly width: number;
  readonly modules: Uint8Array;

  constructor(width: number, modules?: Uint8Array) {
    this.width = width;
    this.modules = modules ? modules.slice() : new Uint8Array(width * width);
  }

  index(x: number, y: number): number {
    return (y < 0 ? y + this.width : y) * this.width + (x < 0 ? x + this.width : x);
  }

  get(x: number, y: number): number | undefined {
    return this.modules[this.index(x, y)];
  }

  put(x: number, y: number, dark: boolean): void {
    this.modules[this.index(x, y)] = dark ? DARK : LIGHT;
  }

  number(value: number, bits: number, points: readonly Point[]): void {
    points.forEach(([x, y], index) => {
      this.put(x, y, Math.floor(value / 2 ** (bits - 1 - index)) % 2 === 1);
    });
  }

  dark(x: number, y: number): boolean {
    return this.get(x, y) === DARK;
  }
}

function drawFinderAt(canvas: Canvas, x: number, y: number): void {
  const [left, right] = x >= 0 ? [-3, 4] : [-4, 3];
  const [top, bottom] = y >= 0 ? [-3, 4] : [-4, 3];
  for (let j = top; j <= bottom; j += 1) {
    for (let i = left; i <= right; i += 1) {
      const ring = Math.max(Math.abs(i), Math.abs(j));
      canvas.put(x + i, y + j, ring !== 4 && ring !== 2);
    }
  }
}

function drawAlignmentAt(canvas: Canvas, x: number, y: number): void {
  if (canvas.get(x, y) !== EMPTY) return;
  for (let j = -2; j <= 2; j += 1) {
    for (let i = -2; i <= 2; i += 1) canvas.put(x + i, y + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  }
}

function drawFormat(canvas: Canvas, format: number): void {
  canvas.number(format, 15, FORMAT_MAIN);
  canvas.number(format, 15, FORMAT_SIDE);
  canvas.put(8, -8, true);
}

/** The crate's `draw_all_functional_patterns`, in its order (later patterns overwrite earlier ones). */
function drawFunctionPatterns(canvas: Canvas, version: number): void {
  const { width } = canvas;
  drawFinderAt(canvas, 3, 3);
  drawFinderAt(canvas, -4, 3);
  drawFinderAt(canvas, 3, -4);
  if (version >= 2 && version <= 6) drawAlignmentAt(canvas, -7, -7);
  if (version >= 7) {
    const positions = ALIGNMENT_PATTERN_POSITIONS[version - 7]!;
    for (const x of positions) for (const y of positions) drawAlignmentAt(canvas, x, y);
  }
  drawFormat(canvas, 0);
  for (let position = 8; position <= width - 9; position += 1) {
    canvas.put(position, 6, position % 2 === 0);
    canvas.put(6, position, position % 2 === 0);
  }
  if (version >= 7) {
    const information = versionInformation(version);
    canvas.number(information, 18, VERSION_BOTTOM_LEFT);
    canvas.number(
      information,
      18,
      VERSION_BOTTOM_LEFT.map(([x, y]) => [y, x] as const),
    );
  }
}

/** The crate's `DataModuleIter`: the zigzag of two-column strips from the bottom right, skipping the timing column. */
function* dataPoints(width: number): Generator<Point> {
  let x = width - 1;
  let y = width - 1;
  for (;;) {
    const column = x <= 6 ? x + 1 : x;
    if (column <= 0) return;
    yield [x, y];
    const kind = (width - column) % 4;
    if (kind === 2 && y > 0) {
      y -= 1;
      x += 1;
    } else if (kind === 0 && y < width - 1) {
      y += 1;
      x += 1;
    } else if ((kind === 0 || kind === 2) && x === 7) {
      x -= 2;
    } else {
      x -= 1;
    }
  }
}

/** The crate's `draw_data`: each codeword's bits, most significant first, into the empty modules in order. */
function drawData(canvas: Canvas, codewords: number[]): void {
  const bits = codewords.flatMap((codeword) =>
    [7, 6, 5, 4, 3, 2, 1, 0].map((bit) => Math.floor(codeword / 2 ** bit) % 2),
  );
  let next = 0;
  for (const [x, y] of dataPoints(canvas.width)) {
    const index = canvas.index(x, y);
    if (canvas.modules[index] === EMPTY && next < bits.length) {
      canvas.modules[index] = bits[next] === 1 ? DATA_DARK : DATA_LIGHT;
      next += 1;
    }
  }
}

/** The crate's `apply_mask`: inverts the data (and still empty) modules where the mask holds, then the format. */
function applyMask(
  canvas: Canvas,
  condition: (x: number, y: number) => boolean,
  mask: number,
  level: QrErrorCorrection,
): Canvas {
  const masked = new Canvas(canvas.width, canvas.modules);
  for (let y = 0; y < masked.width; y += 1) {
    for (let x = 0; x < masked.width; x += 1) {
      const module = masked.get(x, y);
      if (module === EMPTY) masked.put(x, y, condition(x, y));
      else if (module !== LIGHT && module !== DARK) masked.put(x, y, (module === DATA_DARK) !== condition(x, y));
    }
  }
  drawFormat(masked, formatInformation(level, mask));
  return masked;
}

/** The crate's `compute_adjacent_penalty_score`: runs of five or more modules of one color. */
function adjacentPenalty(canvas: Canvas, horizontal: boolean): number {
  let total = 0;
  for (let i = 0; i < canvas.width; i += 1) {
    let last: boolean | null = null;
    let run = 1;
    for (let j = 0; j <= canvas.width; j += 1) {
      const color = j === canvas.width ? null : horizontal ? canvas.dark(j, i) : canvas.dark(i, j);
      if (color === last) {
        run += 1;
      } else {
        last = color;
        if (run >= 5) total += run - 2;
        run = 1;
      }
    }
  }
  return total;
}

/** The crate's `compute_block_penalty_score`: 2 × 2 squares of one color. */
function blockPenalty(canvas: Canvas): number {
  let total = 0;
  for (let i = 0; i < canvas.width - 1; i += 1) {
    for (let j = 0; j < canvas.width - 1; j += 1) {
      const color = canvas.get(i, j);
      if (color === canvas.get(i + 1, j) && color === canvas.get(i, j + 1) && color === canvas.get(i + 1, j + 1)) {
        total += 3;
      }
    }
  }
  return total;
}

/** The crate's `compute_finder_penalty_score`: finder-like runs without four dark-free modules on either side. */
function finderPenalty(canvas: Canvas, horizontal: boolean): number {
  let total = 0;
  for (let i = 0; i < canvas.width; i += 1) {
    const dark = (k: number): boolean => (horizontal ? canvas.dark(k, i) : canvas.dark(i, k));
    const darkInside = (k: number): boolean => k >= 0 && k < canvas.width && dark(k);
    for (let j = 0; j < canvas.width - 6; j += 1) {
      if (!FINDER.every((color, offset) => dark(j + offset) === color)) continue;
      const before = [1, 2, 3, 4].some((distance) => darkInside(j - distance));
      const after = [7, 8, 9, 10].some((distance) => darkInside(j + distance));
      if (!before || !after) total += 40;
    }
  }
  return total - 360;
}

/** The crate's `compute_balance_penalty_score`: how far the dark share is from half. */
function balancePenalty(canvas: Canvas): number {
  const dark = canvas.modules.reduce((count, module) => count + (module === DARK ? 1 : 0), 0);
  return Math.abs(Math.floor((dark * 200) / canvas.modules.length) - 100);
}

/** The crate's `compute_total_penalty_scores`, summed as its 16-bit unsigned integer. */
function penalty(canvas: Canvas): number {
  return (
    (adjacentPenalty(canvas, true) +
      adjacentPenalty(canvas, false) +
      blockPenalty(canvas) +
      finderPenalty(canvas, true) +
      finderPenalty(canvas, false) +
      balancePenalty(canvas)) %
    65536
  );
}

/**
 * Draws a normal QR code (version 1 to 40) from its interleaved data and error correction codewords exactly as the Rust
 * crate `qrcode` 0.15.0 does: function patterns, data placement, then the mask with the lowest penalty by the crate's
 * own scoring (the first one on a tie), with its format information.
 *
 * @returns Each module, row by row from the top left: `true` when dark.
 * @example
 * ```ts
 * const { data, errorCorrection } = addQrCodeErrorCorrection(encodeQrCodeData(bytes, "M").codewords, version, "M");
 * const dark = drawQrCodeMatrix(version, "M", data, errorCorrection);
 * ```
 */
export function drawQrCodeMatrix(
  version: number,
  level: QrErrorCorrection,
  data: number[],
  errorCorrection: number[],
): boolean[] {
  const canvas = new Canvas(version * 4 + 17);
  drawFunctionPatterns(canvas, version);
  drawData(canvas, [...data, ...errorCorrection]);
  const best = MASKS.map((condition, mask) => {
    const masked = applyMask(canvas, condition, mask, level);
    return { masked, penalty: penalty(masked) };
  }).reduce((best, candidate) => (candidate.penalty < best.penalty ? candidate : best));
  return Array.from(best.masked.modules, (module) => module === DARK);
}
