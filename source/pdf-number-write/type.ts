/** A positive decimal number as its significant digits and a power of ten: `digits × 10^exponent`. */
export interface DecimalDigits {
  /** The significant digits, without leading or trailing zeros. */
  digits: string;
  /** The power of ten the digits are multiplied by. */
  exponent: number;
}
