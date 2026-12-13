import { expect, test } from "vitest";
import { convertSvgArc } from "@sharadox/brand-generator-web-library/svg-arc-convert";

// The expected curves are kurbo 0.13.1's own (`Arc::from_svg_arc`, then `to_cubic_beziers(0.1, …)`), run natively.

test("converts a quarter circle into one curve", () => {
  const curves = convertSvgArc({
    fromX: 1,
    fromY: 0,
    toX: 0,
    toY: 1,
    radiusX: 1,
    radiusY: 1,
    xRotation: 0,
    largeArc: false,
    sweep: true,
  });
  expect(curves).toEqual([
    {
      x1: 1,
      y1: 5.522847498307933e-1,
      x2: 5.522847498307935e-1,
      y2: 9.999999999999999e-1,
      x: 6.123233995736766e-17,
      y: 1,
    },
  ]);
});

test("scales radii too small to reach the end, both ways round", () => {
  const arc = { fromX: 0, fromY: 0, toX: 10, toY: 0, radiusX: 1, radiusY: 1, xRotation: 0 };
  expect(convertSvgArc({ ...arc, largeArc: false, sweep: true })).toEqual([
    {
      x1: -8.881784197001252e-16,
      y1: -2.761423749153966,
      x2: 2.2385762508460325,
      y2: -4.999999999999999,
      x: 4.999999999999999,
      y: -5,
    },
    {
      x1: 7.761423749153966,
      y1: -5.000000000000001,
      x2: 10,
      y2: -2.761423749153968,
      x: 10,
      y: -1.2246467991473533e-15,
    },
  ]);
  expect(convertSvgArc({ ...arc, largeArc: true, sweep: false })).toEqual([
    { x1: 8.881784197001252e-16, y1: 2.761423749153967, x2: 2.238576250846034, y2: 5, x: 5, y: 5 },
    { x1: 7.761423749153967, y1: 5, x2: 10, y2: 2.7614237491539666, x: 10, y: 0 },
  ]);
});

test("goes the long way round against the sweep", () => {
  const curves = convertSvgArc({
    fromX: 1,
    fromY: 0,
    toX: 0,
    toY: 1,
    radiusX: 1,
    radiusY: 1,
    xRotation: 0,
    largeArc: true,
    sweep: false,
  });
  expect(curves).toEqual([
    { x1: 1, y1: -5.522847498307933e-1, x2: 5.522847498307935e-1, y2: -1, x: 6.123233995736766e-17, y: -1 },
    { x1: -5.522847498307932e-1, y1: -1, x2: -1, y2: -5.522847498307935e-1, x: -1, y: -1.2246467991473532e-16 },
    {
      x1: -1,
      y1: 5.522847498307932e-1,
      x2: -5.522847498307936e-1,
      y2: 9.999999999999999e-1,
      x: -1.8369701987210297e-16,
      y: 1,
    },
  ]);
});

test("converts a rotated ellipse arc", () => {
  const curves = convertSvgArc({
    fromX: 0,
    fromY: 0,
    toX: 4,
    toY: 2,
    radiusX: 3,
    radiusY: 2,
    xRotation: 0.5235987755982988,
    largeArc: false,
    sweep: false,
  });
  expect(curves).toEqual([
    {
      x1: 3.453395295894368e-1,
      y1: 6.505327737345543e-1,
      x2: 9.800440435966857e-1,
      y2: 1.241244514939607,
      x: 1.7442391245851216,
      y: 1.623342055433825,
    },
    { x1: 2.5084342055735576, y1: 2.005439595928043, x2: 3.329274416050614, y2: 2.1425002169651424, x: 4, y: 2 },
  ]);
});

test("gives no curves for straight arcs", () => {
  const arc = { xRotation: 0, largeArc: false, sweep: true };
  expect(convertSvgArc({ ...arc, fromX: 0, fromY: 0, toX: 5, toY: 5, radiusX: 0.000001, radiusY: 1 })).toBeUndefined();
  expect(convertSvgArc({ ...arc, fromX: 0, fromY: 0, toX: 5, toY: 5, radiusX: 1, radiusY: -0.000001 })).toBeUndefined();
  expect(convertSvgArc({ ...arc, fromX: 3, fromY: 3, toX: 3, toY: 3, radiusX: 1, radiusY: 1 })).toBeUndefined();
});
