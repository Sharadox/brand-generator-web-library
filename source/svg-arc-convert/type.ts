/** An SVG elliptical arc (the `A` path command), in f64. */
export interface SvgArc {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  radiusX: number;
  radiusY: number;
  /** The ellipse's rotation, in radians. */
  xRotation: number;
  largeArc: boolean;
  sweep: boolean;
}

/** A cubic Bézier curve from the current point: its two control points and its end point. */
export interface CubicCurve {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x: number;
  y: number;
}
