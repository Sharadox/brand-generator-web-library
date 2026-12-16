/** Where each glyph of a layout goes in a text direction (its ink's left edge, its line's top) and the canvas. */
export interface TextPlacement {
  at: [number, number][];
  width: number;
  height: number;
  stacked: boolean;
}
