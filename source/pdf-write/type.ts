/** The print canvas a PDF is drawn on. */
export interface PdfCanvas {
  /** The canvas's name, the PDF's title (`business-card`). */
  name: string;
  /** The width in millimeters, bleed included. */
  width: number;
  /** The height in millimeters, bleed included. */
  height: number;
  /** The bleed on every side, in millimeters (inside the size). */
  bleed: number;
}

/** A palette's screen color and its print color. */
export interface PdfColor {
  /** The red, green and blue channels, from 0 to 255. */
  rgb: readonly [number, number, number];
  /** The cyan, magenta, yellow and black inks, in percentages (0 to 100). */
  cmyk: readonly [number, number, number, number];
}

/** The PDF/X output intent and the fixed date of every PDF. */
export interface PdfPrintSettings {
  /** The registered characterization (`FOGRA39`). */
  outputConditionIdentifier: string;
  /** Its description (`Coated FOGRA39 (ISO 12647-2:2004)`). */
  outputCondition: string;
  /** The registry it is in (`http://www.color.org`). */
  registryName: string;
  /** The creation and modification date: year, month, day (midnight UTC). */
  date: readonly [number, number, number];
}

/** What a print PDF is written with. */
export interface PdfWriteOptions {
  canvas: PdfCanvas;
  /**
   * The color style's colors, one per palette in palette order (background, foreground, brand, middleground), then
   * its gradients' stop colors: every SVG color must be one of them, and colors with the same RGB color must have the
   * same CMYK color.
   */
  colors: readonly PdfColor[];
  print: PdfPrintSettings;
  /** The PDF's `Producer` (`sharadox-brand-generator`). */
  producer: string;
  /** Each image's print version (a CMYK JPEG), by the address the SVG gives it (its screen version's data URL). */
  images?: Record<string, Uint8Array>;
}
