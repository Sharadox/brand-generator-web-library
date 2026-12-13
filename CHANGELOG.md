# Changelog

What changed in each version of `@sharadox/brand-generator-web-library`, newest first.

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
