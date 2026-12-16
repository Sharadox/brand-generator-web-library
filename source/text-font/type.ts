/** One glyph of a laid-out text. */
export interface Glyph {
  character: string;
  /** The outline as an SVG path, moved so its ink starts at x = 0, with the baseline at y = 24. */
  path: string;
  /** The left side bearing: how far the ink starts after the pen position. */
  bearing: number;
  inkWidth: number;
  /** Where the ink starts, from the ink start of the whole text. */
  position: number;
}

/** A shaped text: its glyphs with ink (spaces have none) and the width from the first ink to the last. */
export interface Layout {
  glyphs: Glyph[];
  width: number;
}
