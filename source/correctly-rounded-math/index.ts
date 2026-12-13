/**
 * Correctly rounded sine, cosine, tangent and two-argument arc tangent, computed with BigInt fixed point.
 *
 * Rust calls the system's libm (glibc) for these; V8's `Math` functions often differ from it in the last bit, which
 * shows wherever a value cancels to almost nothing (a quarter arc's control point at `-4.44e-16` instead of
 * `-6.66e-16`). glibc's results are the correctly rounded ones except in rare near-ties, so these functions give the
 * same bits as Rust almost always (every call the committed brand PDFs make).
 */

/** The fixed point's fractional bits. */
const SCALE = 320n;
/** One, in fixed point. */
const ONE = 1n << SCALE;
/** The cache size after which the caches start over. */
const CACHE_LIMIT = 4096;

/** π in fixed point (Machin's formula). */
const PI = 16n * arcTangentOfInverse(5n) - 4n * arcTangentOfInverse(239n);
/** π / 2 in fixed point. */
const HALF_PI = PI >> 1n;

const sineCache = new Map<number, number>();
const cosineCache = new Map<number, number>();
const tangentCache = new Map<number, number>();
const arcTangentCache = new Map<string, number>();

/**
 * The sine of an angle, correctly rounded.
 *
 * @param angle - The angle, in radians.
 * @returns Its sine.
 * @example
 * sine(-2.3561944901922836); // -0.7071067811865909 (glibc's value; V8's Math.sin gives -0.707106781186591)
 */
export function sine(angle: number): number {
  return cached(sineCache, angle, () => trigonometric(angle, "sine"));
}

/**
 * The cosine of an angle, correctly rounded.
 *
 * @param angle - The angle, in radians.
 * @returns Its cosine.
 * @example
 * cosine(-0.7853981633968083); // 0.7071067811870001
 */
export function cosine(angle: number): number {
  return cached(cosineCache, angle, () => trigonometric(angle, "cosine"));
}

/**
 * The tangent of an angle, correctly rounded.
 *
 * @param angle - The angle, in radians.
 * @returns Its tangent.
 * @example
 * tangent(0.3926990816987204); // 0.41421356237309065
 */
export function tangent(angle: number): number {
  return cached(tangentCache, angle, () => trigonometric(angle, "tangent"));
}

/**
 * The angle of the point (x, y) from the positive x axis (`atan2`), correctly rounded.
 *
 * @param y - The point's y coordinate.
 * @param x - The point's x coordinate.
 * @returns The angle, in radians, from -π to π.
 * @example
 * arcTangent2(-1, -4.440892294363961e-16); // -1.570796326794897
 */
export function arcTangent2(y: number, x: number): number {
  return cached(arcTangentCache, `${y} ${x}`, () => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x === 0 || y === 0) {
      // Exact cases (zeros, infinities, NaN): the IEEE values, which V8 gives too.
      return Math.atan2(y, x);
    }
    const absoluteX = Math.abs(x);
    const absoluteY = Math.abs(y);
    if (x > 0 && absoluteY / absoluteX < 2 ** -150) {
      // atan(t) = t − t³/3…: the correctly rounded quotient is the correctly rounded angle.
      return y / x;
    }
    let angle =
      absoluteY <= absoluteX
        ? arcTangent(divide(absoluteY, absoluteX))
        : HALF_PI - arcTangent(divide(absoluteX, absoluteY));
    if (x < 0) {
      angle = PI - angle;
    }
    return toNumber(y < 0 ? -angle : angle);
  });
}

/** A cached result, computed when missing. */
function cached<Key>(cache: Map<Key, number>, key: Key, compute: () => number): number {
  const known = cache.get(key);
  if (known !== undefined) {
    return known;
  }
  if (cache.size >= CACHE_LIMIT) {
    cache.clear();
  }
  const value = compute();
  cache.set(key, value);
  return value;
}

/** A sine, cosine or tangent: the angle reduced to ±π/4 around a multiple of π/2, then Taylor series. */
function trigonometric(angle: number, kind: "sine" | "cosine" | "tangent"): number {
  if (!Number.isFinite(angle)) {
    return NaN;
  }
  if (Math.abs(angle) < 2 ** -200) {
    // sin x = x, tan x = x and cos x = 1 to far below the last bit (and the sign of zero is kept).
    return kind === "cosine" ? 1 : angle;
  }
  const fixed = toFixed(angle);
  // The nearest multiple of π/2, and what is left: |rest| ≤ π/4.
  const shifted = fixed + HALF_PI / 2n;
  const quarter = shifted / HALF_PI - (shifted < 0n && shifted % HALF_PI !== 0n ? 1n : 0n);
  const rest = fixed - quarter * HALF_PI;
  const [sineOfRest, cosineOfRest] = sineAndCosine(rest);
  const turn = Number(((quarter % 4n) + 4n) % 4n);
  const sineValue = [sineOfRest, cosineOfRest, -sineOfRest, -cosineOfRest][turn]!;
  const cosineValue = [cosineOfRest, -sineOfRest, -cosineOfRest, sineOfRest][turn]!;
  if (kind === "sine") {
    return toNumber(sineValue);
  }
  if (kind === "cosine") {
    return toNumber(cosineValue);
  }
  return toNumber((sineValue << SCALE) / cosineValue);
}

