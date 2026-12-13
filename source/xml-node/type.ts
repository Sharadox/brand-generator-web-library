/** One XML element: its name (with an `inkscape:` or `sodipodi:` prefix when it has one), its attributes in order, its children, and the text of a leaf element. */
export interface XmlNode {
  name: string;
  attributes: [string, string][];
  children: XmlNode[];
  text?: string;
}
