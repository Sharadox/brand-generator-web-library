/** How a brand library is generated. */
export interface BrandGenerateOptions {
  /** The brand repository (its `source/generator/input/` holds the inputs; `source/` receives the assets). */
  repository: string;
  /** Export the PNGs and favicons (default true; false: SVGs, PDFs and texts only, much faster). */
  images?: boolean;
  /** Parallel Inkscape exports (default: the processors minus 2, at least 1). */
  workers?: number;
  /** Where the image cache lives (default `$XDG_CACHE_HOME` or `~/.cache`, then `brand-generator-web-library/image-cache/<package name without its scope>`); on the same file system as the brand. */
  cache?: string;
  /** Write a React component beside every `index.svg` (default true). */
  components?: boolean;
  /** Runs Inkscape, ImageMagick and Prettier (default: the real programs). */
  run?: (program: string, parameters: string[], folder?: string) => Promise<unknown>;
  /** Progress messages (default: standard error). */
  log?: (message: string) => void;
}
