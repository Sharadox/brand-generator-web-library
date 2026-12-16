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
  /** A background's photos as data URLs, by color style and canvas (`black 1x1`), read from its configured files. */
  photos?: Map<string, string>;
}
