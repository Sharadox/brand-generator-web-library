import type {
  CanvasSettings,
  Configuration,
  ColorStyleSettings,
} from "@sharadox/brand-generator-web-library/configuration/type";
import type { Placement } from "@sharadox/brand-generator-web-library/brand-design/type";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import { valuesMap } from "@sharadox/brand-generator-web-library/xml-node";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

/** The guides are drawn for a 32-unit base: on a ratio canvas their stroke is scaled by its shorter side / 32. */
const GUIDE_BASE = 32;

/**
 * A brand's design, as its configuration defines it: the lookups every generator step needs (color styles and their
 * colors, palette tokens, corner radii, canvases and the placement math).
 *
 * @example
 * const design = new BrandDesign(readConfiguration(json));
 * design.hex("black", "brand"); // "#ffffff"
 */
export class BrandDesign {
  readonly configuration: Configuration;

  constructor(configuration: Configuration) {
    this.configuration = configuration;
  }

  /** A color style's settings. */
  colorStyle(name: string): ColorStyleSettings {
    const style = this.configuration.colorStyles.find((settings) => settings.name === name);
    if (!style) throw new Error(`unknown color style \`${name}\``);
    return style;
  }

  /** Whether a color style is a light/dark pair (`inherit`): no colors of its own, so no `inkscape.svg` or PNGs. */
  followsSystem(name: string): boolean {
    return this.colorStyle(name).light !== undefined;
  }

  /** The color style shown in light mode, or itself. */
  light(name: string): string {
    return this.colorStyle(name).light ?? name;
  }

  /** The color style shown in dark mode, or itself. */
  dark(name: string): string {
    return this.colorStyle(name).dark ?? name;
  }

  /** The color styles with colors of their own: the ones an input can be drawn in. */
  drawableStyles(): string[] {
    return this.configuration.colorStyles.filter((style) => style.light === undefined).map(({ name }) => name);
  }

  /** The hex value of a palette in a color style (a light/dark style gives its dark style's). */
  hex(style: string, palette: string): string {
    const settings = this.colorStyle(this.dark(style));
    const value = settings.colors?.[palette];
    if (value === undefined) throw new Error(`the color style \`${settings.name}\` has no \`${palette}\``);
    return value;
  }

  /** The palette token used inside trees, `{palette}`. */
  token(palette: string): string {
    if (!this.configuration.palettes.includes(palette)) throw new Error(`unknown palette \`${palette}\``);
    return `{${palette}}`;
  }

  /** The palette a token names, if it is one. */
  paletteOfToken(value: string): string | undefined {
    return this.configuration.palettes.find((palette) => `{${palette}}` === value);
  }

  /** A copy of a tree with every palette token replaced by a color style's hex value. */
  resolve(tree: XmlNode, style: string): XmlNode {
    return valuesMap(tree, (value) => {
      let result = value;
      for (const palette of this.configuration.palettes)
        result = result.replaceAll(`{${palette}}`, this.hex(style, palette));
      return result;
    });
  }

  /** A corner style's radius. */
  radius(corner: string): number {
    const settings = this.configuration.cornerStyles.find(({ name }) => name === corner);
    if (!settings) throw new Error(`unknown corner style \`${corner}\``);
    return settings.radius;
  }

  /** The sharp corner style (radius 0): inputs are drawn in it. */
  sharpCorner(): string {
    return this.configuration.cornerStyles.find(({ radius }) => radius === 0)!.name;
  }

  /** `padded`, then every configured canvas, in order. */
  canvases(): string[] {
    return ["padded", ...this.configuration.canvases.map(({ name }) => name)];
  }

  /** A configured canvas's settings (none: the padded canvas). */
  canvas(name: string): CanvasSettings | undefined {
    if (name === "padded") return undefined;
    const settings = this.configuration.canvases.find((canvas) => canvas.name === name);
    if (!settings) throw new Error(`unknown canvas \`${name}\``);
    return settings;
  }

  /** The canvas's folder (none for the padded canvas). */
  canvasFolder(name: string): string[] {
    return name === "padded" ? [] : [name];
  }

  /** The canvas size for an asset of the given size. */
  canvasSize(name: string, width: number, height: number): [number, number] {
    const settings = this.canvas(name);
    if (!settings) {
      const { padding } = this.configuration;
      return [width + 2 * padding, height + 2 * padding];
    }
    return [settings.width, settings.height];
  }

  /**
   * Where an asset goes on a canvas: padded, moved by the padding; otherwise as large as possible within half the
   * canvas (or at the canvas's asset width), centered.
   */
  canvasPlacement(name: string, width: number, height: number): Placement {
    const settings = this.canvas(name);
    if (!settings) {
      const { padding } = this.configuration;
      return { x: padding, y: padding, scale: 1 };
    }
    const [canvasWidth, canvasHeight] = [settings.width, settings.height];
    const scale =
      settings.assetWidth !== undefined
        ? settings.assetWidth / width
        : Math.min(canvasWidth / 2 / width, canvasHeight / 2 / height);
    return { x: (canvasWidth - width * scale) / 2, y: (canvasHeight - height * scale) / 2, scale };
  }

  /** The stroke width of the template guides drawn on a canvas. */
  guideStrokeWidth(name: string): string {
    const settings = this.canvas(name);
    if (!settings) return "0.05";
    return `calc(0.05 * ${writeNumber(Math.min(settings.width, settings.height) / GUIDE_BASE)})`;
  }
}

/**
 * A placement as an SVG transform: `translate(x y)`, then ` scale(s)` when scaled.
 *
 * @example
 * writeTransform({ x: 690, y: 270, scale: 16.875 }); // "translate(690 270) scale(16.875)"
 */
export function writeTransform({ x, y, scale }: Placement): string {
  const translate = `translate(${writeNumber(x)} ${writeNumber(y)})`;
  return scale !== 1 ? `${translate} scale(${writeNumber(scale)})` : translate;
}
