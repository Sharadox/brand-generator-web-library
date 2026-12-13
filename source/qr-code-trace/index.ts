import { encodeQrCode } from "@sharadox/brand-generator-web-library/qr-code-encode";
import type { QrErrorCorrection } from "@sharadox/brand-generator-web-library/qr-code-encode/type";
import { roundPath } from "@sharadox/brand-generator-web-library/path-round";
import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";

type Point = [number, number];

/**
 * The outlines of the dark modules of a `size`×`size` grid (row by row), in module units: closed polygons without
 * repeated or collinear points, outer edges clockwise (y down) and holes the other way, so even-odd fills them right.
 * Modules touching only at a corner stay apart.
 *
 * @example
 * traceModules([true, false, false, true], 2); // [[[0, 0], [1, 0], [1, 1], [0, 1]], [[1, 1], [2, 1], [2, 2], [1, 2]]]
 */
export function traceModules(dark: boolean[], size: number): Point[][] {
  const at = (column: number, row: number) =>
    column >= 0 && row >= 0 && column < size && row < size && dark[row * size + column] === true;
  const edges: [Point, Point][] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!at(column, row)) continue;
      const [x, y] = [column, row];
      if (!at(column, row - 1))
        edges.push([
          [x, y],
          [x + 1, y],
        ]);
      if (!at(column + 1, row))
        edges.push([
          [x + 1, y],
          [x + 1, y + 1],
        ]);
      if (!at(column, row + 1))
        edges.push([
          [x + 1, y + 1],
          [x, y + 1],
        ]);
      if (!at(column - 1, row))
        edges.push([
          [x, y + 1],
          [x, y],
        ]);
    }
  }
  const used = edges.map(() => false);
  const result: Point[][] = [];
  for (let first = 0; first < edges.length; first++) {
    if (used[first]) continue;
    const points: Point[] = [edges[first]![0]];
    let current = first;
    for (;;) {
      used[current] = true;
      const [from, to] = edges[current]!;
      const direction: Point = [to[0] - from[0], to[1] - from[1]];
      const turns: Point[] = [[-direction[1], direction[0]], direction, [direction[1], -direction[0]]];
      let following = -1;
      for (const turn of turns) {
        following = edges.findIndex(
          ([start, end], index) =>
            !used[index] &&
            start[0] === to[0] &&
            start[1] === to[1] &&
            end[0] - start[0] === turn[0] &&
            end[1] - start[1] === turn[1],
        );
        if (following >= 0) break;
      }
      if (following < 0) break;
      points.push(to);
      current = following;
    }
    const count = points.length;
    result.push(
      points.filter((point, index) => {
        const before = points[(index + count - 1) % count]!;
        const after = points[(index + 1) % count]!;
        return (point[0] - before[0]) * (after[1] - point[1]) !== (point[1] - before[1]) * (after[0] - point[0]);
      }),
    );
  }
  return result;
}

/**
 * The outlines of a QR code drawn `side` wide with its top left corner at `origin`, and its module size.
 *
 * @example
 * const { outlines, module } = traceQrCode("https://sharadox.com", 2, "L", 32, [0, 0]);
 */
export function traceQrCode(
  content: string,
  version: number,
  level: QrErrorCorrection,
  side: number,
  origin: Point,
): { outlines: Point[][]; module: number } {
  const code = encodeQrCode(content, level, version);
  const module = side / code.width;
  const outlines = traceModules(code.dark, code.width).map((outline) =>
    outline.map(([column, row]): Point => [origin[0] + column * module, origin[1] + row * module]),
  );
  return { outlines, module };
}

/**
 * The path of traced outlines moved by (`dx`, `dy`), their outer corners rounded by `radius`.
 *
 * @example
 * writeCodePath(outlines, 0, 0, 0.25 * module);
 */
export function writeCodePath(outlines: Point[][], dx: number, dy: number, radius: number): string {
  return roundPath(
    outlines
      .map(
        (outline) =>
          outline
            .map(([x, y], index) => `${index === 0 ? "M" : "L"} ${writeNumber(x + dx)} ${writeNumber(y + dy)}`)
            .join(" ") + " Z",
      )
      .join(" "),
    radius,
  );
}
