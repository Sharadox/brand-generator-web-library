import type { PathData } from "@sharadox/brand-generator-web-library/path-builder/type";
import type { Transform } from "@sharadox/brand-generator-web-library/transform/type";

/** A plain color paint and its opacity (f32, from 0 to 1). */
export interface ShapePaint {
  /** The red, green and blue channels, from 0 to 255. */
  rgb: [number, number, number];
  opacity: number;
}

/** How a shape is filled. */
export interface ShapeFill extends ShapePaint {
  rule: "nonzero" | "evenodd";
}

/** How a shape is stroked (lengths in f32). */
export interface ShapeStroke extends ShapePaint {
  width: number;
  lineCap: "butt" | "round" | "square";
  lineJoin: "miter" | "miter-clip" | "round" | "bevel";
  miterLimit: number;
  /** The dash lengths (an even count), when the stroke is dashed. */
  dashArray?: number[];
  dashOffset: number;
}

/** A visible path of an SVG, as usvg 0.51 resolves it. */
export interface Shape {
  /** The path, in its own coordinates. */
  path: PathData;
  /** From the path's coordinates to the SVG's viewport (f32). */
  transform: Transform;
  fill?: ShapeFill;
  stroke?: ShapeStroke;
}
