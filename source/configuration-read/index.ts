import type {
  Backgrounds,
  Configuration,
  GradientSettings,
  LogotypeSettings,
} from "@sharadox/brand-generator-web-library/configuration/type";

/** The shape a configuration value must have. */
type Shape =
  | "string"
  | "number"
  | "boolean"
  | { list: Shape; length?: number }
  | { record: Shape }
  | { object: Record<string, Shape> }
  | { either: Shape[] };

const STRINGS: Shape = { list: "string" };
const NUMBERS: Shape = { list: "number" };
const EXPORTS: Shape = { object: { png: "boolean", "sizes?": NUMBERS, "favicon?": NUMBERS } };
const BACKGROUNDS: Shape = {
  object: {
    cornerStyles: { either: [STRINGS, { record: STRINGS }] },
    canvases: { record: { either: [STRINGS, { object: { colorStyles: STRINGS, "directions?": STRINGS } }] } },
    "directions?": STRINGS,
  },
};
const PHRASE_SELECTION: Shape = {
  object: {
    phrase: "string",
    "typefaces?": STRINGS,
    "weights?": STRINGS,
    "casings?": STRINGS,
    "palettes?": STRINGS,
    "backgrounds?": BACKGROUNDS,
  },
};
const LABELED: Shape = {
  object: {
    folder: "string",
    labels: { list: { object: { text: "string", extent: "string", side: "string", "qr?": "string" } } },
    typeface: "string",
    weight: "string",
    palette: "string",
    "fillOpacity?": "number",
    borderOpacity: "number",
    borderWidth: "number",
    gap: "number",
    padding: "number",
    scale: "number",
    line: { object: { palette: "string", "opacity?": "number", width: "number", dash: "number", gap: "number" } },
    "qr?": {
      object: {
        palette: "string",
        code: "number",
        display: "number",
        padding: "number",
        errorCorrection: "string",
        boxRadii: { record: "number" },
        moduleRadii: { record: "number" },
        "assets?": {
          object: {
            folder: "string",
            kinds: STRINGS,
            colorStyles: STRINGS,
            exports: EXPORTS,
            "backgrounds?": BACKGROUNDS,
          },
        },
      },
    },
    radii: { record: "number" },
    colorStyles: STRINGS,
    exports: EXPORTS,
    "backgrounds?": BACKGROUNDS,
  },
};
const CMYK: Shape = { list: "number", length: 4 };
const GRADIENT: Shape = {
  object: {
    "angle?": "number",
    "x1?": "number",
    "y1?": "number",
    "x2?": "number",
    "y2?": "number",
    stops: { list: { object: { offset: "number", color: "string", "opacity?": "number", "cmyk?": CMYK } } },
  },
};
const PHRASE_LINE: Shape = {
  object: {
    "phrase?": "string",
    "typeface?": "string",
    "weight?": "string",
    "casing?": "string",
    "palette?": "string",
    "size?": "number",
    "letterSpacing?": "number",
    "lineHeight?": "number",
    "gap?": "number",
  },
};
const LOGOTYPE: Shape = {
  object: {
    "folder?": "string",
    phrase: "string",
    palette: "string",
    "phrasePalette?": "string",
    "phraseScale?": "number",
    "placement?": "string",
    "parts?": "boolean",
    gap: "number",
    addGap: "number",
    "add?": { list: { either: ["string", PHRASE_SELECTION] } },
    directions: STRINGS,
    cornerStyles: STRINGS,
    colorStyles: STRINGS,
    exports: EXPORTS,
    "backgrounds?": BACKGROUNDS,
  },
};
const CONFIGURATION: Shape = {
  object: {
    fonts: "string",
    palettes: STRINGS,
    guide: "string",
    editor: { object: { page: "string", grid: "string" } },
    colorStyles: {
      list: {
        object: {
          name: "string",
          "colors?": { record: "string" },
          "cmyk?": { record: CMYK },
          "gradients?": { record: GRADIENT },
          "light?": "string",
          "dark?": "string",
        },
      },
    },
    cornerStyles: { list: { object: { name: "string", radius: "number" } } },
    typefaces: { list: { object: { name: "string", family: "string", file: "string", "style?": "string" } } },
    weights: { list: { object: { name: "string", value: "number", file: "string" } } },
    padding: "number",
    canvases: {
      list: {
        object: {
          name: "string",
          width: "number",
          height: "number",
          "assetWidth?": "number",
          "print?": { object: { bleed: "number", safe: "number", translucent: "string" } },
          "radius?": "number",
        },
      },
    },
    png: { object: { longestSide: "number" } },
    separator: "string",
    icon: {
      object: {
        palette: "string",
        "palettes?": STRINGS,
        "folders?": STRINGS,
        cornerStyles: STRINGS,
        colorStyles: STRINGS,
        exports: EXPORTS,
        "backgrounds?": BACKGROUNDS,
      },
    },
    background: {
      object: {
        palette: "string",
        cornerStyles: STRINGS,
        colorStyles: STRINGS,
        canvases: STRINGS,
        exports: EXPORTS,
        "photos?": {
          list: {
            object: {
              colorStyle: "string",
              canvas: "string",
              file: "string",
              "print?": "string",
              "overlays?": {
                list: {
                  object: {
                    palette: "string",
                    "opacity?": "number",
                    "x?": "number",
                    "y?": "number",
                    "width?": "number",
                    "height?": "number",
                  },
                },
              },
            },
          },
        },
      },
    },
    phrases: {
      list: {
        object: {
          name: "string",
          directions: STRINGS,
          "reversed?": "boolean",
          typefaces: STRINGS,
          weights: STRINGS,
          casings: STRINGS,
          colorStyles: STRINGS,
          palettes: STRINGS,
          exports: EXPORTS,
          "backgrounds?": BACKGROUNDS,
          "labeled?": LABELED,
          "letterSpacing?": "number",
          "lines?": { list: PHRASE_LINE },
          "lineHeight?": "number",
          "align?": "string",
        },
      },
    },
    "logotype?": { either: [LOGOTYPE, { list: LOGOTYPE }] },
    characters: { object: { exports: EXPORTS, "backgrounds?": BACKGROUNDS } },
    "print?": {
      object: {
        outputConditionIdentifier: "string",
        outputCondition: "string",
        registryName: "string",
        date: { list: "number", length: 3 },
        "producer?": "string",
        "cards?": { list: { object: { folder: "string", front: "string", back: "string" } } },
      },
    },
  },
};

