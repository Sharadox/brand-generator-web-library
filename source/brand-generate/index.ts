import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, homedir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import type { AssetDocument } from "@sharadox/brand-generator-web-library/asset-document/type";
import type { BrandGenerateOptions } from "@sharadox/brand-generator-web-library/brand-generate/type";
import type { ImageJob } from "@sharadox/brand-generator-web-library/image-export/type";
import type { CanvasSettings } from "@sharadox/brand-generator-web-library/configuration/type";
import type { PdfWriteOptions } from "@sharadox/brand-generator-web-library/pdf-write/type";
import { BrandDesign } from "@sharadox/brand-generator-web-library/brand-design";
import { logotypeList, readConfiguration } from "@sharadox/brand-generator-web-library/configuration-read";
import { addPaintServers } from "@sharadox/brand-generator-web-library/paint-server-add";
import { findInput, readInput } from "@sharadox/brand-generator-web-library/input-read";
import { generateIcon } from "@sharadox/brand-generator-web-library/icon-generate";
import { generateBackground } from "@sharadox/brand-generator-web-library/background-generate";
import { readPhrases } from "@sharadox/brand-generator-web-library/phrase-read";
import { generateText, isCharacterFolder } from "@sharadox/brand-generator-web-library/text-generate";
import { TextFont } from "@sharadox/brand-generator-web-library/text-font";
import { convertProduction } from "@sharadox/brand-generator-web-library/production-convert";
import { writeXml } from "@sharadox/brand-generator-web-library/xml-write";
import { writePdf } from "@sharadox/brand-generator-web-library/pdf-write";
import { formatFiles } from "@sharadox/brand-generator-web-library/svg-format";
import { exportImages, imageName } from "@sharadox/brand-generator-web-library/image-export";
import { writeComponents } from "@sharadox/brand-generator-web-library/component-write";
import { CHECKSUM_FILE, writeChecksums } from "@sharadox/brand-generator-web-library/brand-check";
import { DEFAULT_BACKGROUND } from "@sharadox/brand-generator-web-library/brand-generate/default-background";

/** Folders (under `source/`) the generator always owns; the phrases, labels and characters are added. */
const GENERATED = ["icon", "logotype", "background", "text/separator"];

/**
 * Generates a brand library from its inputs (`source/generator/input/`: `index.json`, the configuration, and the
 * hand-drawn drawings and texts): every asset folder under `source/` is deleted and written again (`inkscape.svg`,
 * `index.svg` with its gradients and photos, print PDFs and two-sided cards, texts), the SVGs are formatted with the brand's Prettier, the PNGs and favicons are exported
 * with Inkscape and ImageMagick (reusing every cached one whose `inkscape.svg` did not change), and a React component
 * is written beside every `index.svg`. The output is deterministic.
 *
 * @example
 * await generateBrand({ repository: "/home/ubuntu/source/sharadox-brand-web-library" });
 */
