# @sharadox/brand-generator-web-library

Generates a brand's whole asset library from its hand-drawn inputs and a design configuration: the icon, backgrounds,
names, descriptions, the email address with labeled QR codes, logotypes, every character, compositions on canvases
(padded, square, landscape, portrait) and print-ready business cards. Every variant gets its own folder with an
Inkscape SVG (`inkscape.svg`), a production SVG (`index.svg`), PNGs, favicons, PDF/X-1a print files and a React
component (`index.tsx`). Brand-agnostic: each brand brings its own colors, color styles, corner styles, typefaces,
weights, canvases, phrases, logotype placings and exports, and optionally gradient colors, photo backgrounds,
multi-line phrases, several logotypes (each optionally cut into its icon and phrase parts, for two links) and two-sided print cards (see `AGENTS.md`, Configuration). It replaces the Rust `sharadox-brand-generator`, file for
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

## Serve a brand's assets on a site

A site serves the brand assets it uses as plain static files at `<domain>/source/<generated path>` (the same path as
in the brand package: `distribution/<path>`, exported as `<package>/source/<path>`), never as pages. The
`brand-asset-copy` command copies them from the installed brand library into the site's `public/source/`, from a
`brand-asset.json` at the site's root:

```json
{
  "package": "@sharadox/sharadox-brand-web-library",
  "all": false,
  "files": [
    "icon/rounded/black/brand/add/background/square/black/background/192x192.png",
    "icon/rounded/black/brand/add/background/square/black/background/512x512.png"
  ]
}
```

- `files`: the generated paths the site uses (application icons, logo files, share images, email logos). This is the
  default and the owner's decision: each site serves only what it uses.
- `all`: the one-line switch to serve every asset file of the package (SVG, PNG, ICO, PDF, TXT; never code, never the
  editable `inkscape.svg`). **Leave it `false`:** for Sharadox that is about 134 MB, stored again by every Vercel
  deployment (against Vercel's Deployment Storage limits and price), so turning it on needs the owner's yes first.

A listed file the package doesn't have, an unsafe path (absolute, `..`, backslashes), an unknown key or a brand package
that isn't installed fails the command, so a site never deploys without a file it links to.

Wire it into the site's install, so every install (local, continuous integration, Vercel) has the files, also when
Turborepo replays a cached build:

```jsonc
// package.json
{
  "devDependencies": { "@sharadox/brand-generator-web-library": "…" },
  "scripts": { "prepare": "turborepo-configuration next-js-application && brand-asset-copy && (husky || true)" },
}
```

The copies are build output, not source: the site's `.gitignore` ignores `public/source/` except its own folders
(`/public/source/*`, then `!/public/source/photo/` and so on). Files dropped from the list stay in a local
`public/source/` until it is deleted; fresh installs never have them.

## API

| Import                      | Export                                                                                                                                    | Description                                                                                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| bin                         | `brand-generate [--no-image] [--no-component] [--workers <n>] [<dir>]`                                                                    | Generates the brand library in the current (or given) folder                                                                   |
| bin                         | `brand-asset-copy [<site folder>]`                                                                                                        | Copies the brand assets listed in the site's `brand-asset.json` into its `public/source/`                                      |
| `…/brand-asset-copy`        | `copyBrandAssets({ root, configuration? })`, `readBrandAssetConfiguration(value)`, `BrandAssetError`, `BRAND_ASSET_FILE`, `SERVED_FOLDER` | The same from code: `{ source, files }`                                                                                        |
| `…/brand-generate`          | `generateBrand({ repository, images?, components?, workers?, cache?, run?, log? })`                                                       | The same from code                                                                                                             |
| `…/brand-check`             | `checkBrand(repository)`, `writeChecksums(repository, folders)`, `CHECKSUM_FILE`                                                          | Compares the generated files with `source/generator/checksum.txt`: `{ missing, changed, unlisted }`, all empty when untouched  |
| `…/component-write`         | `componentName(folder)`, `writeComponent(folder, svg)`, `writeComponents(repository, folders)`                                            | The React component of an `index.svg`: `IconRoundedInheritBrand` for `source/icon/rounded/inherit/brand/`                      |
| `…/configuration-read`      | `readConfiguration(value)`                                                                                                                | Checks a brand configuration (every key and name) and returns it typed (`configuration/type`: `Configuration`)                 |
| `…/configuration-merge`     | `mergeConfiguration(base, patch)`                                                                                                         | JSON Merge Patch (RFC 7386): one brand's configuration as another plus what differs                                            |
| `…/brand-design`            | `BrandDesign`                                                                                                                             | A configuration's color styles, palettes, canvases and corner radii                                                            |
| `…/pdf-write`               | `writePdf(svg, options)`                                                                                                                  | A production SVG on a print canvas as PDF/X-1a:2001 in CMYK (bleed, trim box, output intent)                                   |
| `…/qr-code-encode`          | `encodeQrCode(content, level, version?)`                                                                                                  | A QR code, module for module as the Rust crate `qrcode` 0.15 (`qr-code-*` folders hold its steps)                              |
| `…/text-font`               | `TextFont`, `FONT_SIZE`, `BASELINE`, `LINE_HEIGHT`, `LINE_INSET`                                                                          | A font's shaping (HarfBuzz) and outlines (opentype.js) on the 32-unit text grid                                                |
| `…/text-write`              | `characterFolder(character)`, `characterLabel(character)`, `NAMED_CHARACTERS`                                                             | A character's folder: a letter's lowercase plus its casing, a digit itself, the others named (`.` `full-stop`, `/` `solidus`…) |
| `…/xml-read`, `…/xml-write` | `readXml(text)`, `writeXml(node)`                                                                                                         | The small XML reader and writer the generator uses                                                                             |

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
