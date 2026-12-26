import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Configuration } from "@sharadox/brand-generator-web-library/configuration/type";
import {
  LOGOTYPE_DIRECTIONS,
  TEXT_DIRECTIONS,
  logotypeList,
  readConfiguration,
} from "@sharadox/brand-generator-web-library/configuration-read";
import { mergeConfiguration } from "@sharadox/brand-generator-web-library/configuration-merge";

/** The Sharadox configuration, as parsed JSON. */
const sharadox = () =>
  JSON.parse(
    readFileSync(join(process.cwd(), "source/configuration-read/test-fixture/sharadox.json"), "utf8"),
  ) as Record<string, unknown>;
/** Reads the Sharadox configuration with a JSON Merge Patch over it. */
const read = (patch: unknown) => () => readConfiguration(mergeConfiguration(sharadox(), patch));
/** Reads the Sharadox configuration with its first phrase (`name`) changed by a patch. */
const readPhrase = (patch: unknown) => {
  const value = sharadox();
  const phrases = value.phrases as unknown[];
  return read({ phrases: [mergeConfiguration(phrases[0], patch), ...phrases.slice(1)] });
};
/** Reads the Sharadox configuration with the `email` phrase's labeled assets changed by a patch. */
const readLabeled = (patch: unknown) => {
  const phrases = sharadox().phrases as Record<string, unknown>[];
  const email = phrases.at(-1)!;
  return read({ phrases: [...phrases.slice(0, -1), mergeConfiguration(email, { labeled: patch })] });
};
/** Reads the Sharadox configuration with icon backgrounds. */
const readBackgrounds = (backgrounds: unknown) => read({ icon: { backgrounds } });

test("reads the Sharadox configuration as it is", () => {
  const value = sharadox();
  const configuration: Configuration = readConfiguration(value);
  expect(configuration).toBe(value);
  expect(configuration.colorStyles.map(({ name }) => name)).toEqual(["black", "white", "inherit"]);
  expect(configuration.cornerStyles).toHaveLength(3);
});

test("names the text and logotype directions", () => {
  expect(TEXT_DIRECTIONS).toEqual(["left-to-right", "right-to-left", "top-to-bottom", "bottom-to-top"]);
  expect(LOGOTYPE_DIRECTIONS).toEqual(TEXT_DIRECTIONS);
});

test("reads every optional form: no logotype, print or labeled QR, and selections of each kind", () => {
  const value = mergeConfiguration(sharadox(), {
    logotype: null,
    print: null,
    canvases: [{ name: "1x1", width: 1080, height: 1080 }],
    colorStyles: [
      {
        name: "black",
        colors: { background: "#000000", foreground: "#ffffff", brand: "#ffffff", middleground: "#a1a1a1" },
      },
      { name: "inherit", light: "black", dark: "black" },
    ],
    icon: {
      colorStyles: ["black"],
      backgrounds: {
        cornerStyles: { square: ["square"], rounded: ["square", "circle"] },
        canvases: {
          padded: { colorStyles: ["black"] },
          "1x1": { colorStyles: ["black"], directions: ["left-to-right"] },
          "16x9": null,
          "9x16": null,
        },
        directions: ["left-to-right"],
      },
    },
    background: { colorStyles: ["black"], canvases: ["padded"] },
    characters: { backgrounds: { cornerStyles: ["square"], canvases: { padded: ["inherit"] } } },
    phrases: [
      {
        name: "name",
        directions: ["left-to-right"],
        typefaces: ["sans-serif"],
        weights: ["emphasis"],
        casings: ["emphasis"],
        colorStyles: ["black"],
        palettes: ["brand"],
        exports: { png: false },
      },
    ],
  });
  expect(() => readConfiguration(value)).not.toThrow();
  const withLogotype = mergeConfiguration(mergeConfiguration(value, { logotype: sharadox().logotype }), {
    logotype: { add: ["name", { phrase: "name" }], colorStyles: ["black"], backgrounds: null },
  });
  expect(() => readConfiguration(withLogotype)).not.toThrow();
  const withoutAdd = mergeConfiguration(withLogotype, { logotype: { add: null } });
  expect(() => readConfiguration(withoutAdd)).not.toThrow();
  expect(readLabeled({ qr: { assets: null } })).not.toThrow();
  expect(readLabeled({ qr: null })).not.toThrow();
});

