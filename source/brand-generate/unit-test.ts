import { execFile } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expect, test, vi } from "vitest";
import type { Configuration, LogotypeSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import { generateBrand } from "@sharadox/brand-generator-web-library/brand-generate";
import { checkBrand } from "@sharadox/brand-generator-web-library/brand-check";

const engine = process.cwd();
const fixture = join(engine, "source/brand-generate/test-fixture");
const full = JSON.parse(
  readFileSync(join(engine, "source/configuration-read/test-fixture/sharadox.json"), "utf8"),
) as Configuration;

/** A small brand: the icon in two color styles with one print composition, the name, a logotype. */
function configuration(): Configuration {
  const exports = { png: true };
  return {
    ...full,
    fonts: join(engine, "source/text-font/test-fixture"),
    icon: {
      palette: "brand",
      cornerStyles: ["square"],
      colorStyles: ["black", "inherit"],
      exports: { png: true, sizes: [16, 32], favicon: [16] },
      backgrounds: { cornerStyles: ["square"], canvases: { "1x1": ["black"] } },
    },
    background: { ...full.background, canvases: ["1x1"], colorStyles: ["black"] },
    phrases: [
      {
        ...full.phrases[0]!,
        colorStyles: ["black"],
        backgrounds: { cornerStyles: ["square"], canvases: { "business-card": ["black"] } },
        exports,
        // A text label in the name's own font: the font is loaded once.
        labeled: {
          ...full.phrases[4]!.labeled!,
          labels: [{ text: "Name", extent: "whole", side: "bottom" }],
          weight: "emphasis",
          qr: undefined,
          colorStyles: ["black"],
          backgrounds: undefined,
        },
      },
      { ...full.phrases[1]!, colorStyles: ["black"], backgrounds: undefined, exports: { png: false } },
    ],
    logotype: {
      ...full.logotype!,
      add: [],
      directions: ["left-to-right"],
      cornerStyles: ["square"],
      colorStyles: ["black"],
      backgrounds: undefined,
    },
  };
}

function brand(value: Configuration, inputs: Record<string, string>) {
  const repository = mkdtempSync(join(tmpdir(), "brand-generate-"));
  const input = join(repository, "source/generator/input");
  mkdirSync(input, { recursive: true });
  writeFileSync(join(input, "index.json"), JSON.stringify(value));
  for (const [path, text] of Object.entries(inputs)) {
    mkdirSync(join(input, path, ".."), { recursive: true });
    writeFileSync(join(input, path), path.endsWith(".jpg") ? Buffer.from(text, "latin1") : text);
  }
  symlinkSync(join(engine, "node_modules"), join(repository, "node_modules"));
  writeFileSync(
    join(repository, "prettier.config.mjs"),
    `export default { overrides: [{ files: "*.svg", options: { parser: "html" } }] };\n`,
  );
  return repository;
}

const icon = readFileSync(join(fixture, "icon.svg"), "utf8");
const real = promisify(execFile);

/** Prettier for real; Inkscape and ImageMagick only recorded, writing empty images. */
function programs() {
  return vi.fn(async (program: string, parameters: string[], folder?: string) => {
    if (program === "node") return real(program, parameters, { cwd: folder });
    if (program === "inkscape") {
      for (const action of parameters[1]!.split(";")) {
        if (action.startsWith("export-filename:")) writeFileSync(action.slice("export-filename:".length), "");
      }
    }
    if (program === "magick") writeFileSync(join(folder!, "favicon.ico"), "");
    return undefined;
  });
}

test(
  "generates every asset, its component and its images, then lists their checksums",
  { timeout: 120_000 },
  async () => {
    const repository = brand(configuration(), {
      "icon/square/black/brand/add/template/inkscape.svg": icon,
      "name/index.txt": "Sharadox",
      "design/name/index.txt": "Design",
      "text/separator/index/index.txt": "|",
      "default/index.txt": "not an asset",
      "website/index.txt": "an input of no asset",
    });
    mkdirSync(join(repository, "source/z"));
    mkdirSync(join(repository, "source/website"));
    const run = programs();
    const log = vi.fn();
    await generateBrand({ repository, run, log, workers: 2, cache: join(repository, "cache") });
    const source = join(repository, "source");
    const square = join(source, "icon/square/black/brand");
    expect(readFileSync(join(square, "index.svg"), "utf8")).toMatch(/^<svg/);
    expect(existsSync(join(square, "inkscape.svg"))).toBe(true);
    expect(readFileSync(join(square, "index.tsx"), "utf8")).toContain("export function IconSquareBlackBrand(");
    expect(existsSync(join(source, "icon/square/inherit/brand/inkscape.svg"))).toBe(false);
    expect(existsSync(join(source, "z"))).toBe(false);
    expect(existsSync(join(source, "website"))).toBe(false);
    const design = join(source, "design/name/left-to-right/sans-serif/emphasis/emphasis/black/brand");
    expect(existsSync(join(design, "inkscape.svg")) && !existsSync(join(design, "index.png"))).toBe(true);
    const card = join(
      source,
      "name/left-to-right/sans-serif/emphasis/emphasis/black/brand/add/background/business-card/square/black/background",
    );
    expect(readFileSync(join(card, "index.pdf")).subarray(0, 5).toString()).toBe("%PDF-");
    expect(existsSync(join(card, "template/index.pdf"))).toBe(false);
    expect(readFileSync(join(source, "name/index.txt"), "utf8")).toBe("Sharadox");
    expect(readFileSync(join(source, "text/separator/index.txt"), "utf8")).toBe(" | ");
    expect(existsSync(join(square, "16x16.png")) && existsSync(join(square, "favicon.ico"))).toBe(true);
    expect(checkBrand(repository)).toEqual({ missing: [], changed: [], unlisted: [] });
    expect(log).toHaveBeenCalledWith("checksums: source/generator/checksum.txt");

    // Again: every image whose inkscape.svg did not change is reused, none exported.
    const again = programs();
    await generateBrand({ repository, run: again, log, cache: join(repository, "cache") });
    expect(again.mock.calls.filter(([program]) => program === "inkscape")).toHaveLength(0);
    expect(log).toHaveBeenLastCalledWith("checksums: source/generator/checksum.txt");
  },
);

test(
  "goes on from a run that stopped halfway, and can leave images and components out",
  { timeout: 120_000 },
  async () => {
    const repository = brand(
      { ...configuration(), logotype: undefined, print: { ...full.print!, producer: "test" } },
      {
        "icon/square/black/brand/add/template/inkscape.svg": icon,
      },
    );
    const cache = join(repository, "cache");
    mkdirSync(join(cache, "icon"), { recursive: true });
    mkdirSync(join(repository, "source/icon/stale"), { recursive: true });
    const log = vi.fn();
    await generateBrand({ repository, images: false, components: false, run: programs(), cache, log });
    const source = join(repository, "source");
    expect(existsSync(join(source, "icon/stale"))).toBe(false);
    expect(existsSync(join(source, "icon/square/black/brand/index.tsx"))).toBe(false);
    expect(existsSync(join(source, "icon/square/black/brand/index.png"))).toBe(false);
    expect(log).toHaveBeenCalledWith("name: no input, not generated");
  },
);

test("generates a brand without an icon, on the default background", { timeout: 120_000 }, async () => {
  const repository = brand(configuration(), { "name/index.txt": "Sharadox" });
  const messages: string[] = [];
  const write = vi.spyOn(process.stderr, "write").mockImplementation((text) => {
    messages.push(String(text));
    return true;
  });
  const home = mkdtempSync(join(tmpdir(), "brand-generate-home-"));
  vi.stubEnv("XDG_CACHE_HOME", undefined);
  vi.stubEnv("HOME", home);
  await generateBrand({ repository, images: false, run: programs() });
  vi.unstubAllEnvs();
  write.mockRestore();
  expect(messages).toContain("icon and logotype: no icon input, not generated\n");
  expect(existsSync(join(repository, "source/background/1x1/square/black/background/index.svg"))).toBe(true);
  expect(existsSync(join(repository, "source/logotype"))).toBe(false);
});

test("refuses a folder that is not a brand library, and a print color without CMYK", async () => {
  const empty = mkdtempSync(join(tmpdir(), "brand-generate-"));
  await expect(generateBrand({ repository: empty })).rejects.toThrow("has no source/generator/input/index.json");
  const value = configuration();
  value.colorStyles = value.colorStyles.map((style) =>
    style.name === "black" ? { ...style, cmyk: undefined } : style,
  );
  const repository = brand(value, {
    "icon/square/black/brand/add/template/inkscape.svg": icon,
    "name/index.txt": "Sharadox",
  });
  await expect(
    generateBrand({ repository, images: false, run: programs(), cache: join(repository, "cache") }),
  ).rejects.toThrow("the color style `black` has no `background` CMYK color");
});

test("names the image cache after the brand's package", { timeout: 120_000 }, async () => {
  const repository = brand(configuration(), {});
  writeFileSync(join(repository, "package.json"), JSON.stringify({ name: "@scope/test-brand-web-library" }));
  const home = mkdtempSync(join(tmpdir(), "brand-generate-cache-"));
  vi.stubEnv("XDG_CACHE_HOME", home);
  cpSync(join(fixture, "icon.svg"), join(home, "unused.svg"));
  await generateBrand({ repository, images: false, components: false, run: programs(), log: () => {} });
  vi.unstubAllEnvs();
  expect(existsSync(join(home, "brand-generator-web-library/image-cache/test-brand-web-library"))).toBe(false);
});

/** The small brand in gold (a gradient with print colors), on a photo, with a two-sided card and a second logotype. */
function golden(): Configuration {
  const value = configuration();
  const gold = {
    angle: 90,
    stops: [
      { offset: 0, color: "#c9a24e", cmyk: [12, 29, 73, 17] as [number, number, number, number] },
      { offset: 1, color: "#f6e3a8", cmyk: [3, 8, 37, 0] as [number, number, number, number] },
    ],
  };
  const card = "background/business-card/square/black/background";
  return {
    ...value,
    colorStyles: value.colorStyles.map((style) => (style.colors ? { ...style, gradients: { brand: gold } } : style)),
    icon: {
      ...value.icon,
      colorStyles: ["black", "inherit"],
      backgrounds: { cornerStyles: ["square"], canvases: { "1x1": ["black"] } },
    },
    background: {
      ...value.background,
      photos: [
        {
          colorStyle: "black",
          canvas: "1x1",
          file: "background/photo/1x1.jpg",
          overlays: [{ palette: "background", opacity: 0.3 }],
        },
        {
          colorStyle: "black",
          canvas: "business-card",
          file: "background/photo/card.jpg",
          print: "background/photo/card-print.jpg",
        },
      ],
    },
    logotype: [value.logotype as LogotypeSettings, { ...(value.logotype as LogotypeSettings), folder: "share-card" }],
    print: {
      ...full.print!,
      cards: [
        {
          folder: "business-card/square/black",
          front: `name/left-to-right/sans-serif/emphasis/emphasis/black/brand/add/${card}`,
          back: `name/left-to-right/sans-serif/emphasis/emphasis/black/brand/add/${card}`,
        },
      ],
    },
  };
}

const photos = {
  "background/photo/1x1.jpg": readFileSync(join(engine, "source/pdf-write/test-fixture/rgb.jpg"), "latin1"),
  "background/photo/card.jpg": readFileSync(join(engine, "source/pdf-write/test-fixture/rgb.jpg"), "latin1"),
  "background/photo/card-print.jpg": readFileSync(join(engine, "source/pdf-write/test-fixture/cmyk.jpg"), "latin1"),
};

test(
  "paints gradients, lays photos under the assets, prints two-sided cards and writes every logotype",
  { timeout: 120_000 },
  async () => {
    const repository = brand(golden(), {
      "icon/square/black/brand/add/template/inkscape.svg": icon,
      "name/index.txt": "Sharadox",
      ...photos,
    });
    const cache = join(repository, "cache");
    await generateBrand({ repository, components: false, run: programs(), log: () => {}, workers: 2, cache });
    const source = join(repository, "source");
    const square = readFileSync(join(source, "icon/square/black/brand/index.svg"), "utf8");
    expect(square).toContain('id="brand-black-0-0-32-32"');
    expect(square).toContain('fill="url(#brand-black-0-0-32-32)"');
    const inherit = readFileSync(join(source, "icon/square/inherit/brand/index.svg"), "utf8");
    expect(inherit).toMatch(/stop:first-of-type \{\s+stop-color: rgb\(201 162 78\);/);
    const onPhoto = readFileSync(
      join(source, "icon/square/black/brand/add/background/1x1/square/black/background/index.svg"),
      "utf8",
    );
    expect(onPhoto).toContain('href="data:image/jpeg;base64,');
    expect(onPhoto).toContain('fill-opacity="0.3"');
    const pdf = readFileSync(join(source, "business-card/square/black/index.pdf")).toString("latin1");
    expect(pdf).toContain("/Count 2");
    expect(pdf).toContain("/Subtype /Image");
    expect(pdf).toContain("/ShadingType 2");
    expect(existsSync(join(source, "share-card/left-to-right"))).toBe(true);
    expect(readFileSync(join(source, "generator/checksum.txt"), "utf8")).toContain(
      "business-card/square/black/index.pdf",
    );
  },
);

test("refuses a card without its sides on one print canvas, and a stop without its print color", async () => {
  const inputs = { "icon/square/black/brand/add/template/inkscape.svg": icon, "name/index.txt": "Sharadox", ...photos };
  const generate = (value: Configuration) => {
    const repository = brand(value, inputs);
    return generateBrand({ repository, images: false, components: false, run: programs(), log: () => {} });
  };
  const card = (front: string, back: string): Configuration => {
    const value = golden();
    return { ...value, print: { ...value.print!, cards: [{ folder: "card", front, back }] } };
  };
  const front =
    "name/left-to-right/sans-serif/emphasis/emphasis/black/brand/add/background/business-card/square/black/background";
  await expect(generate(card("icon/square/black/brand", front))).rejects.toThrow(
    "the card `card` side `icon/square/black/brand` is not an asset on a print canvas",
  );
  await expect(generate(card(front, "nothing"))).rejects.toThrow(
    "the card `card` side `nothing` is not an asset on a print canvas",
  );
  const value = golden();
  value.colorStyles = value.colorStyles.map((style) =>
    style.name === "black"
      ? {
          ...style,
          gradients: {
            brand: {
              ...style.gradients!.brand!,
              stops: style.gradients!.brand!.stops.map((stop) => ({ ...stop, cmyk: undefined })),
            },
          },
        }
      : style,
  );
  await expect(generate(value)).rejects.toThrow("the color style `black` has no CMYK color for the stop 0 of `brand`");
});

test(
  "generates more icons, each from its own input, and refuses one without its input",
  { timeout: 120_000 },
  async () => {
    const value = { ...configuration(), icon: { ...configuration().icon, folders: ["calendar/icon"] } };
    const repository = brand(value, {
      "icon/square/black/brand/add/template/inkscape.svg": icon,
      "calendar/icon/square/black/brand/add/template/inkscape.svg": icon,
      "name/index.txt": "Sharadox",
    });
    mkdirSync(join(repository, "source/calendar/stale"), { recursive: true });
    await generateBrand({ repository, run: programs(), log: vi.fn(), workers: 2, cache: join(repository, "cache") });
    const calendar = join(repository, "source/calendar/icon/square/black/brand");
    expect(readFileSync(join(calendar, "index.tsx"), "utf8")).toContain(
      "export function CalendarIconSquareBlackBrand(",
    );
    expect(existsSync(join(calendar, "512x512.png")) || existsSync(join(calendar, "16x16.png"))).toBe(true);
    expect(existsSync(join(calendar, "favicon.ico"))).toBe(true);
    expect(existsSync(join(repository, "source/calendar/stale"))).toBe(false);
    expect(checkBrand(repository)).toEqual({ missing: [], changed: [], unlisted: [] });

    const missing = brand(
      { ...value, icon: { ...value.icon, folders: ["credentials/icon"] } },
      { "icon/square/black/brand/add/template/inkscape.svg": icon },
    );
    await expect(
      generateBrand({ repository: missing, images: false, run: programs(), cache: join(missing, "cache") }),
    ).rejects.toThrow("the icon `credentials/icon` has no input");
  },
);
