import type { PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { DrawnLines } from "@sharadox/brand-generator-web-library/line-write/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

/** A phrase drawn at one text direction, font and casing, for the logotype (its phrase or one added to it). */
export interface DrawnPhrase {
  settings: PhraseSettings;
  /** The item data folders (`english`), if any. */
  item: string[];
  /** The text direction. */
  direction: string;
  /** `<typeface>/<weight>/<casing>`. */
  fonts: [string, string, string];
  width: number;
  height: number;
  template: XmlNode[];
  index: XmlNode[];
  /** The empty outer parts at the top and bottom (default: a text line's, a quarter of 32 each). */
  inset?: [number, number];
  /** A multi-line phrase's lines drawn again, lined up and in a palette (the logotype lines them up toward the icon). */
  lines?: (align: string, palette: string) => DrawnLines;
}