test("refuses a value of the wrong kind", () => {
  expect(read({ fonts: 1 })).toThrow("configuration.fonts must be a string");
  expect(read({ padding: "16" })).toThrow("configuration.padding must be a number");
  expect(read({ palettes: "brand" })).toThrow("configuration.palettes must be a list");
  expect(read({ palettes: ["brand", 1] })).toThrow("configuration.palettes[1] must be a string");
  expect(read({ editor: ["page"] })).toThrow("configuration.editor must be an object");
  expect(read({ png: 1080 })).toThrow("configuration.png must be an object");
  expect(() => readConfiguration(null)).toThrow("configuration must be an object");
  expect(read({ print: { date: [2026, 12] } })).toThrow("configuration.print.date must have 3 values");
  expect(read({ colorStyles: [{ name: "black", colors: { brand: 1 } }] })).toThrow(
    "configuration.colorStyles[0].colors.brand must be a string",
  );
});

test("refuses a value that matches none of its forms, with the first form's problem", () => {
  expect(readBackgrounds({ cornerStyles: "square", canvases: {} })).toThrow(
    "configuration.icon.backgrounds.cornerStyles must be a list",
  );
  expect(readBackgrounds({ cornerStyles: ["square"], canvases: { padded: { colorStyles: [1] } } })).toThrow(
    "configuration.icon.backgrounds.canvases.padded must be a list",
  );
});

test("refuses an unknown key and a missing one", () => {
  expect(read({ colorThemes: [] })).toThrow("configuration.colorThemes is not a configuration key");
  expect(read({ icon: { colorThemes: ["black"] } })).toThrow(
    "configuration.icon.colorThemes is not a configuration key",
  );
  expect(read({ separator: null })).toThrow("configuration.separator is missing");
});

test("refuses an unknown palette in the editor, a print canvas or a color style's CMYK", () => {
  expect(read({ editor: { page: "paper" } })).toThrow("the configuration uses an unknown palette `paper`");
  expect(
    read({ canvases: [{ name: "card", width: 1, height: 1, print: { bleed: 1, safe: 1, translucent: "x" } }] }),
  ).toThrow("the configuration uses an unknown palette `x`");
  const [black, ...others] = sharadox().colorStyles as object[];
  expect(read({ colorStyles: [mergeConfiguration(black, { cmyk: { ink: [0, 0, 0, 0] } }), ...others] })).toThrow(
    "the configuration uses an unknown palette `ink`",
  );
});

test("refuses a color style with both colors and light/dark, only one of them, a missing color or an unknown pair", () => {
  const styles = (sharadox().colorStyles as object[]).slice(0, 2);
  const withPair = (pair: object) => read({ colorStyles: [...styles, { name: "inherit", ...pair }] });
  expect(withPair({ light: "white", dark: "black", colors: { brand: "#000000" } })).toThrow(
    "the color style `inherit` has both colors and light/dark",
  );
  expect(withPair({ light: "white" })).toThrow("the color style `inherit` needs both light and dark");
  expect(withPair({ light: "white", dark: "night" })).toThrow("the configuration uses an unknown color style `night`");
  expect(read({ colorStyles: [{ name: "black", colors: { brand: "#ffffff" } }] })).toThrow(
    "the color style `black` has no `background` color",
  );
});

test("refuses corner styles without a sharp one", () => {
  expect(read({ cornerStyles: [{ name: "rounded", radius: 1 }] })).toThrow(
    "a corner style with radius 0 is needed: inputs are drawn in it",
  );
});

test("refuses a print canvas without the print settings", () => {
  expect(read({ print: null })).toThrow("the print canvas `business-card` needs `print`");
});

test("refuses unknown names in the icon, background and characters", () => {
  expect(read({ icon: { palette: "accent" } })).toThrow("unknown palette `accent`");
  expect(read({ icon: { cornerStyles: ["cut"] } })).toThrow("unknown corner style `cut`");
  expect(read({ background: { colorStyles: ["red"] } })).toThrow("unknown color style `red`");
  expect(read({ background: { canvases: ["4x3"] } })).toThrow("unknown canvas `4x3`");
  expect(read({ characters: { backgrounds: { cornerStyles: ["cut"], canvases: {} } } })).toThrow(
    "unknown corner style `cut`",
  );
});

