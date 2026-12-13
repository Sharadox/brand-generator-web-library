# @sharadox/brand-generator-web-library

Generates a brand's whole asset library from its hand-drawn inputs and a design configuration: the icon, backgrounds,
names, descriptions, the email address with labeled QR codes, logotypes, every character, compositions on canvases
(padded, square, landscape, portrait) and print-ready business cards. Every variant gets its own folder with an
Inkscape SVG (`inkscape.svg`), a production SVG (`index.svg`), PNGs, favicons, PDF/X-1a print files and a React
component (`index.tsx`). Brand-agnostic: each brand brings its own colors, color styles, corner styles, typefaces,
weights, canvases, phrases, logotype placings and exports, and optionally gradient colors, photo backgrounds,
multi-line phrases, several logotypes and two-sided print cards (see `AGENTS.md`, Configuration). It replaces the Rust `sharadox-brand-generator`, file for
file the same output.

## Install

In a brand library (`<brand>-brand-web-library`):

```sh
pnpm add -D @sharadox/brand-generator-web-library
```

```jsonc
// package.json
{ "scripts": { "brand-generate": "brand-generate" } }
```

```js
// prettier.config.mjs: SVGs are formatted as HTML
import { configuration } from "@sharadox/prettier-configuration-web-library/configuration";
export default { ...configuration, overrides: [{ files: "*.svg", options: { parser: "html" } }] };
```

`.prettierignore` holds `source/generator/input/` (the hand-drawn inputs stay as they were drawn).

Running it needs Inkscape 1.4 (PNG export), ImageMagick 7 (`magick`, favicons), Node.js, the brand's own Prettier
(`pnpm install` in the brand) and the configured fonts (Geist and Geist Mono for Sharadox, in `/usr/share/fonts/OTF`;
`FONTS=<folder>` points elsewhere).

## Use

```sh
pnpm brand-generate                               # everything: SVGs, PDFs, texts, components, PNGs, favicons, checksums
pnpm brand-generate --no-image                    # no PNGs (fast; the next full run exports them again)
pnpm brand-generate --no-component                # no index.tsx
pnpm brand-generate --workers 4 <brand folder>    # parallel Inkscape exports, another folder
```

The inputs are in `source/generator/input/` (`index.json`, the configuration, then one folder per input, as
`AGENTS.md` describes); the assets are written to `source/<item>/…`. A run deletes and rebuilds the folders it owns,
reuses every PNG whose `inkscape.svg` did not change (an image cache in `~/.cache/brand-generator-web-library/`), and
ends by writing `source/generator/checksum.txt`: the SHA-256 of every generated file, which a test in the brand
library checks on every commit. Output is deterministic.

## API

| Import                      | Export                                                                                         | Description                                                                                                                   |
| --------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| bin                         | `brand-generate [--no-image] [--no-component] [--workers <n>] [<dir>]`                         | Generates the brand library in the current (or given) folder                                                                  |
| `…/brand-generate`          | `generateBrand({ repository, images?, components?, workers?, cache?, run?, log? })`            | The same from code                                                                                                            |
| `…/brand-check`             | `checkBrand(repository)`, `writeChecksums(repository, folders)`, `CHECKSUM_FILE`               | Compares the generated files with `source/generator/checksum.txt`: `{ missing, changed, unlisted }`, all empty when untouched |
| `…/component-write`         | `componentName(folder)`, `writeComponent(folder, svg)`, `writeComponents(repository, folders)` | The React component of an `index.svg`: `IconRoundedInheritBrand` for `source/icon/rounded/inherit/brand/`                     |
| `…/configuration-read`      | `readConfiguration(value)`                                                                     | Checks a brand configuration (every key and name) and returns it typed (`configuration/type`: `Configuration`)                |
| `…/configuration-merge`     | `mergeConfiguration(base, patch)`                                                              | JSON Merge Patch (RFC 7386): one brand's configuration as another plus what differs                                           |
| `…/brand-design`            | `BrandDesign`                                                                                  | A configuration's color styles, palettes, canvases and corner radii                                                           |
| `…/pdf-write`               | `writePdf(svg, options)`                                                                       | A production SVG on a print canvas as PDF/X-1a:2001 in CMYK (bleed, trim box, output intent)                                  |
| `…/qr-code-encode`          | `encodeQrCode(content, level, version?)`                                                       | A QR code, module for module as the Rust crate `qrcode` 0.15 (`qr-code-*` folders hold its steps)                             |
| `…/text-font`               | `TextFont`, `FONT_SIZE`, `BASELINE`, `LINE_HEIGHT`, `LINE_INSET`                               | A font's shaping (HarfBuzz) and outlines (opentype.js) on the 32-unit text grid                                               |
| `…/xml-read`, `…/xml-write` | `readXml(text)`, `writeXml(node)`                                                              | The small XML reader and writer the generator uses                                                                            |

Every step of a run is its own module (`icon-generate`, `background-generate`, `text-generate`, `logotype-generate`,
`label-generate`, `asset-compose`, `production-convert`, `image-export`, `svg-format`…), exported for brands and tools
that need one piece; `AGENTS.md` documents how they fit, the inputs, every configuration key and the output formats.

### Components

Every `index.svg` gets an `index.tsx` beside it:

```tsx
import { IconRoundedInheritBrand } from "@sharadox/sharadox-brand-web-library/icon/rounded/inherit/brand";

<IconRoundedInheritBrand label="Sharadox" className={styles.icon} />; // role="img", aria-label="Sharadox"
<IconRoundedInheritBrand />; // aria-hidden: a link or text around it names it
```

The drawing is inline SVG; other SVG properties go to the `<svg>`. An `inherit` asset (light and dark colors) draws
its colors with CSS `light-dark()`, so it follows the `color-scheme` where it is drawn (a page with
`color-scheme: light dark` follows the system, as the file does).

## Develop

`pnpm verify` runs formatting, lint, type check, unit tests with 100% coverage and the build. The tests need no
Inkscape: image exports are recorded, and the fonts they use are fixtures. Branches follow `<feature>.development` →
`development` → `index`; releases are `v<version>` tags on `index`.

## License

Sharadox Open Source License (Licença de Código Aberto Sharadox). See [LICENSE.md](LICENSE.md): the Portuguese text is
the binding one, the English translation is for convenience. The Geist font in `source/text-font/test-fixture/` is under
the SIL Open Font License 1.1 (its `LICENSE.txt` beside it).
