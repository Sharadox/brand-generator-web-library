import type { Layout } from "@sharadox/brand-generator-web-library/text-font/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

/** A phrase drawn at one text direction, font and casing, to be labeled. */
export interface LabeledPhrase {
  /** `<phrase>/[<item data>/]`. */
  item: string[];
  direction: string;
  /** `<typeface>/<weight>/<casing>`. */
  fonts: [string, string, string];
  label: string;
  text: string;
  layout: Layout;
  index: XmlNode[];
  palettes: string[];
}