test("refuses unknown names in a background selection", () => {
  expect(readBackgrounds({ cornerStyles: { cut: [] }, canvases: {} })).toThrow("unknown corner style `cut`");
  expect(readBackgrounds({ cornerStyles: { square: ["cut"] }, canvases: {} })).toThrow("unknown corner style `cut`");
  expect(readBackgrounds({ cornerStyles: [], canvases: { "4x3": [] } })).toThrow("unknown canvas `4x3`");
  expect(readBackgrounds({ cornerStyles: [], canvases: { padded: ["red"] } })).toThrow("unknown color style `red`");
  expect(readBackgrounds({ cornerStyles: [], canvases: { padded: { colorStyles: ["red"] } } })).toThrow(
    "unknown color style `red`",
  );
  expect(readBackgrounds({ cornerStyles: [], canvases: { padded: { colorStyles: [], directions: ["up"] } } })).toThrow(
    "the configuration uses an unknown logotype direction `up`",
  );
  expect(readBackgrounds({ cornerStyles: [], canvases: {}, directions: ["up"] })).toThrow(
    "unknown logotype direction `up`",
  );
});

test("refuses a phrase name that is not kebab-case folders", () => {
  expect(readPhrase({ name: "design//name" })).toThrow("a phrase name is kebab-case folders: `design//name`");
  expect(readPhrase({ name: "Name" })).toThrow("a phrase name is kebab-case folders: `Name`");
});

test("refuses unknown names in a phrase", () => {
  expect(readPhrase({ directions: ["up"] })).toThrow("unknown text direction `up`");
  expect(readPhrase({ typefaces: ["serif"] })).toThrow("unknown typeface `serif`");
  expect(readPhrase({ weights: ["bold"] })).toThrow("unknown weight `bold`");
  expect(readPhrase({ casings: ["title"] })).toThrow("unknown casing `title`");
  expect(readPhrase({ colorStyles: ["red"] })).toThrow("unknown color style `red`");
  expect(readPhrase({ palettes: ["accent"] })).toThrow("unknown palette `accent`");
  expect(readPhrase({ backgrounds: { cornerStyles: ["cut"], canvases: {} } })).toThrow("unknown corner style `cut`");
});

test("refuses unknown names in a phrase's labeled assets and their QR codes", () => {
  expect(readLabeled({ typeface: "serif" })).toThrow("unknown typeface `serif`");
  expect(readLabeled({ weight: "bold" })).toThrow("unknown weight `bold`");
  expect(readLabeled({ line: { palette: "accent" } })).toThrow("unknown palette `accent`");
  expect(readLabeled({ radii: { cut: 1 } })).toThrow("unknown corner style `cut`");
  expect(readLabeled({ colorStyles: ["red"] })).toThrow("unknown color style `red`");
  expect(readLabeled({ labels: [{ text: "a", extent: "half", side: "top" }] })).toThrow("unknown label extent `half`");
  expect(readLabeled({ labels: [{ text: "a", extent: "whole", side: "left" }] })).toThrow("unknown label side `left`");
  expect(readLabeled({ qr: { palette: "accent" } })).toThrow("unknown palette `accent`");
  expect(readLabeled({ qr: { errorCorrection: "X" } })).toThrow("unknown QR error correction `X`");
  expect(readLabeled({ qr: { moduleRadii: { cut: 1 } } })).toThrow("unknown corner style `cut`");
  expect(readLabeled({ qr: { assets: { kinds: ["dot"] } } })).toThrow("unknown QR asset kind `dot`");
  expect(readLabeled({ qr: { assets: { colorStyles: ["red"] } } })).toThrow("unknown color style `red`");
  expect(readLabeled({ qr: { assets: { backgrounds: { canvases: { "4x3": [] } } } } })).toThrow("unknown canvas `4x3`");
  expect(readLabeled({ backgrounds: { canvases: { "4x3": [] } } })).toThrow("unknown canvas `4x3`");
});

