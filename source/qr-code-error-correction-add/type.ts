/** A QR code's codewords in the order they are drawn: the blocks' data interleaved, then their error correction. */
export interface QrCodeCodewords {
  /** The data codewords, interleaved across the blocks. */
  data: number[];
  /** The Reed-Solomon error correction codewords, interleaved across the blocks. */
  errorCorrection: number[];
}
