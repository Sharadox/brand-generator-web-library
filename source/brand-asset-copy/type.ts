/** A site's `brand-asset.json`: which brand assets it serves at `<domain>/source/<generated path>`. */
export interface BrandAssetConfiguration {
  /** The brand library's package name, for example `@sharadox/sharadox-brand-web-library`. */
  package: string;
  /**
   * `false` (the default, the owner's decision): only `files`. `true`: every asset file of the package, about 134 MB
   * for Sharadox's set, stored again by every Vercel deployment; needs the owner's yes before anyone turns it on.
   */
  all?: boolean;
  /** Generated paths, as in the package's `distribution/<path>` (exported as `<package>/source/<path>`). */
  files?: string[];
}

/** Where to copy from and to. */
export interface BrandAssetCopyOptions {
  /** The site's folder, holding `brand-asset.json`, its `package.json` and `public/`. */
  root: string;
  /** The configuration; read from `<root>/brand-asset.json` when left out. */
  configuration?: BrandAssetConfiguration;
}

/** What was copied. */
export interface BrandAssetCopyResult {
  /** The brand package's `distribution/` folder. */
  source: string;
  /** The generated paths copied into `public/source/`. */
  files: string[];
}
