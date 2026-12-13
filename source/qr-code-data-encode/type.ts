/** A QR code's content as data codewords, terminated and padded to its version's capacity. */
export interface QrCodeData {
  /** The version the codewords fill, 1 to 40. */
  version: number;
  /** The data codewords (bytes), before error correction. */
  codewords: number[];
}

/** An encoding mode of a run of content bytes. */
export type QrCodeMode = "numeric" | "alphanumeric" | "byte" | "kanji";

/** A run of content bytes encoded in one mode, from `begin` to `end` (excluded). */
export interface QrCodeSegment {
  mode: QrCodeMode;
  begin: number;
  end: number;
}
