/**
 * Joins style properties in the given order.
 *
 * @example
 * writeStyle([["fill", "none"], ["stroke", "#00ffff"]]); // "fill: none; stroke: #00ffff"
 */
export function writeStyle(properties: readonly (readonly [string, string])[]): string {
  return properties.map(([key, value]) => `${key}: ${value}`).join("; ");
}

/**
 * Splits a style attribute back into its properties (trimmed; parts without a colon are skipped).
 *
 * @example
 * parseStyle("fill: none; stroke-width: 0"); // [["fill", "none"], ["stroke-width", "0"]]
 */
export function parseStyle(value: string): [string, string][] {
  const result: [string, string][] = [];
  for (const property of value.split(";")) {
    const colon = property.indexOf(":");
    if (colon < 0) continue;
    result.push([property.slice(0, colon).trim(), property.slice(colon + 1).trim()]);
  }
  return result;
}