test("refuses unknown names in the logotype and the phrases added to it", () => {
  const added = (selection: object) => read({ logotype: { add: [{ phrase: "description", ...selection }] } });
  expect(read({ logotype: { phrase: "slogan" } })).toThrow("unknown phrase `slogan`");
  expect(read({ logotype: { add: ["slogan"] } })).toThrow("unknown phrase `slogan`");
  expect(added({ typefaces: ["serif"] })).toThrow("unknown typeface `serif`");
  expect(added({ weights: ["bold"] })).toThrow("unknown weight `bold`");
  expect(added({ casings: ["title"] })).toThrow("unknown casing `title`");
  expect(added({ palettes: ["accent"] })).toThrow("unknown palette `accent`");
  expect(added({ backgrounds: { cornerStyles: ["cut"], canvases: {} } })).toThrow("unknown corner style `cut`");
  expect(read({ logotype: { palette: "accent" } })).toThrow("unknown palette `accent`");
  expect(read({ logotype: { directions: ["up"] } })).toThrow("unknown logotype direction `up`");
  expect(read({ logotype: { cornerStyles: ["cut"] } })).toThrow("unknown corner style `cut`");
  expect(read({ logotype: { colorStyles: ["red"] } })).toThrow("unknown color style `red`");
  expect(read({ logotype: { backgrounds: { canvases: { "4x3": [] } } } })).toThrow("unknown canvas `4x3`");
});

/** Sharadox with every option Luis Pires Decor needs: gradients, photos, multi-line phrases, logotypes, cards. */
const withOptions = (): Record<string, unknown> => {
  const value = sharadox();
  const [black, white, inherit] = value.colorStyles as Record<string, unknown>[];
  const gradient = {
    x1: 0,
    y1: 0,
    x2: 1,
    y2: 1,
    stops: [
      { offset: 0, color: "#000000" },
      { offset: 1, color: "#ffffff", opacity: 0.5, cmyk: [0, 0, 0, 0] },
    ],
  };
  const phrases = value.phrases as Record<string, unknown>[];
  return mergeConfiguration(value, {
    colorStyles: [
      mergeConfiguration(black, {
        gradients: { brand: gradient, middleground: { angle: 115, stops: gradient.stops } },
      }),
      mergeConfiguration(white, {
        gradients: { brand: gradient, middleground: { angle: 115, stops: gradient.stops } },
      }),
      inherit,
    ],
    typefaces: [
      ...(value.typefaces as object[]),
      { name: "serif", family: "Serif", file: "Serif-{weight}.ttf", style: "italic" },
    ],
    canvases: [...(value.canvases as object[]), { name: "768x432", width: 768, height: 432, radius: 36 }],
    icon: { palettes: ["brand", "foreground"] },
    background: {
      photos: [
        {
          colorStyle: "black",
          canvas: "1x1",
          file: "background/photo/1x1.jpg",
          overlays: [
            { palette: "background", opacity: 0.3 },
            { palette: "brand", y: 1078, height: 2 },
          ],
        },
        {
          colorStyle: "black",
          canvas: "business-card",
          file: "background/photo/card.jpg",
          print: "background/photo/card-cmyk.jpg",
        },
      ],
    },
    phrases: [
      ...phrases,
      {
        ...phrases[1],
        name: "headline",
        letterSpacing: 0.1,
        lineHeight: 22,
        align: "center",
        lines: [
          {
            phrase: "name",
            typeface: "serif",
            weight: "text",
            casing: "uppercase",
            palette: "brand",
            size: 0.5,
            letterSpacing: 0.3,
            lineHeight: 30,
            gap: 4,
          },
          {},
        ],
      },
    ],
    logotype: [
      value.logotype,
      {
        ...(value.logotype as object),
        folder: "share-card",
        phrase: "headline",
        phrasePalette: "foreground",
        phraseScale: 0.4,
        placement: "icon",
      },
    ],
    print: {
      cards: [
        {
          folder: "business-card/square/black",
          front: "icon/square/black/brand/add/background/business-card/square/black/background",
          back: "name/left-to-right/sans-serif/emphasis/emphasis/black/brand/add/background/business-card/square/black/background",
        },
      ],
    },
  }) as Record<string, unknown>;
};
const readOptions = (patch: unknown) => () => readConfiguration(mergeConfiguration(withOptions(), patch));
const optionStyle = (index: number, patch: unknown) => {
  const styles = withOptions().colorStyles as object[];
  return readOptions({
    colorStyles: styles.map((style, at) => (at === index ? mergeConfiguration(style, patch) : style)),
  });
};
const optionPhrase = (patch: unknown) => {
  const phrases = withOptions().phrases as object[];
  return readOptions({ phrases: [...phrases.slice(0, -1), mergeConfiguration(phrases.at(-1), patch)] });
};
const optionLogotype = (patch: unknown) => {
  const [first, second] = withOptions().logotype as object[];
  return readOptions({ logotype: [first, mergeConfiguration(second, patch)] });
};
const optionPhoto = (patch: unknown) => {
  const [first, second] = (withOptions().background as { photos: object[] }).photos;
  return readOptions({ background: { photos: [mergeConfiguration(first, patch), second] } });
};

