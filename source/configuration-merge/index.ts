type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const isObject = (value: unknown): value is Record<string, Json> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Merges a JSON Merge Patch (RFC 7386) over a value: objects merge key by key, `null` removes a key, anything else
 * (lists, numbers, text) replaces. A brand configuration can so be written as another one plus what differs.
 *
 * @example
 * mergeConfiguration({ gap: 8, add: ["description"] }, { add: [] }); // { gap: 8, add: [] }
 */
export function mergeConfiguration(base: unknown, patch: unknown): unknown {
  if (!isObject(base) || !isObject(patch)) return patch;
  const result: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete result[key];
    else result[key] = key in result ? mergeConfiguration(result[key], value) : value;
  }
  return result;
}
