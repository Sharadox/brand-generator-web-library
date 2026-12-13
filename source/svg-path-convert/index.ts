import { PathBuilder } from "@sharadox/brand-generator-web-library/path-builder";
import type { PathData } from "@sharadox/brand-generator-web-library/path-builder/type";
import { convertSvgArc } from "@sharadox/brand-generator-web-library/svg-arc-convert";
import type { PathSegment, SimpleSegment } from "@sharadox/brand-generator-web-library/svg-path-convert/type";

/**
 * Converts SVG path data (a `d` attribute) into a path exactly like usvg 0.51 (svgtypes 0.16's
 * `SimplifyingPathParser` in f64: absolute coordinates, arcs as kurbo curves, smooth curves and horizontal and
 * vertical lines resolved; then tiny-skia's `PathBuilder` in f32). Parsing stops at the first error, keeping what came
 * before it.
 *
 * @param data - The path data.
 * @returns The path, or `undefined` when it draws nothing.
 * @example
 * convertSvgPath("M 0 0 L 10 0 Z"); // { verbs: ["move", "line", "close"], points: [0, 0, 10, 0] }
 */
export function convertSvgPath(data: string): PathData | undefined {
  const builder = new PathBuilder();
  for (const segment of simplify(parse(data))) {
    switch (segment.kind) {
      case "move":
        builder.moveTo(segment.values[0]!, segment.values[1]!);
        break;
      case "line":
        builder.lineTo(segment.values[0]!, segment.values[1]!);
        break;
      case "quadratic":
        builder.quadraticTo(segment.values[0]!, segment.values[1]!, segment.values[2]!, segment.values[3]!);
        break;
      case "cubic":
        builder.cubicTo(
          segment.values[0]!,
          segment.values[1]!,
          segment.values[2]!,
          segment.values[3]!,
          segment.values[4]!,
          segment.values[5]!,
        );
        break;
      default:
        builder.close();
    }
  }
  return builder.finish();
}

/** How many numbers each command takes (an arc's two flags included). */
const ARGUMENT_COUNTS: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** svgtypes' `PathParser`: the segments as written, until the first error. */
function parse(data: string): PathSegment[] {
  const stream = new NumberStream(data);
  const segments: PathSegment[] = [];
  let previousCommand: string | undefined;
  for (;;) {
    stream.skipSpaces();
    if (stream.atEnd()) {
      return segments;
    }
    const first = stream.current();
    let command: string;
    let implicitMove = false;
    if (first in ARGUMENT_COUNTS || first.toLowerCase() in ARGUMENT_COUNTS) {
      if (previousCommand === undefined && first !== "M" && first !== "m") {
        return segments;
      }
      command = first;
      stream.advance();
    } else if (previousCommand !== undefined && /[0-9.+-]/.test(first) && !/[Zz]/.test(previousCommand)) {
      implicitMove = previousCommand === "M" || previousCommand === "m";
      command = implicitMove ? (previousCommand === "M" ? "L" : "l") : previousCommand;
    } else {
      return segments;
    }
    const lowerCommand = command.toLowerCase();
    const values: number[] = [];
    for (let index = 0; index < ARGUMENT_COUNTS[lowerCommand]!; index += 1) {
      const value = lowerCommand === "a" && (index === 3 || index === 4) ? stream.flag() : stream.listNumber();
      if (value === undefined) {
        return segments;
      }
      values.push(value);
    }
    segments.push({ command: lowerCommand, absolute: command !== lowerCommand, values });
    previousCommand = implicitMove ? (command === "L" ? "M" : "m") : command;
  }
}

