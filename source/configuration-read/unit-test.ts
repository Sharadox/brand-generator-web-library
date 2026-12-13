import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import type { Configuration } from "@sharadox/brand-generator-web-library/configuration/type";
import {
  LOGOTYPE_DIRECTIONS,
  TEXT_DIRECTIONS,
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