export async function generateBrand(options: BrandGenerateOptions): Promise<void> {
  const { repository } = options;
  const log = options.log ?? ((message: string) => process.stderr.write(`${message}\n`));
  const source = join(repository, "source");
  const inputs = join(source, "generator/input");
  if (!existsSync(join(inputs, "index.json"))) {
    throw new Error(`${repository} has no source/generator/input/index.json: is it a brand library?`);
  }
  const design = new BrandDesign(readConfiguration(JSON.parse(readFileSync(join(inputs, "index.json"), "utf8"))));
  const { configuration } = design;

  const background =
    findInput(design, inputs, "background", configuration.background.palette) ??
    readInput(design, DEFAULT_BACKGROUND, configuration.background.palette);
  // Photos go in the SVGs as data URLs; a print canvas's photo prints from its CMYK version.
  const printImages: Record<string, Uint8Array> = {};
  if (configuration.background.photos) {
    background.photos = new Map();
    for (const photo of configuration.background.photos) {
      const href = `data:image/jpeg;base64,${readFileSync(join(inputs, photo.file)).toString("base64")}`;
      background.photos.set(`${photo.colorStyle} ${photo.canvas}`, href);
      if (photo.print) printImages[href] = new Uint8Array(readFileSync(join(inputs, photo.print)));
    }
  }
  const icon = findInput(design, inputs, "icon", configuration.icon.palette);
  const documents: AssetDocument[] = [];
  if (icon) documents.push(...generateIcon(design, icon, background));
  else log("icon and logotype: no icon input, not generated");
  for (const folder of configuration.icon.folders ?? []) {
    const other = findInput(design, inputs, folder, configuration.icon.palette);
    if (!other) throw new Error(`the icon \`${folder}\` has no input`);
    documents.push(...generateIcon(design, other, background, folder));
  }
  documents.push(...generateBackground(design, background));
  const phrases = readPhrases(configuration, inputs, (name) => log(`${name}: no input, not generated`));
  const fonts = new Map<string, TextFont>();
  const font = (typeface: string, weight: string) => {
    const file = configuration.typefaces
      .find(({ name }) => name === typeface)!
      .file.replace("{weight}", configuration.weights.find(({ name }) => name === weight)!.file);
    const path = join(process.env.FONTS ?? configuration.fonts, file);
    let loaded = fonts.get(path);
    if (!loaded) {
      loaded = new TextFont(path);
      fonts.set(path, loaded);
    }
    return loaded;
  };
  const text = generateText(design, phrases, icon, background, font);
  const separatorInput = join(inputs, "text/separator/index/index.txt");
  const separator = existsSync(separatorInput) ? readFileSync(separatorInput, "utf8") : configuration.separator;
  documents.push(...text.documents);

  const generated = [...GENERATED, ...text.folders];
  for (const folder of [
    ...logotypeList(configuration).map((logotype) => logotype.folder ?? "logotype"),
    ...(configuration.icon.folders ?? []).map((folder) => folder.split("/")[0]!),
    ...(configuration.print?.cards ?? []).map((card) => card.folder.split("/")[0]!),
  ]) {
    if (!generated.includes(folder)) generated.push(folder);
  }
  for (const name of readdirSync(inputs)) {
    if (
      statSync(join(inputs, name)).isDirectory() &&
      name !== "text" &&
      name !== "default" &&
      !generated.includes(name)
    ) {
      generated.push(name);
    }
  }
  for (const name of readdirSync(source)) {
    if (isCharacterFolder(name) && !generated.includes(name)) generated.push(name);
  }

  // The old generated folders move to a cache: images whose inkscape.svg did not change are reused.
  const cache =
    options.cache ??
    join(
      process.env.XDG_CACHE_HOME ?? join(homedir(), ".cache"),
      "brand-generator-web-library/image-cache",
      brandName(repository),
    );
  const resumed = existsSync(cache);
  for (const folder of generated) {
    const from = join(source, folder);
    const to = join(cache, folder);
    if (!existsSync(from)) continue;
    if (resumed && existsSync(to)) {
      rmSync(from, { recursive: true });
      continue;
    }
    mkdirSync(dirname(to), { recursive: true });
    renameSync(from, to);
  }

  // A folder made twice is written once, as it was made first.
  const unique = [...new Map(documents.toReversed().map((document) => [document.folder.join("/"), document])).values()];
  const jobs: ImageJob[] = [];
  const indexes: string[] = [];
  const printed = new Map<string, [string, string, string]>();
  for (const document of unique) {
    const folder = join(source, ...document.folder);
    mkdirSync(folder, { recursive: true });
    const followsSystem = design.followsSystem(document.style);
    const tree = addPaintServers(design, document.tree, document.style);
    if (!followsSystem) {
      writeFileSync(join(folder, "inkscape.svg"), writeXml(design.resolve(tree, document.style)));
      if (document.exports.png) jobs.push(imageJob(design, folder, document));
    }
    const index = writeXml(convertProduction(design, tree, document.style));
    const canvas = printCanvas(design, document.folder);
    if (canvas && !followsSystem) {
      const options = pdfOptions(design, canvas, document.style, printImages);
      writeFileSync(join(folder, "index.pdf"), writePdf(index, options));
      printed.set(document.folder.join("/"), [index, canvas.name, document.style]);
    }
    writeFileSync(join(folder, "index.svg"), index);
    indexes.push(folder);
  }
  const write = (path: string, value: string) => {
    mkdirSync(dirname(join(source, path)), { recursive: true });
    writeFileSync(join(source, path), value);
  };
  for (const card of configuration.print?.cards ?? []) {
    const sides = [card.front, card.back].map((side) => {
      const found = printed.get(side);
      if (!found) throw new Error(`the card \`${card.folder}\` side \`${side}\` is not an asset on a print canvas`);
      return found;
    });
    const [[front, canvasName, style], [back]] = sides as [[string, string, string], [string, string, string]];
    const canvas = configuration.canvases.find(({ name }) => name === canvasName)!;
    mkdirSync(join(source, card.folder), { recursive: true });
    writeFileSync(
      join(source, card.folder, "index.pdf"),
      writePdf([front, back], pdfOptions(design, canvas, style, printImages)),
    );
  }
  for (const phrase of phrases) write(`${phrase.folder.join("/")}/index.txt`, phrase.value);
  write("text/separator/index.txt", ` ${separator} `);
  write("text/separator/index/index.txt", separator);
  log(`svg: ${unique.length} folders`);

  await formatFiles(
    repository,
    generated.map((folder) => join("source", folder, "**/*.svg")),
    undefined,
    options.run,
  );
  log("prettier: done");

  let reused = 0;
  const remaining = jobs.filter((job) => {
    const cached = join(cache, relative(source, job.folder));
    const files = job.images.map(imageName);
    if (job.favicon.length) files.push("favicon.ico");
    const previous = join(cached, "inkscape.svg");
    const same = existsSync(previous) && readFileSync(previous).equals(readFileSync(join(job.folder, "inkscape.svg")));
    if (!same || !files.every((file) => existsSync(join(cached, file)))) return true;
    for (const file of files) renameSync(join(cached, file), join(job.folder, file));
    reused += 1;
    return false;
  });
  if (existsSync(cache)) rmSync(cache, { recursive: true });
  log(`images: ${reused} folders reused, ${remaining.length} to export`);

  if (options.components ?? true) {
    await writeComponents(repository, indexes, options.run);
    log(`components: ${indexes.length} written`);
  }
  if (options.images ?? true) {
    await exportImages(
      remaining,
      options.workers ?? Math.max(1, availableParallelism() - 2),
      (done, total) => {
        if (done === total || done % 100 === 0) log(`images: ${done}/${total}`);
      },
      options.run,
    );
    writeChecksums(repository, generated);
    log(`checksums: ${CHECKSUM_FILE}`);
  }
}