/** svgtypes' `SimplifyingPathParser`: absolute moves, lines, quadratic and cubic curves, and closes. */
function* simplify(segments: PathSegment[]): Generator<SimpleSegment> {
  let moveX = 0;
  let moveY = 0;
  let smoothX = 0;
  let smoothY = 0;
  let lastX = 0;
  let lastY = 0;
  let previous: PathSegment = { command: "m", absolute: true, values: [0, 0] };
  let previousSimple: SimpleSegment | undefined;

  for (const segment of segments) {
    const buffer: SimpleSegment[] = [];
    if (previousSimple?.kind === "close" && segment.command !== "m" && segment.command !== "z") {
      previousSimple = { kind: "move", values: [moveX, moveY] };
      buffer.push(previousSimple);
    }
    const values = [...segment.values];
    const offsetX = segment.absolute ? 0 : lastX;
    const offsetY = segment.absolute ? 0 : lastY;
    let remembered: PathSegment = segment;
    switch (segment.command) {
      case "m": {
        if (!segment.absolute && previousSimple?.kind === "close") {
          values[0] = values[0]! + moveX;
          values[1] = values[1]! + moveY;
        } else if (!segment.absolute) {
          values[0] = values[0]! + lastX;
          values[1] = values[1]! + lastY;
        }
        buffer.push({ kind: "move", values });
        break;
      }
      case "l":
        buffer.push({ kind: "line", values: offset(values, offsetX, offsetY) });
        break;
      case "h":
        buffer.push({ kind: "line", values: [segment.absolute ? values[0]! : values[0]! + lastX, lastY] });
        break;
      case "v":
        buffer.push({ kind: "line", values: [lastX, segment.absolute ? values[0]! : values[0]! + lastY] });
        break;
      case "c": {
        const absolute = offset(values, offsetX, offsetY);
        buffer.push({ kind: "cubic", values: absolute });
        remembered = { command: "c", absolute: true, values: absolute };
        break;
      }
      case "s": {
        const [x1, y1] =
          previous.command === "c"
            ? [previous.values[4]! * 2 - previous.values[2]!, previous.values[5]! * 2 - previous.values[3]!]
            : previous.command === "s"
              ? [previous.values[2]! * 2 - previous.values[0]!, previous.values[3]! * 2 - previous.values[1]!]
              : [lastX, lastY];
        const absolute = offset(values, offsetX, offsetY);
        buffer.push({ kind: "cubic", values: [x1, y1, ...absolute] });
        remembered = { command: "s", absolute: true, values: absolute };
        break;
      }
      case "q": {
        const absolute = offset(values, offsetX, offsetY);
        buffer.push({ kind: "quadratic", values: absolute });
        remembered = { command: "q", absolute: true, values: absolute };
        break;
      }
      case "t": {
        const [x1, y1] =
          previous.command === "q"
            ? [previous.values[2]! * 2 - previous.values[0]!, previous.values[3]! * 2 - previous.values[1]!]
            : previous.command === "t"
              ? [previous.values[0]! * 2 - smoothX, previous.values[1]! * 2 - smoothY]
              : [lastX, lastY];
        smoothX = x1;
        smoothY = y1;
        const absolute = offset(values, offsetX, offsetY);
        buffer.push({ kind: "quadratic", values: [x1, y1, ...absolute] });
        remembered = { command: "t", absolute: true, values: absolute };
        break;
      }
      case "a": {
        const x = values[5]! + offsetX;
        const y = values[6]! + offsetY;
        const curves = convertSvgArc({
          fromX: lastX,
          fromY: lastY,
          toX: x,
          toY: y,
          radiusX: values[0]!,
          radiusY: values[1]!,
          xRotation: values[2]! * (Math.PI / 180),
          largeArc: values[3] === 1,
          sweep: values[4] === 1,
        });
        if (curves === undefined) {
          buffer.push({ kind: "line", values: [x, y] });
        } else {
          for (const curve of curves) {
            buffer.push({ kind: "cubic", values: [curve.x1, curve.y1, curve.x2, curve.y2, curve.x, curve.y] });
          }
        }
        break;
      }
      default:
        if (previousSimple?.kind !== "close") {
          buffer.push({ kind: "close", values: [] });
        }
    }
    previous = remembered;

    const last = buffer.at(-1);
    if (last !== undefined) {
      previousSimple = last;
      if (last.kind === "close") {
        lastX = moveX;
        lastY = moveY;
      } else {
        lastX = last.values.at(-2)!;
        lastY = last.values.at(-1)!;
        if (last.kind === "move") {
          moveX = lastX;
          moveY = lastY;
        }
      }
    }
    yield* buffer;
  }
}

/** Adds the current point to every x, y pair (a relative segment made absolute). */
function offset(values: number[], x: number, y: number): number[] {
  return values.map((value, index) => value + (index % 2 === 0 ? x : y));
}

/** svgtypes' number stream: numbers, list separators and arc flags. */
class NumberStream {
  /** Where the stream is in the text. */
  private position = 0;
  /** The path data. */
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  atEnd(): boolean {
    return this.position >= this.text.length;
  }

  current(): string {
    return this.text[this.position]!;
  }

  advance(): void {
    this.position += 1;
  }

  skipSpaces(): void {
    while (!this.atEnd() && /[ \t\n\r]/.test(this.current())) {
      this.advance();
    }
  }

  /** A number, then the spaces and the comma after it. */
  listNumber(): number | undefined {
    this.skipSpaces();
    // A sign, digits with an optional fraction, then an exponent unless the `e` starts an `em` or `ex` unit (an `e`
    // that ends the text, or that has no digits, makes the number invalid).
    const match = /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]*)(?:[eE](?![mx])[+-]?[0-9]*)?/.exec(
      this.text.slice(this.position),
    );
    const value = match === null ? NaN : Number(match[0]);
    if (!Number.isFinite(value)) {
      return undefined;
    }
    this.position += match![0].length;
    this.skipSpaces();
    if (!this.atEnd() && this.current() === ",") {
      this.advance();
    }
    return value;
  }

  /** An arc flag: a single `0` or `1`, then an optional comma and the spaces after it. */
  flag(): number | undefined {
    this.skipSpaces();
    if (this.atEnd() || (this.current() !== "0" && this.current() !== "1")) {
      return undefined;
    }
    const value = Number(this.current());
    this.advance();
    if (!this.atEnd() && this.current() === ",") {
      this.advance();
    }
    this.skipSpaces();
    return value;
  }
}
