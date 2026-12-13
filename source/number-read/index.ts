/**
 * Reads a number the way the original generator (Rust's `str::parse::<f64>`) does: decimal and exponent forms,
 * `inf`, `infinity` and `nan` in any case; nothing for anything else (empty text, spaces, hexadecimal).
 *
 * @example
 * readNumber("33.75"); // 33.75
 * readNumber(" 1"); // undefined
 */
export function readNumber(text: string): number | undefined {
  if (!/^[+-]?(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?|inf|infinity|nan)$/i.test(text)) return undefined;
  return Number(text.replace(/^([+-]?)inf(inity)?$/i, "$1Infinity").replace(/^[+-]?nan$/i, "NaN"));
}
