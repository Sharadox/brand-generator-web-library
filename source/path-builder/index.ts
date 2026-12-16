import { convertSvgArc } from "@sharadox/brand-generator-web-library/svg-arc-convert";
import type { PathData, PathVerb } from "@sharadox/brand-generator-web-library/path-builder/type";

const f32 = Math.fround;

/**
 * Builds a path in f32 exactly like tiny-skia-path 0.12's `PathBuilder` (with usvg 0.51's `arc_to` extension): the
 * same verbs, the same points, the same implicit move after a close.
 *
 * @example
 * const builder = new PathBuilder();
 * builder.moveTo(0, 0);
 * builder.lineTo(10, 0);
 * builder.close();
 * builder.finish(); // { verbs: ["move", "line", "close"], points: [0, 0, 10, 0] }
 */
export class PathBuilder {
  /** The verbs so far. */
  private readonly verbs: PathVerb[] = [];
  /** The points so far, as x, y pairs, in f32. */
  private readonly points: number[] = [];
  /** The point index of the last move. */
  private lastMoveIndex = 0;
  /** Whether the next segment must start with a move (at the start and after a close). */
  private moveRequired = true;

  /**
   * The path of a rectangle (tiny-skia's `PathBuilder::from_rect`), clockwise from its top left corner.
   *
   * @param left - The left edge (f32).
   * @param top - The top edge (f32).
   * @param right - The right edge (f32).
   * @param bottom - The bottom edge (f32).
   * @returns The closed path.
   * @example
   * PathBuilder.fromRectangle(0, 0, 89, 59).verbs; // ["move", "line", "line", "line", "close"]
   */
  static fromRectangle(left: number, top: number, right: number, bottom: number): PathData {
    return {
      verbs: ["move", "line", "line", "line", "close"],
      points: [left, top, right, top, right, bottom, left, bottom],
    };
  }

  /**
   * Starts a new contour, or moves the previous move when nothing was drawn since.
   *
   * @param x - The x coordinate (rounded to f32).
   * @param y - The y coordinate (rounded to f32).
   * @example
   * builder.moveTo(1, 2);
   */
  moveTo(x: number, y: number): void {
    if (this.verbs.at(-1) === "move") {
      this.points[this.points.length - 2] = f32(x);
      this.points[this.points.length - 1] = f32(y);
    } else {
      this.lastMoveIndex = this.points.length / 2;
      this.moveRequired = false;
      this.verbs.push("move");
      this.points.push(f32(x), f32(y));
    }
  }

  /**
   * Draws a line to a point.
   *
   * @param x - The x coordinate (rounded to f32).
   * @param y - The y coordinate (rounded to f32).
   * @example
   * builder.lineTo(3, 4);
   */
  lineTo(x: number, y: number): void {
    this.injectMove();
    this.verbs.push("line");
    this.points.push(f32(x), f32(y));
  }

  /**
   * Draws a quadratic curve.
   *
   * @param x1 - The control point's x coordinate.
   * @param y1 - The control point's y coordinate.
   * @param x - The end point's x coordinate.
   * @param y - The end point's y coordinate.
   * @example
   * builder.quadraticTo(1, 1, 2, 0);
   */
  quadraticTo(x1: number, y1: number, x: number, y: number): void {
    this.injectMove();
    this.verbs.push("quadratic");
    this.points.push(f32(x1), f32(y1), f32(x), f32(y));
  }

  /**
   * Draws a cubic curve.
   *
   * @param x1 - The first control point's x coordinate.
   * @param y1 - The first control point's y coordinate.
   * @param x2 - The second control point's x coordinate.
   * @param y2 - The second control point's y coordinate.
   * @param x - The end point's x coordinate.
   * @param y - The end point's y coordinate.
   * @example
   * builder.cubicTo(1, 1, 2, 1, 3, 0);
   */
  cubicTo(x1: number, y1: number, x2: number, y2: number, x: number, y: number): void {
    this.injectMove();
    this.verbs.push("cubic");
    this.points.push(f32(x1), f32(y1), f32(x2), f32(y2), f32(x), f32(y));
  }

  /**
   * Closes the contour (never twice in a row, nor before anything was drawn).
   *
   * @example
   * builder.close();
   */
  close(): void {
    if (this.verbs.length > 0 && this.verbs.at(-1) !== "close") {
      this.verbs.push("close");
    }
    this.moveRequired = true;
  }

  /**
   * Draws an SVG arc from the last point (usvg's `PathBuilderExt::arc_to`): kurbo's curves in f64 from the f32 last
   * point, or a line when the arc is straight; nothing without a last point.
   *
   * @param radiusX - The horizontal radius (f32).
   * @param radiusY - The vertical radius (f32).
   * @param xRotation - The ellipse's rotation, in degrees (f32).
   * @param largeArc - Whether the arc takes the long way.
   * @param sweep - Whether the arc turns clockwise.
   * @param x - The end point's x coordinate (f32).
   * @param y - The end point's y coordinate (f32).
   * @example
   * builder.arcTo(1.5, 1.5, 0, false, true, 3, 1.5);
   */
  arcTo(
    radiusX: number,
    radiusY: number,
    xRotation: number,
    largeArc: boolean,
    sweep: boolean,
    x: number,
    y: number,
  ): void {
    if (this.points.length === 0) {
      return;
    }
    const curves = convertSvgArc({
      fromX: this.points[this.points.length - 2]!,
      fromY: this.points[this.points.length - 1]!,
      toX: x,
      toY: y,
      radiusX,
      radiusY,
      xRotation: xRotation * (Math.PI / 180),
      largeArc,
      sweep,
    });
    if (curves === undefined) {
      this.lineTo(x, y);
      return;
    }
    for (const curve of curves) {
      this.cubicTo(curve.x1, curve.y1, curve.x2, curve.y2, curve.x, curve.y);
    }
  }

  /**
   * The path, or `undefined` when it has nothing to draw (no verbs, a single move) or its bounds are not finite.
   *
   * @returns The finished path.
   * @example
   * builder.finish();
   */
  finish(): PathData | undefined {
    if (this.verbs.length <= 1) {
      return undefined;
    }
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (let index = 0; index < this.points.length; index += 2) {
      const x = this.points[index]!;
      const y = this.points[index + 1]!;
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        return undefined;
      }
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    if (!Number.isFinite(f32(right - left)) || !Number.isFinite(f32(bottom - top))) {
      return undefined;
    }
    return { verbs: [...this.verbs], points: [...this.points] };
  }

  /** Starts a contour at the last move's point when the next segment needs one. */
  private injectMove(): void {
    if (this.moveRequired) {
      const index = this.lastMoveIndex * 2;
      this.moveTo(this.points[index] ?? 0, this.points[index + 1] ?? 0);
    }
  }
}
