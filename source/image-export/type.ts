/** One PNG to export: its size, and whether it is the main one (`index.png`; the others `<width>x<height>.png`). */
export interface Image {
  width: number;
  height: number;
  index: boolean;
}

/** The images of one folder, exported from its `inkscape.svg`, and the sizes packed into `favicon.ico`. */
export interface ImageJob {
  folder: string;
  images: Image[];
  favicon: number[];
}
