Generates a brand's whole asset library from its hand-drawn inputs and a design configuration: the icon, backgrounds,
names, descriptions, the email address with labeled QR codes, logotypes, every character, compositions on canvases
(padded, square, landscape, portrait) and print-ready business cards. Every variant gets its own folder with an
Inkscape SVG (`inkscape.svg`), a production SVG (`index.svg`), PNGs, favicons, PDF/X-1a print files and a React
component (`index.tsx`). Brand-agnostic: each brand brings its own colors, color styles, corner styles, typefaces,
weights, canvases, phrases, logotype placings and exports, and optionally gradient colors, photo backgrounds,
multi-line phrases, several logotypes (each optionally cut into its icon and phrase parts, for two links) and two-sided print cards (see `AGENTS.md`, Configuration). It replaces the Rust `sharadox-brand-generator`, file for
file the same output.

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
