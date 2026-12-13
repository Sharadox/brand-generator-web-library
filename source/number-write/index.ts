/**
 * Writes a number with full precision but without float noise: rounded exactly at 12 decimals (ties to even, as
 * Rust's `{:.12}` does), then without trailing zeros; negative zero is `0`.
 *
 * @example
 * writeNumber(16.875); // "16.875"
 * writeNumber(0.1 + 0.2); // "0.3"
 */
export function writeNumber(value: number): string {
  const negative = value < 0 || Object.is(value, -0);
  const [mantissa, exponent] = decompose(Math.abs(value));
  const scale = 10n ** 12n;
  let units: bigint;
  if (exponent >= 0) {
    units = (mantissa << BigInt(exponent)) * scale;
  } else {
    const numerator = mantissa * scale;
    const denominator = 1n << BigInt(-exponent);
    units = numerator / denominator;
    const twice = (numerator % denominator) * 2n;
    if (twice > denominator || (twice === denominator && units % 2n === 1n)) units += 1n;
  }
  if (units === 0n) return "0";
  const digits = units.toString().padStart(13, "0");
  const text = `${digits.slice(0, -12)}.${digits.slice(-12)}`.replace(/0+$/, "").replace(/\.$/, "");
  return negative ? `-${text}` : text;
}

/** A finite non-negative double as `mantissa × 2^exponent`, exactly. */
function decompose(value: number): [bigint, number] {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const high = view.getUint32(0);
  const low = view.getUint32(4);
  const biased = (high >>> 20) & 0x7ff;
  const fraction = (BigInt(high & 0xfffff) << 32n) | BigInt(low);
  if (biased === 0) return [fraction, -1074];
  return [fraction | (1n << 52n), biased - 1075];
}