test("reads every option: gradients, italic typefaces, rounded canvases, icon palettes, photos, lines, logotypes, cards", () => {
  expect(readOptions({})).not.toThrow();
  expect(optionPhrase({ align: null })).not.toThrow();
  expect(logotypeList(readConfiguration(withOptions())).map(({ folder }) => folder)).toEqual([undefined, "share-card"]);
  expect(logotypeList(readConfiguration(sharadox()))).toHaveLength(1);
  expect(logotypeList(readConfiguration(mergeConfiguration(sharadox(), { logotype: null })))).toEqual([]);
  expect(optionStyle(0, { gradients: null })).toThrow(
    "the color styles `white` and `black` of `inherit` paint `brand` differently",
  );
});

test("refuses a gradient without a line, with both forms, too few stops, stops out of order or for an unknown palette", () => {
  const stops = [
    { offset: 0, color: "#000000" },
    { offset: 1, color: "#ffffff" },
  ];
  const both = (gradient: object) =>
    optionStyle(0, { gradients: { brand: { x1: null, y1: null, x2: null, y2: null, ...gradient } } });
  expect(both({ stops })).toThrow("the gradient of `brand` in `black` needs an angle or x1, y1, x2 and y2");
  expect(both({ angle: 1, x1: 0, y1: 0, x2: 1, y2: 1, stops })).toThrow(
    "the gradient of `brand` in `black` needs an angle or x1, y1, x2 and y2",
  );
  expect(both({ x1: 0, y1: 0, x2: 1, stops })).toThrow("needs an angle or x1, y1, x2 and y2");
  expect(both({ angle: 0, stops: stops.slice(1) })).toThrow(
    "the gradient of `brand` in `black` needs at least two stops in order, from 0 to 1",
  );
  expect(both({ angle: 0, stops: stops.toReversed() })).toThrow("needs at least two stops in order");
  expect(both({ angle: 0, stops: [{ offset: -1, color: "#000000" }, ...stops] })).toThrow(
    "needs at least two stops in order",
  );
  expect(both({ angle: 0, stops: [...stops, { offset: 2, color: "#000000" }] })).toThrow(
    "needs at least two stops in order",
  );
  expect(optionStyle(0, { gradients: { ink: { angle: 0, stops } } })).toThrow("unknown palette `ink`");
  expect(both({ angle: 0, stops })).toThrow(
    "the color styles `white` and `black` of `inherit` paint `brand` differently",
  );
});

test("refuses an unknown typeface style and a negative canvas radius", () => {
  const typefaces = withOptions().typefaces as object[];
  expect(
    readOptions({ typefaces: [...typefaces, { name: "slanted", family: "A", file: "a", style: "oblique" }] }),
  ).toThrow("unknown typeface style `oblique`");
  const canvases = withOptions().canvases as object[];
  expect(
    readOptions({ canvases: [...canvases.slice(0, -1), { name: "768x432", width: 768, height: 432, radius: -1 }] }),
  ).toThrow("the canvas `768x432` has a negative radius");
});

test("refuses unknown icon palettes", () => {
  expect(readOptions({ icon: { palettes: ["accent"] } })).toThrow("unknown palette `accent`");
});

