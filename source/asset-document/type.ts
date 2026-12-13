import type { Exports } from "@sharadox/brand-generator-web-library/configuration/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

/** Everything that differs between assets: what goes into the `inkscape.svg` skeleton. */
export interface Layers {
  /** The editor settings (`sodipodi:namedview`), read from the input. */
  namedView: XmlNode;
  width: number;
  height: number;
  /** The empty part at the top and the bottom that vertical spacing skips (a text line's outer parts). */
  inset: [number, number];
  /** The `index` layer style, without `display`. */
  indexStyle: [string, string][];
  index: XmlNode[];
  /** The `template` group's stroke width (`0.05` or `calc(0.05 * 33.75)`). */
  guideStrokeWidth: string;
  template: XmlNode[];
  /** Placed on canvases as an asset of this size would be (its scale), then centered (default: its own size). */
  fit?: [number, number];
}

/** One file set to write: its folder (under `source/`), color style, tree with palette tokens, size and exports. */
export interface AssetDocument {
  folder: string[];
  style: string;
  tree: XmlNode;
  width: number;
  height: number;
  exports: Exports;
}
