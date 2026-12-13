/**
 * A brand's configuration: everything that is a brand choice (colors, color styles, corner styles, typefaces,
 * weights, canvases, which variants each asset gets and what it exports). Every name used must be defined.
 */
export interface Configuration {
  /** The folder of the font files (the `FONTS` environment variable overrides it). */
  fonts: string;
  /** Every palette (color role); an input color shared by several becomes the input's own palette, else the first. */
  palettes: string[];
  /** The color of every template guide. */
  guide: string;
  /** Which palettes the Inkscape page (`page`) and grid (`grid`) take. */
  editor: { page: string; grid: string };
  colorStyles: ColorStyleSettings[];
  cornerStyles: CornerStyleSettings[];
  typefaces: TypefaceSettings[];
  weights: WeightSettings[];
  /** The padding of the `padded` canvas, around the asset. */
  padding: number;
  /** The ratio and print canvases (the `padded` canvas always exists). */
  canvases: CanvasSettings[];
  /** `longestSide` of `index.png`, unless the canvas is already bigger. */
  png: { longestSide: number };
  /** The text separator when the brand has no `text/separator/index/index.txt` input. */
  separator: string;
  icon: IconSettings;
  background: BackgroundSettings;
  phrases: PhraseSettings[];
  /** The icon with a phrase; none: no logotype. */
  logotype?: LogotypeSettings;
  characters: CharacterSettings;
  /** The print standard of the print canvases' PDFs. */
  print?: PrintSettings;
}

/** The output intent of every print PDF (PDF/X-1a:2001): a registered characterization, named, not embedded. */
export interface PrintSettings {
  outputConditionIdentifier: string;
  outputCondition: string;
  registryName: string;
  /** The creation date written in every PDF, so runs give the same files. */
  date: [number, number, number];
  /** The PDF's Producer (default `sharadox-brand-generator`). */
  producer?: string;
}

/** A color style: its own colors (and print CMYK percentages), or a light/dark pair of other color styles. */
export interface ColorStyleSettings {
  name: string;
  colors?: Record<string, string>;
  cmyk?: Record<string, [number, number, number, number]>;
  light?: string;
  dark?: string;
}

export interface CornerStyleSettings {
  name: string;
  /** The corner radius at the input's size (0 = sharp). */
  radius: number;
}

export interface TypefaceSettings {
  name: string;
  /** The CSS font family. */
  family: string;
  /** The font file name; `{weight}` becomes the weight's `file`. */
  file: string;
}

export interface WeightSettings {
  name: string;
  /** The CSS font weight. */
  value: number;
  /** The font file's weight part (`Regular`, `SemiBold`…). */
  file: string;
}

export interface CanvasSettings {
  name: string;
  /** The size (a print canvas: in millimeters, bleed included). */
  width: number;
  height: number;
  /** The width of every asset on it (none: as large as possible within half the canvas), centered. */
  assetWidth?: number;
  /** A print canvas: it also gets a PDF. */
  print?: PrintCanvas;
}

/** A print canvas's bleed, safe margin, and the palette that replaces translucent colors. */
export interface PrintCanvas {
  bleed: number;
  safe: number;
  translucent: string;
}

/** What an asset exports besides `inkscape.svg` and `index.svg`. */
export interface Exports {
  /** `index.png` (color styles with colors of their own only). */
  png: boolean;
  /** Extra square PNGs, square canvases only. */
  sizes?: number[];
  /** The sizes packed into `favicon.ico`, square canvases only. */
  favicon?: number[];
}

/** The backgrounds an asset is added to (`add/background/…`). */
export interface Backgrounds {
  /** A list, or (assets with corner styles) a list per asset corner style. */
  cornerStyles: string[] | Record<string, string[]>;
  /** Each canvas, with the color styles made on it (or those and the logotype directions). */
  canvases: Record<string, string[] | { colorStyles: string[]; directions?: string[] }>;
  /** Only these logotype directions. */
  directions?: string[];
}

export interface IconSettings {
  palette: string;
  cornerStyles: string[];
  colorStyles: string[];
  exports: Exports;
  backgrounds?: Backgrounds;
}

export interface BackgroundSettings {
  palette: string;
  cornerStyles: string[];
  colorStyles: string[];
  canvases: string[];
  exports: Exports;
}

/** A text asset written from `input/<name>/index.txt`, or one per item data folder (language). */
export interface PhraseSettings {
  name: string;
  /** `left-to-right`, `right-to-left`, `top-to-bottom`, `bottom-to-top`. */
  directions: string[];
  /** Right-to-left and bottom-to-top follow their direction. */
  reversed?: boolean;
  typefaces: string[];
  weights: string[];
  casings: string[];
  colorStyles: string[];
  palettes: string[];
  exports: Exports;
  backgrounds?: Backgrounds;
  labeled?: LabeledSettings;
}

/** The icon with a phrase, in every font and casing of that phrase. */
export interface LogotypeSettings {
  phrase: string;
  palette: string;
  /** The space between the icon and the phrase. */
  gap: number;
  /** The space between the logotype and an added phrase. */
  addGap: number;
  add?: AddedPhrase[];
  directions: string[];
  cornerStyles: string[];
  colorStyles: string[];
  exports: Exports;
  backgrounds?: Backgrounds;
}

/** A phrase added to the logotype: its name, or a selection of its variants. */
export type AddedPhrase = string | PhraseSelection;

export interface PhraseSelection {
  phrase: string;
  typefaces?: string[];
  weights?: string[];
  casings?: string[];
  palettes?: string[];
  /** More backgrounds for the logotype with this phrase. */
  backgrounds?: Backgrounds;
}

/** A phrase drawn with labels marking extents of it. */
export interface LabeledSettings {
  folder: string;
  labels: LabelSettings[];
  typeface: string;
  weight: string;
  palette: string;
  fillOpacity?: number;
  borderOpacity: number;
  borderWidth: number;
  gap: number;
  padding: number;
  scale: number;
  line: LineSettings;
  qr?: QrSettings;
  radii: Record<string, number>;
  colorStyles: string[];
  exports: Exports;
  backgrounds?: Backgrounds;
}

export interface LabelSettings {
  text: string;
  /** `whole`, or `domain` (after the last `@`). */
  extent: string;
  /** `top` or `bottom`. */
  side: string;
  /** A QR code of this text (`{whole}`, `{domain}`). */
  qr?: string;
}

export interface QrSettings {
  palette: string;
  /** The side the code is drawn at. */
  code: number;
  /** The side the code is shown at in labeled layouts. */
  display: number;
  /** The space between the code and its box. */
  padding: number;
  errorCorrection: string;
  boxRadii: Record<string, number>;
  moduleRadii: Record<string, number>;
  assets?: QrAssets;
}

export interface QrAssets {
  folder: string;
  kinds: string[];
  colorStyles: string[];
  exports: Exports;
  backgrounds?: Backgrounds;
}

export interface LineSettings {
  palette: string;
  opacity?: number;
  width: number;
  dash: number;
  gap: number;
}

export interface CharacterSettings {
  exports: Exports;
  backgrounds?: Backgrounds;
}
