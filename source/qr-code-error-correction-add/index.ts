import type { QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";
import type { QrCodeCodewords } from "@sharadox/brand-generator-web-library/qr-code-error-correction-add/type";
import { getQrCodeBlockLayout } from "@sharadox/brand-generator-web-library/qr-code-block-layout";

/** Powers of α in GF(256) with the QR code polynomial x⁸ + x⁴ + x³ + x² + 1 (the crate's `EXP_TABLE`). */
const EXPONENT: number[] = [];
/** The logarithm of each nonzero element (the crate's `LOG_TABLE`). */
const LOGARITHM: number[] = [];
for (let power = 0, value = 1; power < 255; power += 1) {
  EXPONENT[power] = value;
  LOGARITHM[value] = power;
  value = value >= 0x80 ? (value * 2) ^ 0x11d : value * 2;
}

/** The generator polynomial of a degree, as the logarithms of its coefficients after the leading 1. */
function generator(degree: number): number[] {
  let coefficients = [1];
  for (let root = 0; root < degree; root += 1) {
    const next = [...coefficients, 0];
    coefficients.forEach((coefficient, index) => {
      next[index + 1]! ^= EXPONENT[(LOGARITHM[coefficient]! + root) % 255]!;
    });
    coefficients = next;
  }
  return coefficients.slice(1).map((coefficient) => LOGARITHM[coefficient]!);
}

/** The crate's `create_error_correction_code`: the remainder of the block divided by the generator. */
function errorCorrectionOf(block: number[], degree: number): number[] {
  const divisor = generator(degree);
  const remainder = [...block, ...Array.from({ length: degree }, () => 0)];
  for (let index = 0; index < block.length; index += 1) {
    const lead = remainder[index]!;
    if (lead === 0) continue;
    divisor.forEach((power, offset) => {
      remainder[index + 1 + offset]! ^= EXPONENT[(power + LOGARITHM[lead]!) % 255]!;
    });
  }
  return remainder.slice(block.length);
}

/** The crate's `interleave`: the first codeword of every block, then the second, and so on. */
function interleave(blocks: number[][]): number[] {
  const columns: number[][] = [];
  for (const block of blocks) {
    block.forEach((codeword, index) => {
      (columns[index] ??= []).push(codeword);
    });
  }
  return columns.flat();
}

/**
 * Splits a QR code's data codewords into its version's blocks, adds each block's Reed-Solomon error correction, and
 * interleaves both as the Rust crate `qrcode` 0.15.0 does (`construct_codewords`).
 *
 * @example
 * ```ts
 * addQrCodeErrorCorrection([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236], 1, "Q").errorCorrection;
 * // [168, 72, 22, 82, 217, 54, 156, 0, 46, 15, 180, 122, 16]
 * ```
 */
export function addQrCodeErrorCorrection(
  codewords: number[],
  version: number,
  level: QrErrorCorrection,
): QrCodeCodewords {
  const { groups, errorCorrectionBytes } = getQrCodeBlockLayout(version, level);
  const blocks: number[][] = [];
  let start = 0;
  for (const { size, count } of groups) {
    for (let block = 0; block < count; block += 1, start += size) blocks.push(codewords.slice(start, start + size));
  }
  return {
    data: interleave(blocks),
    errorCorrection: interleave(blocks.map((block) => errorCorrectionOf(block, errorCorrectionBytes))),
  };
}
