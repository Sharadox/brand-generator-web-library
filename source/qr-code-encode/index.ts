import type { QrCode, QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";
import { encodeQrCodeData } from "@sharadox/brand-generator-web-library/qr-code-data-encode";
import { addQrCodeErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-error-correction-add";
import { drawQrCodeMatrix } from "@sharadox/brand-generator-web-library/qr-code-matrix-draw";

/**
 * Encodes text (as UTF-8) in a normal QR code, module for module as the Rust crate `qrcode` 0.15.0 does: the same
 * segments and modes, error correction, mask and format and version information. Without a version, it takes the
 * smallest that fits, like `QrCode::with_error_correction_level(content, level)`; with one, it uses it, like
 * `QrCode::with_version(content, Version::Normal(version), level)`.
 *
 * @param content The text to encode.
 * @param level The error correction level.
 * @param version The version, 1 to 40; the smallest that fits when not given.
 * @throws Error when the version is not a whole number from 1 to 40, or when the content does not fit.
 * @example
 * ```ts
 * const { version } = encodeQrCode("https://sharadox.com", "L"); // 2
 * const { width, dark } = encodeQrCode("mailto:contact@sharadox.com", "L", version);
 * dark[row * width + column]; // true when that module is dark
 * ```
 */
export function encodeQrCode(content: string, level: QrErrorCorrection, version?: number): QrCode {
  if (version !== undefined && !(Number.isInteger(version) && version >= 1 && version <= 40)) {
    throw new Error(`A QR code version is a whole number from 1 to 40, not ${String(version)}.`);
  }
  const data = encodeQrCodeData(new TextEncoder().encode(content), level, version);
  const codewords = addQrCodeErrorCorrection(data.codewords, data.version, level);
  return {
    version: data.version,
    width: data.version * 4 + 17,
    dark: drawQrCodeMatrix(data.version, level, codewords.data, codewords.errorCorrection),
  };
}
