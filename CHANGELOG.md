# Changelog

What changed in each version of `@sharadox/brand-generator-web-library`, newest first.

## 0.4.1

Documentation from its JSDoc: documentation.json, llms.txt and a short README, written by documentation-generate; a shorter agent guide.

## 0.4.0

A brand can draw more icons with its icon's settings (icon.folders), each from its own input: a product's app icon, such as calendar/icon.

## 0.3.1

Draws the solidus (/): its character folder is `solidus`, for lockups like "Micael Pires / Account".

## 0.3.0

A logotype's `parts` option (default off): its icon and its phrase as two SVGs and components, cut at the icon's edge (the icon's part exactly its square, so at a whole-pixel height the phrase's part starts on a pixel), which side by side draw exactly the logotype, pixel for pixel, so a site can make each its own link.

## 0.2.2

The lockfile takes cross-spawn 7.1.2 and minimatch 11.0.13, past their security advisories.

## 0.2.1

`&` and `<` in the editable text of `inkscape.svg` are escaped (an `&` made the file invalid XML, and Inkscape dropped
it from the PNGs).

## 0.2.0

Options for brands beyond Sharadox's look, every one off by default (Sharadox's and Micael Pires's assets are byte for
byte the same): gradient palettes (`<defs>`, light/dark, print shadings), italic typefaces, rounded canvases, the icon
in several palettes, photo backgrounds with overlays (print from a CMYK JPEG), letter spacing, multi-line phrases with
a style per line, several logotypes (own folder, phrase palette and scale, placed by the icon's size), and two-sided
print cards. Digit characters get folders (`5/…`, components `Digit5…`), and `&`, `·` and `+` named ones.

## 0.1.0

The first version: the brand generator in TypeScript, replacing the Rust `sharadox-brand-generator` with byte-identical
output (every SVG, PNG, ICO, PDF and TXT of Sharadox and Micael Pires). The `brand-generate` command and
`generateBrand` build a brand library's assets from its inputs and configuration, and now also write a React component
beside every `index.svg` and a checksum list (`source/generator/checksum.txt`) that `checkBrand` checks. Every step is
its own export: configuration reading and merging, the assets, QR codes (as the `qrcode` crate), PDF/X-1a print files,
text shaping and outlines, Inkscape and ImageMagick export, Prettier formatting. The
`brand-asset-copy` command and `copyBrandAssets` copy the brand assets a site uses (its `brand-asset.json`) into its
`public/source/`, so it serves them at `<domain>/source/<generated path>`; `all` serves every asset, about 134 MB per
Vercel deployment for Sharadox, only with the owner's yes.