/** The first problem with a value's shape, or nothing. */
function problem(value: unknown, shape: Shape, path: string): string | undefined {
  if (typeof shape === "string") return typeof value === shape ? undefined : `${path} must be a ${shape}`;
  if ("either" in shape) {
    const problems = shape.either.map((option) => problem(value, option, path));
    return problems.includes(undefined) ? undefined : problems[0];
  }
  if ("list" in shape) {
    if (!Array.isArray(value)) return `${path} must be a list`;
    if (shape.length !== undefined && value.length !== shape.length) return `${path} must have ${shape.length} values`;
    for (const [index, item] of value.entries()) {
      const found = problem(item, shape.list, `${path}[${index}]`);
      if (found) return found;
    }
    return undefined;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return `${path} must be an object`;
  const entries = Object.entries(value);
  if ("record" in shape) {
    for (const [key, item] of entries) {
      const found = problem(item, shape.record, `${path}.${key}`);
      if (found) return found;
    }
    return undefined;
  }
  const keys = Object.keys(shape.object);
  for (const [key] of entries) {
    if (!keys.includes(key) && !keys.includes(`${key}?`)) return `${path}.${key} is not a configuration key`;
  }
  for (const [declared, inner] of Object.entries(shape.object)) {
    const optional = declared.endsWith("?");
    const key = optional ? declared.slice(0, -1) : declared;
    const item = (value as Record<string, unknown>)[key];
    if (item === undefined) {
      if (optional) continue;
      return `${path}.${key} is missing`;
    }
    const found = problem(item, inner, `${path}.${key}`);
    if (found) return found;
  }
  return undefined;
}

/** The text directions a phrase can be written in. */
export const TEXT_DIRECTIONS = ["left-to-right", "right-to-left", "top-to-bottom", "bottom-to-top"];
/** The directions a logotype can be laid out in. */
export const LOGOTYPE_DIRECTIONS = ["left-to-right", "right-to-left", "top-to-bottom", "bottom-to-top"];
const CASINGS = ["lowercase", "uppercase", "text", "emphasis"];
/** How a multi-line phrase's lines line up. */
export const ALIGNMENTS = ["start", "center", "end"];
const KEBAB_FOLDERS = /^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/;

/**
 * The configured logotypes, as a list (none, one or several).
 *
 * @example
 * logotypeList(configuration).map(({ phrase }) => phrase); // ["name"]
 */
export function logotypeList(configuration: Configuration): LogotypeSettings[] {
  const { logotype } = configuration;
  if (logotype === undefined) return [];
  return Array.isArray(logotype) ? logotype : [logotype];
}

/** A gradient's shape: its line and its stops' offsets and opacities (two gradients of one pair must share it). */
function gradientShape({ angle, x1, y1, x2, y2, stops }: GradientSettings): string {
  return JSON.stringify([angle, x1, y1, x2, y2, stops.map(({ offset, opacity }) => [offset, opacity ?? 1])]);
}

/**
 * Reads a brand configuration (parsed JSON): refuses unknown keys, missing keys, values of the wrong kind and every
 * name used but not defined (a color style, palette, corner style, typeface, weight, casing, canvas, direction…).
 *
 * @example
 * const configuration = readConfiguration(JSON.parse(readFileSync("source/generator/input/index.json", "utf8")));
 */
export function readConfiguration(value: unknown): Configuration {
  const found = problem(value, CONFIGURATION, "configuration");
  if (found) throw new Error(found);
  const configuration = value as Configuration;
  check(configuration);
  return configuration;
}

function check(configuration: Configuration): void {
  const known = (kind: string, names: string[], used: string[]) => {
    for (const name of used) {
      if (!names.includes(name)) throw new Error(`the configuration uses an unknown ${kind} \`${name}\``);
    }
  };
  const { palettes } = configuration;
  const styles = configuration.colorStyles.map(({ name }) => name);
  const corners = configuration.cornerStyles.map(({ name }) => name);
  const typefaces = configuration.typefaces.map(({ name }) => name);
  const weights = configuration.weights.map(({ name }) => name);
  const canvases = ["padded", ...configuration.canvases.map(({ name }) => name)];
  known("palette", palettes, [configuration.editor.page, configuration.editor.grid]);
  for (const style of configuration.colorStyles) {
    const colors = Object.keys(style.colors ?? {});
    if (style.light !== undefined && style.dark !== undefined) {
      if (colors.length) throw new Error(`the color style \`${style.name}\` has both colors and light/dark`);
      known("color style", styles, [style.light, style.dark]);
    } else if (style.light === undefined && style.dark === undefined) {
      for (const palette of palettes) {
        if (!colors.includes(palette)) throw new Error(`the color style \`${style.name}\` has no \`${palette}\` color`);
      }
    } else {
      throw new Error(`the color style \`${style.name}\` needs both light and dark`);
    }
    known("palette", palettes, Object.keys(style.cmyk ?? {}));
    for (const [palette, gradient] of Object.entries(style.gradients ?? {})) {
      known("palette", palettes, [palette]);
      const line = [gradient.x1, gradient.y1, gradient.x2, gradient.y2];
      const byLine = line.every((value) => value !== undefined);
      if ((gradient.angle === undefined) === !byLine || line.some((value) => value === undefined) === byLine) {
        throw new Error(`the gradient of \`${palette}\` in \`${style.name}\` needs an angle or x1, y1, x2 and y2`);
      }
      const offsets = gradient.stops.map(({ offset }) => offset);
      if (offsets.length < 2 || offsets.some((offset, index) => offset < (offsets[index - 1] ?? 0) || offset > 1)) {
        throw new Error(
          `the gradient of \`${palette}\` in \`${style.name}\` needs at least two stops in order, from 0 to 1`,
        );
      }
    }
  }
  for (const style of configuration.colorStyles) {
    if (style.light === undefined || style.dark === undefined) continue;
    const [light, dark] = [style.light, style.dark].map(
      (name) => configuration.colorStyles.find((other) => other.name === name)!.gradients ?? {},
    ) as [Record<string, GradientSettings>, Record<string, GradientSettings>];
    for (const palette of palettes) {
      const [a, b] = [light[palette], dark[palette]];
      if ((a && gradientShape(a)) !== (b && gradientShape(b))) {
        throw new Error(
          `the color styles \`${style.light}\` and \`${style.dark}\` of \`${style.name}\` paint \`${palette}\` differently`,
        );
      }
    }
  }
  for (const typeface of configuration.typefaces) {
    known("typeface style", ["normal", "italic"], typeface.style === undefined ? [] : [typeface.style]);
  }
  if (!configuration.cornerStyles.some(({ radius }) => radius === 0)) {
    throw new Error("a corner style with radius 0 is needed: inputs are drawn in it");
  }
  const backgrounds = (selection: Backgrounds | undefined) => {
    if (!selection) return;
    if (Array.isArray(selection.cornerStyles)) known("corner style", corners, selection.cornerStyles);
    else {
      for (const [corner, list] of Object.entries(selection.cornerStyles))
        known("corner style", corners, [corner, ...list]);
    }
    for (const [canvas, chosen] of Object.entries(selection.canvases)) {
      known("canvas", canvases, [canvas]);
      known("color style", styles, Array.isArray(chosen) ? chosen : chosen.colorStyles);
      if (!Array.isArray(chosen)) known("logotype direction", LOGOTYPE_DIRECTIONS, chosen.directions ?? []);
    }
    known("logotype direction", LOGOTYPE_DIRECTIONS, selection.directions ?? []);
  };
  for (const canvas of configuration.canvases) {
    if ((canvas.radius ?? 0) < 0) throw new Error(`the canvas \`${canvas.name}\` has a negative radius`);
    if (!canvas.print) continue;
    known("palette", palettes, [canvas.print.translucent]);
    if (!configuration.print) throw new Error(`the print canvas \`${canvas.name}\` needs \`print\``);
  }
  const { icon, background } = configuration;
  known("palette", palettes, [icon.palette, ...(icon.palettes ?? []), background.palette]);
  const photographed: string[] = [];
  for (const photo of background.photos ?? []) {
    known("color style", styles, [photo.colorStyle]);
    if (configuration.colorStyles.find(({ name }) => name === photo.colorStyle)!.light !== undefined) {
      throw new Error(`a photo needs a color style with colors of its own, not \`${photo.colorStyle}\``);
    }
    known("canvas", canvases, [photo.canvas]);
    const key = `${photo.colorStyle} ${photo.canvas}`;
    if (photographed.includes(key)) throw new Error(`two photos for \`${photo.canvas}\` in \`${photo.colorStyle}\``);
    photographed.push(key);
    const overlays = photo.overlays ?? [];
    known(
      "palette",
      palettes,
      overlays.map(({ palette }) => palette),
    );
    const printed = configuration.canvases.find(({ name }) => name === photo.canvas)?.print !== undefined;
    if (printed && photo.print === undefined) {
      throw new Error(`the photo of the print canvas \`${photo.canvas}\` needs its \`print\` file`);
    }
    if (!printed && photo.print !== undefined) {
      throw new Error(`the photo of \`${photo.canvas}\` is not printed: it has no \`print\` file`);
    }
    if (printed && overlays.length) {
      throw new Error(`print has no transparency: put the overlays of \`${photo.canvas}\` into its photos`);
    }
  }
  known("corner style", corners, [...icon.cornerStyles, ...background.cornerStyles]);
  known("color style", styles, [...icon.colorStyles, ...background.colorStyles]);
  backgrounds(icon.backgrounds);
  const icons = ["icon"];
  for (const folder of icon.folders ?? []) {
    if (!KEBAB_FOLDERS.test(folder)) throw new Error(`an icon folder is kebab-case folders: \`${folder}\``);
    if (icons.includes(folder)) throw new Error(`two icons are written to \`${folder}\``);
    icons.push(folder);
  }
  backgrounds(configuration.characters.backgrounds);
  known("canvas", canvases, background.canvases);
  for (const phrase of configuration.phrases) {
    if (!phrase.name.split("/").every((folder) => /^[a-z0-9-]+$/.test(folder))) {
      throw new Error(`a phrase name is kebab-case folders: \`${phrase.name}\``);
    }
    known("text direction", TEXT_DIRECTIONS, phrase.directions);
    known("typeface", typefaces, phrase.typefaces);
    known("weight", weights, phrase.weights);
    known("casing", CASINGS, phrase.casings);
    known("color style", styles, phrase.colorStyles);
    known("palette", palettes, phrase.palettes);
    backgrounds(phrase.backgrounds);
    if (phrase.lines) {
      known("line alignment", ALIGNMENTS, [phrase.align ?? "start"]);
      if (phrase.directions.some((direction) => direction !== "left-to-right")) {
        throw new Error(`the phrase \`${phrase.name}\` has lines: left to right only`);
      }
      if (phrase.labeled) throw new Error(`the phrase \`${phrase.name}\` has lines: it can't be labeled`);
      for (const line of phrase.lines) {
        known("typeface", typefaces, line.typeface === undefined ? [] : [line.typeface]);
        known("weight", weights, line.weight === undefined ? [] : [line.weight]);
        known("casing", CASINGS, line.casing === undefined ? [] : [line.casing]);
        known("palette", palettes, line.palette === undefined ? [] : [line.palette]);
        if (line.phrase === undefined) continue;
        const source = configuration.phrases.find(({ name }) => name === line.phrase);
        known("phrase", source ? [line.phrase] : [], [line.phrase]);
        if (source === phrase || source!.lines?.some((other) => other.phrase !== undefined)) {
          throw new Error(`the phrase \`${phrase.name}\` can't take its lines from \`${line.phrase}\``);
        }
      }
    }
    const labeled = phrase.labeled;
    if (!labeled) continue;
    known("typeface", typefaces, [labeled.typeface]);
    known("weight", weights, [labeled.weight]);
    known("palette", palettes, [labeled.palette, labeled.line.palette]);
    known("corner style", corners, Object.keys(labeled.radii));
    known("color style", styles, labeled.colorStyles);
    for (const label of labeled.labels) {
      known("label extent", ["whole", "domain"], [label.extent]);
      known("label side", ["top", "bottom"], [label.side]);
    }
    if (labeled.qr) {
      const { qr } = labeled;
      known("palette", palettes, [qr.palette]);
      known("QR error correction", ["L", "M", "Q", "H"], [qr.errorCorrection]);
      known("corner style", corners, [...Object.keys(qr.boxRadii), ...Object.keys(qr.moduleRadii)]);
      if (qr.assets) {
        known("QR asset kind", ["code", "box"], qr.assets.kinds);
        known("color style", styles, qr.assets.colorStyles);
        backgrounds(qr.assets.backgrounds);
      }
    }
    backgrounds(labeled.backgrounds);
  }
  const folders: string[] = [];
  for (const logotype of logotypeList(configuration)) {
    const folder = logotype.folder ?? "logotype";
    if (!/^[a-z0-9-]+$/.test(folder)) throw new Error(`a logotype folder is kebab-case: \`${folder}\``);
    if (folders.includes(folder)) throw new Error(`two logotypes are written to \`${folder}\``);
    folders.push(folder);
    known("logotype placement", ["canvas", "icon"], [logotype.placement ?? "canvas"]);
    known("palette", palettes, [logotype.phrasePalette ?? logotype.palette]);
    const phrases = configuration.phrases.map(({ name }) => name);
    const added = logotype.add ?? [];
    known("phrase", phrases, [
      logotype.phrase,
      ...added.map((item) => (typeof item === "string" ? item : item.phrase)),
    ]);
    for (const item of added) {
      if (typeof item === "string") continue;
      known("typeface", typefaces, item.typefaces ?? []);
      known("weight", weights, item.weights ?? []);
      known("casing", CASINGS, item.casings ?? []);
      known("palette", palettes, item.palettes ?? []);
      backgrounds(item.backgrounds);
    }
    known("palette", palettes, [logotype.palette]);
    known("logotype direction", LOGOTYPE_DIRECTIONS, logotype.directions);
    known("corner style", corners, logotype.cornerStyles);
    known("color style", styles, logotype.colorStyles);
    backgrounds(logotype.backgrounds);
  }
  for (const card of configuration.print?.cards ?? []) {
    if (!KEBAB_FOLDERS.test(card.folder)) throw new Error(`a card folder is kebab-case folders: \`${card.folder}\``);
  }
}
