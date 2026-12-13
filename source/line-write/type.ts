import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";

/** The variant of a multi-line phrase: what its lines take unless they set their own. */
export interface LineVariant {
  typeface: string;
  weight: string;
  casing: string;
  palette: string;
}

/** One line, resolved: its text in its casing and everything it is drawn with. */
export interface LineSpecification {
  text: string;
  typeface: string;
  weight: string;
  palette: string;
  size: number;
  letterSpacing: number;
  lineHeight: number;
  gap: number;
}

/** A multi-line phrase drawn: its artwork and guides, its size and its empty outer parts. */
export interface DrawnLines {
  index: XmlNode[];
  template: XmlNode[];
  width: number;
  height: number;
  /** The outer parts of the first and last lines' text boxes (a quarter of each, scaled). */
  inset: [number, number];
}
