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
  /** The icon with a phrase (or several: each its own folder); none: no logotype. */
  logotype?: LogotypeSettings | LogotypeSettings[];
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
  /** Two-sided print cards: one PDF of two pages, the front and the back (none: each side is its own PDF only). */
  cards?: CardSettings[];
}

/** A two-sided print card: `<folder>/index.pdf`, page 1 the front, page 2 the back. */
export interface CardSettings {
  /** Where the card's PDF goes, under `source/` (kebab-case folders: `business-card/square/black`). */
  folder: string;
  /** The front: a generated folder of an asset on a print canvas (`…/add/background/business-card/…`). */
  front: string;
  /** The back: another one, on the same print canvas and in the same color style. */
  back: string;
}

/** A color style: its own colors (and print CMYK percentages), or a light/dark pair of other color styles. */
export interface ColorStyleSettings {
  name: string;
  colors?: Record<string, string>;
  cmyk?: Record<string, [number, number, number, number]>;
  /**
   * Palettes painted with a gradient in this color style (their `colors` value stays the flat color: the input's
   * color and the fallback); a light/dark pair's two styles must have the same gradient shape.
   */
  gradients?: Record<string, GradientSettings>;
  light?: string;
  dark?: string;
}

/**
 * A linear gradient: across the painted shape's box, by its CSS `angle` (degrees; only where the box is known: text
 * lines and overlays) or by the line from (`x1`, `y1`) to (`x2`, `y2`) in the box's fractions.
 */
export interface GradientSettings {
  angle?: number;
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  /** At least two, their offsets from 0 to 1 in order. */
  stops: GradientStop[];
}

export interface GradientStop {
  offset: number;
  color: string;
  /** From 0 to 1 (default 1; print needs 1). */
  opacity?: number;
  /** The stop's print color, in percentages (needed on print canvases). */
  cmyk?: [number, number, number, number];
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
  /** The CSS font style (`italic`; default none: normal). */
  style?: string;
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
  /** The canvas's corner radius: transparent beyond it (default none: square). */
  radius?: number;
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
  /** The palette the input is drawn in, and the icon's folder. */
  palette: string;
  /** Every palette the icon is drawn in (default: `palette` only). */
  palettes?: string[];
  /**
   * More icons drawn with these same settings (default none): each its own input,
   * `<folder>/<sharp corner style>/<color style>/<palette>/add/template/inkscape.svg`, written to
   * `<folder>/<corner style>/<color style>/<palette>/…`; kebab-case folders separated by `/` (`calendar/icon`: a
   * product's icon).
   */
  folders?: string[];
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
  /** Photos instead of the flat background, per color style and canvas, with overlays (default none). */
  photos?: PhotoSettings[];
}

/** A photo filling a canvas (cover) in one color style, over the background's flat color, under its overlays. */
export interface PhotoSettings {
  colorStyle: string;
  canvas: string;
  /** The photo (a JPEG), from `source/generator/input/`. */
  file: string;
  /** A print canvas's photo as printed: a CMYK JPEG of the same picture (overlays already in it). */
  print?: string;
  overlays?: OverlaySettings[];
}

/** A rectangle painted over the photo (default: the whole canvas), in a palette, with an opacity (default 1). */
export interface OverlaySettings {
  palette: string;
  opacity?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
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
  /** Space between letters, in em (default 0). */
  letterSpacing?: number;
  /**
   * Several lines, each with its own style: the input's lines (one per line of `index.txt`) and other phrases'
   * (none: one line). Left to right only.
   */
  lines?: PhraseLine[];
  /** The height a line takes at size 1 (default 32, the text box; 22, the font size, is CSS's `line-height: 1`). */
  lineHeight?: number;
  /** How the lines line up: `start` (default), `center` or `end`. */
  align?: string;
}

/**
 * One line of a multi-line phrase: the input's next line, or another phrase's text (`phrase`: all its lines, their own
 * styles over this one's), in the phrase's variant unless it sets its own typeface, weight, casing or palette.
 */
export interface PhraseLine {
  phrase?: string;
  typeface?: string;
  weight?: string;
  casing?: string;
  palette?: string;
  /** The line's scale (default 1). */
  size?: number;
  letterSpacing?: number;
  lineHeight?: number;
  /** Space above the line, at size 1 (default 0). */
  gap?: number;
}

/** The icon with a phrase, in every font and casing of that phrase. */
export interface LogotypeSettings {
  /** The folder it is written to (default `logotype`). */
  folder?: string;
  phrase: string;
  palette: string;
  /** The palette of the phrase (default `palette`). */
  phrasePalette?: string;
  /** The phrase's scale beside the icon (default 1). */
  phraseScale?: number;
  /**
   * How it goes on canvases: `canvas` (default: as large as possible within half the canvas) or `icon` (its icon at
   * the icon's own size there, the whole centered).
   */
  placement?: string;
  /** The space between the icon and the phrase. */
  gap: number;
  /**
   * Also write each logotype's two parts (default off), so a site can make each its own link: `part/icon` and
   * `part/phrase` in the logotype's folder, cut from the logotype's own drawing at the icon's edge
   * (the icon's part is exactly its square, so at a whole-pixel height the phrase's part starts on a pixel). Put side by
   * side (one above the other for `top-to-bottom` and `bottom-to-top`) at the same height (width), they draw exactly
   * the logotype. No images, no backgrounds, no added phrases: the SVGs and their components only.
   */
  parts?: boolean;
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
