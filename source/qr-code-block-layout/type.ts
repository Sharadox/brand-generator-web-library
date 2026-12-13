/** Blocks of the same data size, the data codewords split among them. */
export interface QrCodeBlockGroup {
  /** The data codewords in each block. */
  size: number;
  /** The number of blocks. */
  count: number;
}

/** How a QR code version and error correction level split their codewords into blocks. */
export interface QrCodeBlockLayout {
  /** One or two groups, the second with blocks one codeword larger. */
  groups: QrCodeBlockGroup[];
  /** The error correction codewords added to each block. */
  errorCorrectionBytes: number;
  /** The data codewords in all, the content's capacity in bytes. */
  dataBytes: number;
}