test("refuses photos in unknown or light/dark color styles, on unknown canvases, twice, or unfit for print", () => {
  expect(optionPhoto({ colorStyle: "red" })).toThrow("unknown color style `red`");
  expect(optionPhoto({ colorStyle: "inherit" })).toThrow(
    "a photo needs a color style with colors of its own, not `inherit`",
  );
  expect(optionPhoto({ canvas: "4x3" })).toThrow("unknown canvas `4x3`");
  expect(optionPhoto({ canvas: "business-card", print: "a.jpg", overlays: null })).toThrow(
    "two photos for `business-card` in `black`",
  );
  expect(optionPhoto({ print: "a.jpg" })).toThrow("the photo of `1x1` is not printed: it has no `print` file");
  expect(optionPhoto({ overlays: [{ palette: "ink" }] })).toThrow("unknown palette `ink`");
  const photos = (withOptions().background as { photos: object[] }).photos;
  expect(readOptions({ background: { photos: [photos[0], mergeConfiguration(photos[1], { print: null })] } })).toThrow(
    "the photo of the print canvas `business-card` needs its `print` file",
  );
  expect(
    readOptions({
      background: { photos: [photos[0], mergeConfiguration(photos[1], { overlays: [{ palette: "background" }] })] },
    }),
  ).toThrow("print has no transparency: put the overlays of `business-card` into its photos");
});

test("refuses unknown names, unknown or nested references, an unknown alignment and other directions in lines", () => {
  expect(optionPhrase({ align: "justify" })).toThrow("unknown line alignment `justify`");
  expect(optionPhrase({ directions: ["top-to-bottom"] })).toThrow(
    "the phrase `headline` has lines: left to right only",
  );
  expect(optionPhrase({ labeled: (sharadox().phrases as { labeled?: object }[]).at(-1)!.labeled })).toThrow(
    "the phrase `headline` has lines: it can't be labeled",
  );
  const line = (patch: object) => optionPhrase({ lines: [patch] });
  expect(line({ typeface: "script" })).toThrow("unknown typeface `script`");
  expect(line({ weight: "bold" })).toThrow("unknown weight `bold`");
  expect(line({ casing: "title" })).toThrow("unknown casing `title`");
  expect(line({ palette: "ink" })).toThrow("unknown palette `ink`");
  expect(line({ phrase: "slogan" })).toThrow("unknown phrase `slogan`");
  expect(line({ phrase: "headline" })).toThrow("the phrase `headline` can't take its lines from `headline`");
  const phrases = withOptions().phrases as object[];
  expect(
    readOptions({
      phrases: [...phrases, mergeConfiguration(phrases.at(-1), { name: "nested", lines: [{ phrase: "headline" }] })],
    }),
  ).toThrow("the phrase `nested` can't take its lines from `headline`");
});

test("refuses logotypes with the same folder, a folder that is not kebab-case, an unknown placement or palette", () => {
  expect(optionLogotype({ folder: null })).toThrow("two logotypes are written to `logotype`");
  expect(optionLogotype({ folder: "Share" })).toThrow("a logotype folder is kebab-case: `Share`");
  expect(optionLogotype({ placement: "corner" })).toThrow("unknown logotype placement `corner`");
  expect(optionLogotype({ phrasePalette: "ink" })).toThrow("unknown palette `ink`");
  expect(optionLogotype({ phrase: "slogan" })).toThrow("unknown phrase `slogan`");
});

test("refuses a card folder that is not kebab-case folders", () => {
  expect(readOptions({ print: { cards: [{ folder: "Card", front: "a", back: "b" }] } })).toThrow(
    "a card folder is kebab-case folders: `Card`",
  );
});

test("reads a logotype's parts, and refuses them when they aren't true or false", () => {
  expect((read({ logotype: { parts: true } })().logotype as { parts?: boolean }).parts).toBe(true);
  expect(read({ logotype: { parts: "yes" } })).toThrow("configuration.logotype.parts must be a boolean");
});

test("reads more icon folders, and refuses one that is not kebab-case folders, the icon's own, or one listed twice", () => {
  expect(read({ icon: { folders: ["calendar/icon", "credentials/icon"] } })().icon.folders).toEqual([
    "calendar/icon",
    "credentials/icon",
  ]);
  expect(read({ icon: { folders: "calendar/icon" } })).toThrow("configuration.icon.folders must be a list");
  expect(read({ icon: { folders: ["Calendar/icon"] } })).toThrow(
    "an icon folder is kebab-case folders: `Calendar/icon`",
  );
  expect(read({ icon: { folders: ["icon"] } })).toThrow("two icons are written to `icon`");
  expect(read({ icon: { folders: ["calendar/icon", "calendar/icon"] } })).toThrow(
    "two icons are written to `calendar/icon`",
  );
});
