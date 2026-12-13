import type { PathData } from "@sharadox/brand-generator-web-library/path-builder/type";
import type { Transform } from "@sharadox/brand-generator-web-library/transform/type";

/** A gradient stop: its offset (0 to 1, never below the one before), color and opacity. */
export interface ShapeGradientStop {
  offset: number;
  rgb: [number, number, number];
  opacity: number;
}

/** A linear gradient in the shape's own coordinates: its line (x1, y1, x2, y2), padded beyond, and its stops. */
export interface ShapeGradient {
  line: [number, number, number, number];
  stops: ShapeGradientStop[];
}

/** A plain color paint and its opacity (f32, from 0 to 1); a gradient paint has its first stop's color too. */
export interface ShapePaint {
  /** The red, green and blue channels, from 0 to 255. */
  rgb: [number, number, number];
  opacity: number;
  gradient?: ShapeGradient;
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

/** A raster image of an SVG: its address, its box, and how it fits the box (`preserveAspectRatio`). */
export interface ShapeImage {
  /** From the image's coordinates to the SVG's viewport (f32). */
  transform: Transform;
  image: {
    href: string;
    x: number;
    y: number;
    width: number;
    height: number;
    /** `none` or `x(Min|Mid|Max)Y(Min|Mid|Max)`. */
    align: string;
    /** Whether the image covers the box (cut to it) instead of fitting in it. */
    slice: boolean;
  };
}
