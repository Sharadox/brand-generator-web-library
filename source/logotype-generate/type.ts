import type { PhraseSettings } from "@sharadox/brand-generator-web-library/configuration/type";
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
}
