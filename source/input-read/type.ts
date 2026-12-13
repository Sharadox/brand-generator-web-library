import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

/** A hand-drawn input: its size, editor settings, `index` layer style and artwork, and `template` guides. */
export interface Input {
  width: number;
  height: number;
  /** The editor settings, with the page and desk colors as the page palette token and the grid's as the grid's. */
  namedView: XmlNode;
  /** The `index` layer style without `display`, its colors turned into palette tokens. */
  indexStyle: [string, string][];
  index: XmlNode[];
  template: XmlNode[];
}
