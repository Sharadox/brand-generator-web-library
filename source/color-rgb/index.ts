/**
 * A `#rrggbb` color as CSS Color 4 `rgb(r g b)`, or nothing when it is not one.
 *
 * @example
 * writeRgb("#a1a1a1"); // "rgb(161 161 161)"
 */
export function writeRgb(hex: string): string | undefined {
  const match = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex);
  if (!match) return undefined;
  return `rgb(${[match[1], match[2], match[3]].map((channel) => Number.parseInt(channel!, 16)).join(" ")})`;
}