/** The sine and cosine of a fixed point angle with |angle| ≤ π/4 (Taylor series). */
function sineAndCosine(angle: bigint): [bigint, bigint] {
  const square = (angle * angle) >> SCALE;
  let sineSum = 0n;
  let cosineSum = 0n;
  let sineTerm = angle;
  let cosineTerm = ONE;
  for (let index = 1n; sineTerm !== 0n || cosineTerm !== 0n; index += 2n) {
    sineSum += sineTerm;
    cosineSum += cosineTerm;
    sineTerm = -((sineTerm * square) >> SCALE) / ((index + 1n) * (index + 2n));
    cosineTerm = -((cosineTerm * square) >> SCALE) / (index * (index + 1n));
  }
  return [sineSum, cosineSum];
}

/** The arc tangent of a fixed point value from 0 to 1: three halvings of the angle, then the Taylor series. */
function arcTangent(value: bigint): bigint {
  let reduced = value;
  for (let halving = 0; halving < 3; halving += 1) {
    reduced = (reduced << SCALE) / (ONE + squareRoot(ONE + ((reduced * reduced) >> SCALE)));
  }
  const square = (reduced * reduced) >> SCALE;
  let sum = 0n;
  let power = reduced;
  for (let index = 1n; power !== 0n; index += 2n) {
    sum += (index % 4n === 1n ? power : -power) / index;
    power = (power * square) >> SCALE;
  }
  return sum << 3n;
}

/** The arc tangent of 1/n in fixed point (its alternating series), for Machin's formula. */
function arcTangentOfInverse(inverse: bigint): bigint {
  const square = inverse * inverse;
  let sum = 0n;
  let power = ONE / inverse;
  for (let index = 1n; power !== 0n; index += 2n) {
    sum += (index % 4n === 1n ? power : -power) / index;
    power /= square;
  }
  return sum;
}

/** The square root of a fixed point value (Newton's method on integers). */
function squareRoot(value: bigint): bigint {
  const target = value << SCALE;
  let root = ONE << 1n;
  for (;;) {
    const next = (root + target / root) >> 1n;
    if (next >= root) {
      return root;
    }
    root = next;
  }
}

/** A finite double's exact significand and power of two: `value = significand × 2^exponent`. */
function decompose(value: number): { significand: bigint; exponent: number } {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, Math.abs(value));
  const biased = view.getUint16(0) >>> 4;
  const high = view.getUint32(0) & 0xfffff;
  const low = view.getUint32(4);
  const fraction = (BigInt(high) << 32n) | BigInt(low);
  return biased === 0
    ? { significand: fraction, exponent: -1074 }
    : { significand: fraction | (1n << 52n), exponent: biased - 1075 };
}

/** A double of at least 2^-200 in magnitude in fixed point, exactly. */
function toFixed(value: number): bigint {
  const { significand, exponent } = decompose(value);
  const magnitude = significand << (BigInt(exponent) + SCALE);
  return value < 0 ? -magnitude : magnitude;
}

/** The quotient of two positive doubles, in fixed point. */
function divide(numerator: number, denominator: number): bigint {
  const top = decompose(numerator);
  const bottom = decompose(denominator);
  const shift = BigInt(top.exponent - bottom.exponent) + SCALE;
  return shift >= 0n
    ? (top.significand << shift) / bottom.significand
    : top.significand / (bottom.significand << -shift);
}

/**
 * A fixed point value rounded to the nearest double. The values here are never exactly halfway between two doubles
 * (sines, cosines, tangents and arc tangents of non-zero doubles are irrational), so the half rounds up.
 */
function toNumber(value: bigint): number {
  const magnitude = value < 0n ? -value : value;
  // Keep 53 significant bits: every result here is far above 2^53 in fixed point (at least 2^-200).
  const exponent = magnitude.toString(2).length - 53;
  const shift = BigInt(exponent);
  let significand = magnitude >> shift;
  const remainder = magnitude - (significand << shift);
  const half = 1n << (shift - 1n);
  if (remainder >= half) {
    significand += 1n;
  }
  const result = Number(significand) * 2 ** (exponent - Number(SCALE));
  return value < 0n ? -result : result;
}
