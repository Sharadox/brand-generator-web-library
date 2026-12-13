/** A QR code's error correction level: about 7% (L), 15% (M), 25% (Q) or 30% (H) of it may be lost. */
export type QrErrorCorrection = "L" | "M" | "Q" | "H";

/** A QR code (normal, not Micro), as the Rust crate `qrcode` 0.15.0 draws it. */
export interface QrCode {
  /** The version, 1 to 40. */
  version: number;
  /** The number of modules on each side (`version * 4 + 17`), without the quiet zone. */
  width: number;
  /** Each module, row by row from the top left: `true` when dark. */
  dark: boolean[];
}
