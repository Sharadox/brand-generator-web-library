# @sharadox/brand-generator-web-library

Generates a brand's asset library (icons, logotypes, names, backgrounds, QR codes, print cards) from hand-drawn inputs and a design configuration.

Built from `template-web-library`: TypeScript in `source/`, one thing per folder, imports by package name, versions from 0.1.0, released by tagging `v<version>` on `index`.

## QR codes

`@sharadox/brand-generator-web-library/qr-code-encode` encodes text (UTF-8) in a normal QR code (versions 1 to 40),
module for module as the Rust crate `qrcode` 0.15.0 does (the same segments and modes, error correction, mask and
format and version information), checked against the crate on every case in
`source/qr-code-encode/test-fixture/reference.json`.

```ts
import { encodeQrCode } from "@sharadox/brand-generator-web-library/qr-code-encode";

// The smallest version that fits, like QrCode::with_error_correction_level(content, level).
const { version } = encodeQrCode("https://sharadox.com", "L"); // 2
// A given version, like QrCode::with_version(content, Version::Normal(version), level).
const { width, dark } = encodeQrCode("mailto:contact@sharadox.com", "L", version);
dark[row * width + column]; // true when that module is dark
```

- `encodeQrCode(content: string, level: QrErrorCorrection, version?: number): QrCode`, where
  `QrErrorCorrection = "L" | "M" | "Q" | "H"` and `QrCode = { version: number; width: number; dark: boolean[] }` (row
  by row from the top left). It throws an `Error` when the version is not a whole number from 1 to 40 or the content
  does not fit.
- Its steps, each usable alone: `encodeQrCodeData` (`qr-code-data-encode`: segments, terminator and padding, version
  choice), `addQrCodeErrorCorrection` (`qr-code-error-correction-add`: Reed-Solomon blocks, interleaved),
  `drawQrCodeMatrix` (`qr-code-matrix-draw`: patterns, data placement, best mask) and `getQrCodeBlockLayout`
  (`qr-code-block-layout`: the block table).
