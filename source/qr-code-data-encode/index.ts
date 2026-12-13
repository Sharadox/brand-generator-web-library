import type { QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";
import type {
  QrCodeData,
  QrCodeMode,
  QrCodeSegment,
} from "@sharadox/brand-generator-web-library/qr-code-data-encode/type";
import { getQrCodeBlockLayout } from "@sharadox/brand-generator-web-library/qr-code-block-layout";

/*
 * A port of the Rust crate `qrcode` 0.15.0 (`bits.rs`, `optimize.rs`), kept step for step so that the same content
 * gives the same segments, codewords and version: the crate reads the bytes as Shift JIS kanji wherever its parser
 * sees a kanji pair, UTF-8 included.
 */

/** Byte classes of the crate's parser (`ExclCharSet`). */
const END = 0;
const SYMBOL = 1;
const NUMERIC = 2;
const ALPHA = 3;
const KANJI_HIGH_1 = 4;
const KANJI_HIGH_2 = 5;
const KANJI_HIGH_3 = 6;
const KANJI_LOW_1 = 7;
const KANJI_LOW_2 = 8;
const BYTE = 9;

/** Parser states (`State`), each the first row of its ten transitions. */
const INITIAL = 0;
const IN_NUMERIC = 10;
const IN_ALPHA = 20;
const IN_BYTE = 30;
const IN_KANJI_HIGH_12 = 40;
const IN_KANJI_HIGH_3 = 50;
const IN_KANJI = 60;

/** Parser actions (`Action`): `null` waits, a mode ends a segment, `"kanji-and-byte"` ends a kanji run and a byte. */
type Action = QrCodeMode | "kanji-and-byte" | null;

/** The next state after each byte class, the same from every state but the kanji ones' exceptions below. */
// prettier-ignore
const STATE: readonly number[] = [
  INITIAL, IN_ALPHA, IN_NUMERIC, IN_ALPHA, IN_KANJI_HIGH_12, IN_KANJI_HIGH_12, IN_KANJI_HIGH_3, IN_BYTE, IN_BYTE, IN_BYTE,
];

/** The crate's `STATE_TRANSITION` table: for each state, the next state and action of each byte class. */
const TRANSITION: readonly (readonly [number, Action])[] = [
  ...STATE.map((next) => [next, null] as const),
  ...STATE.map((next, set) => [next, set === NUMERIC ? null : "numeric"] as const),
  ...STATE.map((next, set) => [next, set === SYMBOL || set === ALPHA ? null : "alphanumeric"] as const),
  ...STATE.map((next, set) => [next, set >= KANJI_LOW_1 ? null : "byte"] as const),
  ...STATE.map((next, set) =>
    set === END || set === SYMBOL || set === NUMERIC || set === BYTE
      ? ([next, "kanji-and-byte"] as const)
      : ([IN_KANJI, null] as const),
  ),
  ...STATE.map((next, set) =>
    set === ALPHA || set === KANJI_HIGH_1 || set === KANJI_LOW_1
      ? ([IN_KANJI, null] as const)
      : ([next, "kanji-and-byte"] as const),
  ),
  ...STATE.map((next, set) =>
    set === KANJI_HIGH_1 || set === KANJI_HIGH_2 || set === KANJI_HIGH_3
      ? ([next, null] as const)
      : ([next, "kanji"] as const),
  ),
];

const ALPHANUMERIC = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:";

/** The crate's `ExclCharSet::from_u8`. */
function classify(byte: number): number {
  if (byte >= 0x30 && byte <= 0x39) return NUMERIC;
  if (byte >= 0x41 && byte <= 0x5a) return ALPHA;
  if (ALPHANUMERIC.includes(String.fromCharCode(byte))) return SYMBOL;
  if (byte >= 0x81 && byte <= 0x9f) return KANJI_HIGH_1;
  if (byte >= 0xe0 && byte <= 0xea) return KANJI_HIGH_2;
  if (byte === 0xeb) return KANJI_HIGH_3;
  if (byte === 0x40 || (byte >= 0x5b && byte <= 0x7e) || byte === 0x80 || (byte >= 0xa0 && byte <= 0xbf)) {
    return KANJI_LOW_1;
  }
  if ((byte >= 0xc0 && byte <= 0xdf) || (byte >= 0xec && byte <= 0xfc)) return KANJI_LOW_2;
  return BYTE;
}

/** The crate's `Parser`: splits the bytes into runs of the narrowest mode each fits. */
function parse(data: Uint8Array): QrCodeSegment[] {
  const segments: QrCodeSegment[] = [];
  let state = INITIAL;
  let begin = 0;
  for (let index = 0; index <= data.length; index += 1) {
    const set = index < data.length ? classify(data[index]!) : END;
    const [next, action] = TRANSITION[state + set]!;
    state = next;
    if (action === null) continue;
    if (action === "kanji-and-byte") {
      const kanjiEnd = index - 1;
      if (begin !== kanjiEnd) {
        segments.push({ mode: "kanji", begin, end: kanjiEnd });
        begin = kanjiEnd;
      }
      segments.push({ mode: "byte", begin, end: index });
    } else {
      segments.push({ mode: action, begin, end: index });
    }
    begin = index;
  }
  return segments;
}

/** The crate's `Mode::length_bits_count` for normal versions. */
function lengthBits(mode: QrCodeMode, version: number): number {
  const sizes = { numeric: [10, 12, 14], alphanumeric: [9, 11, 13], byte: [8, 16, 16], kanji: [8, 10, 12] }[mode];
  return sizes[version <= 9 ? 0 : version <= 26 ? 1 : 2]!;
}

/** The crate's `Segment::encoded_len`: the mode indicator, the length and the data, in bits. */
function encodedLength({ mode, begin, end }: QrCodeSegment, version: number): number {
  const size = end - begin;
  const data = {
    numeric: Math.ceil((size * 10) / 3),
    alphanumeric: Math.ceil((size * 11) / 2),
    byte: size * 8,
    kanji: Math.floor(size / 2) * 13,
  }[mode];
  return 4 + lengthBits(mode, version) + data;
}

/** The crate's `Mode::max`: the mode that can hold both. */
function widerMode(first: QrCodeMode, second: QrCodeMode): QrCodeMode {
  if (first === second) return first;
  if (first === "numeric" && second === "alphanumeric") return second;
  if (first === "alphanumeric" && second === "numeric") return first;
  return "byte";
}

/** The crate's `Optimizer`: merges each segment into the previous one whenever that is no longer. */
function optimize(segments: QrCodeSegment[], version: number): QrCodeSegment[] {
  const optimized: QrCodeSegment[] = [];
  const [first, ...rest] = segments;
  if (first === undefined) return optimized;
  let last: QrCodeSegment = first;
  let lastLength = encodedLength(last, version);
  for (const segment of rest) {
    const length = encodedLength(segment, version);
    const merged: QrCodeSegment = { mode: widerMode(last.mode, segment.mode), begin: last.begin, end: segment.end };
    const mergedLength = encodedLength(merged, version);
    if (lastLength + length >= mergedLength) {
      last = merged;
      lastLength = mergedLength;
    } else {
      optimized.push(last);
      last = segment;
      lastLength = length;
    }
  }
  optimized.push(last);
  return optimized;
}

const fitError = (level: QrErrorCorrection, version?: number): Error =>
  new Error(
    version === undefined
      ? `The content does not fit a QR code at error correction level ${level}.`
      : `The content does not fit a QR code of version ${String(version)} at error correction level ${level}.`,
  );

/** The data capacity in bits (`DATA_LENGTHS`). */
const capacity = (version: number, level: QrErrorCorrection): number =>
  getQrCodeBlockLayout(version, level).dataBytes * 8;

/** The crate's `find_min_version`, its binary search kept as it is. */
function findMinimumVersion(length: number, level: QrErrorCorrection): number {
  let base = 0;
  let size = 39;
  while (size > 1) {
    const half = Math.floor(size / 2);
    const middle = base + half;
    base = capacity(middle + 1, level) > length ? base : middle;
    size -= half;
  }
  base = capacity(base + 1, level) >= length ? base : base + 1;
  return base + 1;
}

/** Writes the segments as bits at a version, then the terminator and the padding (`push_segments`, `push_terminator`). */
function write(
  data: Uint8Array,
  segments: QrCodeSegment[],
  version: number,
  level: QrErrorCorrection,
  asked?: number,
): QrCodeData {
  const bits: number[] = [];
  const push = (count: number, number: number): void => {
    for (let bit = count - 1; bit >= 0; bit -= 1) bits.push(Math.floor(number / 2 ** bit) % 2);
  };
  for (const { mode, begin, end } of segments) {
    const slice = data.subarray(begin, end);
    const characters = mode === "kanji" ? slice.length / 2 : slice.length;
    const length = lengthBits(mode, version);
    if (characters >= 2 ** length) throw fitError(level, asked);
    push(4, { numeric: 1, alphanumeric: 2, byte: 4, kanji: 8 }[mode]);
    push(length, characters);
    if (mode === "numeric") {
      for (let index = 0; index < slice.length; index += 3) {
        const chunk = slice.subarray(index, index + 3);
        push(chunk.length * 3 + 1, Number(String.fromCharCode(...chunk)));
      }
    } else if (mode === "alphanumeric") {
      for (let index = 0; index < slice.length; index += 2) {
        const chunk = [...slice.subarray(index, index + 2)].map((byte) =>
          ALPHANUMERIC.indexOf(String.fromCharCode(byte)),
        );
        push(
          chunk.length * 5 + 1,
          chunk.reduce((total, digit) => total * 45 + digit, 0),
        );
      }
    } else if (mode === "byte") {
      for (const byte of slice) push(8, byte);
    } else {
      for (let index = 0; index < slice.length; index += 2) {
        const point = slice[index]! * 256 + slice[index + 1]!;
        const offset = point - (point < 0xe040 ? 0x8140 : 0xc140);
        push(13, Math.floor(offset / 256) * 0xc0 + (offset % 256));
      }
    }
  }
  const available = capacity(version, level);
  if (bits.length > available) throw fitError(level, asked);
  push(Math.min(4, available - bits.length), 0);
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords: number[] = [];
  for (let index = 0; index < bits.length; index += 8) {
    codewords.push(bits.slice(index, index + 8).reduce((byte, bit) => byte * 2 + bit, 0));
  }
  for (let pad = 0; codewords.length < available / 8; pad += 1) codewords.push(pad % 2 === 0 ? 0xec : 0x11);
  return { version, codewords };
}

/**
 * Encodes a QR code's content (its bytes) as data codewords, exactly as the Rust crate `qrcode` 0.15.0 does: the same
 * segments and modes, the same terminator and padding. Without a version, it takes the smallest that fits
 * (`QrCode::with_error_correction_level`); with one, it fills that version (`QrCode::with_version`).
 *
 * @throws Error when the content does not fit the version, or any version.
 * @example
 * ```ts
 * encodeQrCodeData(new TextEncoder().encode("HELLO WORLD"), "Q");
 * // { version: 1, codewords: [32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236] }
 * ```
 */
export function encodeQrCodeData(data: Uint8Array, level: QrErrorCorrection, version?: number): QrCodeData {
  const segments = parse(data);
  if (version !== undefined) return write(data, optimize(segments, version), version, level, version);
  for (const trial of [9, 26, 40]) {
    const optimized = optimize(segments, trial);
    const length = optimized.reduce((total, segment) => total + encodedLength(segment, trial), 0);
    if (length <= capacity(trial, level)) {
      return write(data, optimized, findMinimumVersion(length, level), level);
    }
  }
  throw fitError(level);
}
