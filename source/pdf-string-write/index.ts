/** The escapes of control characters with a name. */
const NAMED_ESCAPES: Record<number, string> = { 0x0a: "\\n", 0x0d: "\\r", 0x09: "\\t", 0x08: "\\b", 0x0c: "\\f" };

/**
 * Writes a byte string the way pdf-writer 0.15 writes a `Str`: a literal string when every byte is ASCII
 * (parentheses escaped unless they are balanced, backslashes and control characters escaped), otherwise in
 * hexadecimal.
 *
 * @param bytes - The bytes, from 0 to 255.
 * @returns The PDF string.
 * @example
 * writePdfString([0x41, 0x28, 0x29]); // "(A())"
 * writePdfString([0xc5, 0x01]); // "<C501>"
 */
export function writePdfString(bytes: readonly number[]): string {
  if (!bytes.every((byte) => byte < 0x80)) {
    return `<${bytes.map((byte) => byte.toString(16).toUpperCase().padStart(2, "0")).join("")}>`;
  }
  let balanced: boolean | undefined;
  let text = "(";
  for (const byte of bytes) {
    const character = String.fromCharCode(byte);
    if (character === "(" || character === ")") {
      // Decided at the first parenthesis: a closing one first means unbalanced.
      balanced ??= character === "(" && isBalanced(bytes);
      text += balanced ? character : `\\${character}`;
    } else if (character === "\\") {
      text += "\\\\";
    } else if (byte >= 0x20 && byte <= 0x7e) {
      text += character;
    } else {
      text += NAMED_ESCAPES[byte] ?? `\\${byte.toString(8).padStart(3, "0")}`;
    }
  }
  return `${text})`;
}

/**
 * Writes a text string the way pdf-writer 0.15 writes a `TextStr`: a literal string when it is printable ASCII,
 * otherwise UTF-16BE with a byte order mark, in hexadecimal.
 *
 * @param text - The text.
 * @returns The PDF string.
 * @example
 * writePdfTextString("business-card"); // "(business-card)"
 * writePdfTextString("cartão"); // "<FEFF006300610072007400E3006F>"
 */
export function writePdfTextString(text: string): string {
  if (/^[\x20-\x7e]*$/.test(text)) {
    return writePdfString([...text].map((character) => character.charCodeAt(0)));
  }
  let hexadecimal = "<FEFF";
  for (let index = 0; index < text.length; index += 1) {
    hexadecimal += text.charCodeAt(index).toString(16).toUpperCase().padStart(4, "0");
  }
  return `${hexadecimal}>`;
}

/** Whether a byte string's parentheses are balanced. */
function isBalanced(bytes: readonly number[]): boolean {
  let depth = 0;
  for (const byte of bytes) {
    if (byte === 0x28) {
      depth += 1;
    } else if (byte === 0x29) {
      if (depth === 0) {
        return false;
      }
      depth -= 1;
    }
  }
  return depth === 0;
}
