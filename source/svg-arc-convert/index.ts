import { arcTangent2, cosine, sine, tangent } from "@sharadox/brand-generator-web-library/correctly-rounded-math";
import type { CubicCurve, SvgArc } from "@sharadox/brand-generator-web-library/svg-arc-convert/type";

/** The tolerance usvg and svgtypes give kurbo when they turn an arc into curves. */
const TOLERANCE = 0.1;

/**
 * Converts an SVG elliptical arc into cubic Bézier curves exactly like kurbo 0.13 (`Arc::from_svg_arc`, then
 * `to_cubic_beziers(0.1, …)`), in f64, with correctly rounded sines, cosines, tangents and arc tangents (as glibc
 * gives them to Rust; V8's differ in the last bit). The subdivision count's `powf` stays V8's: it only decides a
 * rounded-up count, and is replaced by the minimum for radii below 367.
 *
 * @param arc - The arc, from its start point to its end point.
 * @returns The curves (each its two control points and its end point), or `undefined` when the arc is a straight
 * line (a radius of nearly zero, or the same start and end).
 * @example
 * convertSvgArc({ fromX: 1, fromY: 0, toX: 0, toY: 1, radiusX: 1, radiusY: 1, xRotation: 0, largeArc: false, sweep: true });
 * // one curve: [{ x1: 1, y1: 0.5522847…, x2: 0.5522847…, y2: 1, x: 0…, y: 1 }]
 */
export function convertSvgArc(arc: SvgArc): CubicCurve[] | undefined {
  if (
    Math.abs(arc.radiusX) <= 1e-5 ||
    Math.abs(arc.radiusY) <= 1e-5 ||
    (arc.fromX === arc.toX && arc.fromY === arc.toY)
  ) {
    return undefined;
  }

  let radiusX = Math.abs(arc.radiusX);
  let radiusY = Math.abs(arc.radiusY);

  const rotation = arc.xRotation % (2 * Math.PI);
  const sinPhi = sine(rotation);
  const cosPhi = cosine(rotation);
  const halfDifferenceX = (arc.fromX - arc.toX) * 0.5;
  const halfDifferenceY = (arc.fromY - arc.toY) * 0.5;
  const halfSumX = (arc.fromX + arc.toX) * 0.5;
  const halfSumY = (arc.fromY + arc.toY) * 0.5;

  const pointX = cosPhi * halfDifferenceX + sinPhi * halfDifferenceY;
  const pointY = -sinPhi * halfDifferenceX + cosPhi * halfDifferenceY;

  const radiusFactor = (pointX * pointX) / (radiusX * radiusX) + (pointY * pointY) / (radiusY * radiusY);
  if (radiusFactor > 1) {
    const scale = Math.sqrt(radiusFactor);
    radiusX *= scale;
    radiusY *= scale;
  }

  const radiusProduct = radiusX * radiusY;
  const radiusXPointY = radiusX * pointY;
  const radiusYPointX = radiusY * pointX;
  const sumOfSquares = radiusXPointY * radiusXPointY + radiusYPointX * radiusYPointX;

  const sign = arc.largeArc === arc.sweep ? -1 : 1;
  const coefficient = sign * Math.sqrt(Math.abs((radiusProduct * radiusProduct - sumOfSquares) / sumOfSquares));
  const transformedCenterX = (coefficient * radiusXPointY) / radiusY;
  const transformedCenterY = (-coefficient * radiusYPointX) / radiusX;

  const centerX = cosPhi * transformedCenterX - sinPhi * transformedCenterY + halfSumX;
  const centerY = sinPhi * transformedCenterX + cosPhi * transformedCenterY + halfSumY;

  const startAngle = arcTangent2((pointY - transformedCenterY) / radiusY, (pointX - transformedCenterX) / radiusX);
  const endAngle = arcTangent2((-pointY - transformedCenterY) / radiusY, (-pointX - transformedCenterX) / radiusX);

  let sweepAngle = (endAngle - startAngle) % (2 * Math.PI);
  if (arc.sweep && sweepAngle < 0) {
    sweepAngle += 2 * Math.PI;
  } else if (!arc.sweep && sweepAngle > 0) {
    sweepAngle -= 2 * Math.PI;
  }

  return appendCurves(centerX, centerY, radiusX, radiusY, startAngle, sweepAngle, arc.xRotation);
}

/** kurbo's `Arc::append_iter`: the curves of an arc around its center. */
function appendCurves(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
  startAngle: number,
  sweepAngle: number,
  xRotation: number,
): CubicCurve[] {
  // Rust's `signum`: 1 for +0, -1 for -0.
  const sign = sweepAngle > 0 || Object.is(sweepAngle, 0) ? 1 : -1;
  const scaledError = Math.max(radiusX, radiusY) / TOLERANCE;
  const errorCount = Math.max(Math.pow(1.1163 * scaledError, 1 / 6), 3.999_999);
  const count = Math.ceil(errorCount * Math.abs(sweepAngle) * (1 / (2 * Math.PI)));
  const angleStep = sweepAngle / count;
  const armLength = (4 / 3) * tangent(Math.abs(0.25 * angleStep)) * sign;

  let angle = startAngle;
  let start = sampleEllipse(radiusX, radiusY, xRotation, angle);
  const curves: CubicCurve[] = [];
  for (let index = 0; index < count; index += 1) {
    const nextAngle = angle + angleStep;
    const startTangent = sampleEllipse(radiusX, radiusY, xRotation, angle + Math.PI / 2);
    const end = sampleEllipse(radiusX, radiusY, xRotation, nextAngle);
    const endTangent = sampleEllipse(radiusX, radiusY, xRotation, nextAngle + Math.PI / 2);
    curves.push({
      x1: centerX + (start[0] + armLength * startTangent[0]),
      y1: centerY + (start[1] + armLength * startTangent[1]),
      x2: centerX + (end[0] - armLength * endTangent[0]),
      y2: centerY + (end[1] - armLength * endTangent[1]),
      x: centerX + end[0],
      y: centerY + end[1],
    });
    angle = nextAngle;
    start = end;
  }
  return curves;
}

/** kurbo's `sample_ellipse`: the point of an ellipse at an angle, rotated. */
function sampleEllipse(radiusX: number, radiusY: number, xRotation: number, angle: number): [number, number] {
  const u = radiusX * cosine(angle);
  const v = radiusY * sine(angle);
  const sin = sine(xRotation);
  const cos = cosine(xRotation);
  return [u * cos - v * sin, u * sin + v * cos];
}