/** The print canvas of a composition folder's main variant (`…/add/background/<print canvas>/…`, not a template). */
function printCanvas(design: BrandDesign, folder: string[]) {
  if (folder.at(-1) === "template") return undefined;
  for (let index = 0; index + 2 < folder.length; index++) {
    if (folder[index] !== "add" || folder[index + 1] !== "background") continue;
    const canvas = design.configuration.canvases.find(({ name, print }) => name === folder[index + 2] && print);
    if (canvas) return canvas;
  }
  return undefined;
}

/** What a print PDF of a color style on a print canvas is written with: its colors, its gradients' and its photos. */
function pdfOptions(
  design: BrandDesign,
  canvas: CanvasSettings,
  style: string,
  images: Record<string, Uint8Array>,
): PdfWriteOptions {
  const { configuration } = design;
  const print = configuration.print!;
  const settings = design.colorStyle(style);
  const rgb = (hex: string) =>
    [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
  const stops = Object.entries(settings.gradients ?? {}).flatMap(([palette, gradient]) =>
    gradient.stops.map(({ color, cmyk }, index) => {
      if (!cmyk)
        throw new Error(`the color style \`${style}\` has no CMYK color for the stop ${index} of \`${palette}\``);
      return { rgb: rgb(color), cmyk };
    }),
  );
  return {
    canvas: { name: canvas.name, width: canvas.width, height: canvas.height, bleed: canvas.print!.bleed },
    colors: [
      ...configuration.palettes.map((palette) => {
        const cmyk = settings.cmyk?.[palette];
        if (!cmyk) throw new Error(`the color style \`${style}\` has no \`${palette}\` CMYK color`);
        return { rgb: rgb(design.hex(style, palette)), cmyk };
      }),
      ...stops,
    ],
    ...(Object.keys(images).length && { images }),
    print: {
      outputConditionIdentifier: print.outputConditionIdentifier,
      outputCondition: print.outputCondition,
      registryName: print.registryName,
      date: print.date,
    },
    producer: print.producer ?? "brand-generator-web-library",
  };
}

/**
 * `index.png` has its longest side at the configured size, unless the canvas is already that big; square canvases
 * also get the asset's extra sizes and favicon.
 */
function imageJob(design: BrandDesign, folder: string, document: AssetDocument): ImageJob {
  const side = design.configuration.png.longestSide;
  const longest = Math.max(document.width, document.height);
  const scale = longest >= side ? 1 : side / longest;
  const round = (value: number) => Math.sign(value) * Math.round(Math.abs(value));
  const width = round(document.width * scale);
  const height = round(document.height * scale);
  const images = [{ width, height, index: true }];
  let favicon: number[] = [];
  if (width === height) {
    const favicons = document.exports.favicon ?? [];
    const sides = [...new Set([...(document.exports.sizes ?? []), ...favicons])].sort((a, b) => a - b);
    images.unshift(...sides.map((size) => ({ width: size, height: size, index: false })));
    favicon = favicons;
  }
  return { folder, images, favicon };
}

/** The brand's repository name: its package's name without the scope, else its folder's name. */
function brandName(repository: string): string {
  const manifest = join(repository, "package.json");
  const name = existsSync(manifest)
    ? (JSON.parse(readFileSync(manifest, "utf8")) as { name?: string }).name
    : undefined;
  return name?.replace(/^@[^/]+\//, "") ?? basename(repository);
}
