/** An SVG element: its name, its unprefixed attributes, its child elements, and its parent element. */
export interface SvgElement {
  /** The tag name, with its prefix when it has one (`rect`, `svg:rect`). */
  name: string;
  /** The unprefixed attributes, by name, values decoded. */
  attributes: Map<string, string>;
  /** The child elements, in order. */
  children: SvgElement[];
  /** The parent element; none for the root. */
  parent?: SvgElement;
}
