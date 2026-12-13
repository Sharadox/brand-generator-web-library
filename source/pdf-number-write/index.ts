import type { DecimalDigits } from "@sharadox/brand-generator-web-library/pdf-number-write/type";

/** The smallest absolute value pdf-writer writes with ryu, as an f32 (`1e-6`). */
const SMALLEST = Math.fround(1e-6);
/** The absolute value from which pdf-writer stops using ryu, as an f32 (`1e12`). */
const LARGEST = Math.fround(1e12);

/**
 * Writes an f32 number the way pdf-writer 0.15 writes a PDF real: as an integer when it is one (Rust's saturating
 * `as i32` cast), otherwise as ryu's shortest decimal that reads back as the same f32, and through Rust's `Display`
 * for the extreme values ryu does not take.
 *
 * @param value - An f32 value (already rounded with `Math.fround`).
 * @returns The number as written in a PDF.
 * @example
 * writePdfNumber(Math.fround(72 / Math.fround(25.4))); // "2.8346457"
 * writePdfNumber(89); // "89"
 */
export function writePdfNumber(value: number): string {
  const integer = toInteger(value);
  if (Math.fround(integer) === value) {
    return String(integer);
  }
  const magnitude = Math.abs(value);
  if (magnitude > SMALLEST && magnitude < LARGEST) {
    return writeRyu(value);
  }
  return writeDisplay(value);
}

/** Rust's `value as i32`: truncates, saturates at the i32 bounds and turns NaN into 0. */
function toInteger(value: number): number {
  if (Number.isNaN(value)) {
    return 0;
  }
  return Math.min(2147483647, Math.max(-2147483648, Math.trunc(value))) + 0;
}

/** ryu's `format32` of an f32 value strictly between 1e-6 and 1e12 in magnitude, not an i32 integer. */
function writeRyu(value: number): string {
  const sign = value < 0 ? "-" : "";
  const { digits, exponent } = shortestDigits(Math.abs(value));
  const length = digits.length;
  const position = length + exponent;
  if (exponent >= 0) {
    return `${sign}${digits}${"0".repeat(exponent)}.0`;
  }
  if (position > 0) {
    return `${sign}${digits.slice(0, position)}.${digits.slice(position)}`;
  }
  // Between 1e-6 and 1e12, ryu's exponent forms never come up.
  return `${sign}0.${"0".repeat(-position)}${digits}`;
}

/** Rust's `Display` of an f32: its shortest digits, never in exponent form. */
function writeDisplay(value: number): string {
  if (Number.isNaN(value)) {
    return "NaN";
  }
  if (!Number.isFinite(value)) {
    return value > 0 ? "inf" : "-inf";
  }
  const sign = value < 0 ? "-" : "";
  const { digits, exponent } = shortestDigits(Math.abs(value));
  // Only values of at most 1e-6 (below 1: no integer part) and of at least 1e12 (integers) come here.
  if (exponent >= 0) {
    return `${sign}${digits}${"0".repeat(exponent)}`;
  }
  return `${sign}0.${"0".repeat(-(digits.length + exponent))}${digits}`;
}

/**
 * The shortest decimal digits that read back as the same f32 (the closest to the value among those, the even one on a
 * tie), as ryu finds them.
 */
function shortestDigits(value: number): DecimalDigits {
  const exact = exactValue(value);
  for (let precision = 1; ; precision += 1) {
    const [mantissaText, exponentText] = value.toExponential(precision - 1).split("e");
    const mantissa = Number(mantissaText!.replace(".", ""));
    const exponent = Number(exponentText) - (precision - 1);
    let best: { mantissa: number; distance: bigint } | undefined;
    for (const candidate of [mantissa - 1, mantissa, mantissa + 1]) {
      if (candidate > 0 && Math.fround(Number(`${candidate}e${exponent}`)) === value) {
        const distance = exactDistance(candidate, exponent, exact);
        // The closest; on a tie, the even one (ryu rounds the exact value half to even).
        if (best === undefined || distance < best.distance || (distance === best.distance && candidate % 2 === 0)) {
          best = { mantissa: candidate, distance };
        }
      }
    }
    if (best !== undefined) {
      return trimZeros(String(best.mantissa), exponent);
    }
  }
}

/** A positive f32 exactly, as `significand × 2^exponent`. */
function exactValue(value: number): { significand: bigint; exponent: number } {
  const bits = new Uint32Array(new Float32Array([value]).buffer)[0]!;
  const biased = bits >>> 23;
  const fraction = bits & 0x7fffff;
  return biased === 0
    ? { significand: BigInt(fraction), exponent: -149 }
    : { significand: BigInt(fraction | 0x800000), exponent: biased - 150 };
}

/** `|digits × 10^exponent − value|`, scaled by a power of ten and of two that only depends on the exponents. */
function exactDistance(digits: number, exponent: number, value: { significand: bigint; exponent: number }): bigint {
  const scale = (base: bigint, power: number): bigint => base ** BigInt(Math.max(0, power));
  const decimal = BigInt(digits) * scale(10n, exponent) * scale(2n, -value.exponent);
  const binary = value.significand * scale(2n, value.exponent) * scale(10n, -exponent);
  return decimal > binary ? decimal - binary : binary - decimal;
}

/** Drops the trailing zeros of a digit string, moving them into the exponent. */
function trimZeros(digits: string, exponent: number): DecimalDigits {
  const trimmed = digits.replace(/0+$/, "");
  return { digits: trimmed, exponent: exponent + digits.length - trimmed.length };
}
