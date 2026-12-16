import { writeNumber } from "@sharadox/brand-generator-web-library/number-write";
import { readNumber } from "@sharadox/brand-generator-web-library/number-read";

type Point = [number, number];

/** A circular arc edge (`A r r 0 large sweep x y`). */
interface Arc {
  radius: number;
  large: number;
  sweep: number;
}

/** A closed subpath: its vertices and, per vertex, the edge arriving at it (none: a line). */
interface Subpath {
  points: Point[];
  edges: (Arc | undefined)[];
}

const previous = (subpath: Subpath, index: number) => (index + subpath.points.length - 1) % subpath.points.length;
const next = (subpath: Subpath, index: number) => (index + 1) % subpath.points.length;

function unit(from: Point, to: Point): [Point, number] {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.sqrt(x * x + y * y);
  return [[x / length, y / length], length];
}

/** The center of the arc arriving at `index` (SVG arc rules, circular, not rotated). */
function center(subpath: Subpath, index: number, arc: Arc): Point {
  const from = subpath.points[previous(subpath, index)]!;
  const to = subpath.points[index]!;
  const [direction, length] = unit(from, to);
  const half = length / 2;
  const distance = Math.sqrt(Math.max(arc.radius * arc.radius - half * half, 0));
  const sign = arc.large === arc.sweep ? -1 : 1;
  return [
    (from[0] + to[0]) / 2 - sign * distance * direction[1],
    (from[1] + to[1]) / 2 + sign * distance * direction[0],
  ];
}

/** The direction of travel along the arc arriving at `index`, at `point`. */
function tangent(subpath: Subpath, index: number, arc: Arc, point: Point): Point {
  const [radial] = unit(center(subpath, index, arc), point);
  return arc.sweep === 1 ? [-radial[1], radial[0]] : [radial[1], -radial[0]];
}

/** The unit vector from vertex `index` back along its incoming edge. */
function toPrevious(subpath: Subpath, index: number): Point {
  const point = subpath.points[index]!;
  const arc = subpath.edges[index];
  if (arc) {
    const [x, y] = tangent(subpath, index, arc, point);
    return [-x, -y];
  }
  return unit(point, subpath.points[previous(subpath, index)]!)[0];
}

/** The unit vector from vertex `index` forward along its outgoing edge. */
function toNext(subpath: Subpath, index: number): Point {
  const point = subpath.points[index]!;
  const following = next(subpath, index);
  const arc = subpath.edges[following];
  return arc ? tangent(subpath, following, arc, point) : unit(point, subpath.points[following]!)[0];
}

/** The outline as a polygon with its arcs flattened (for the fill test). */
function flattened(subpath: Subpath): Point[] {
  const result: Point[] = [];
  subpath.points.forEach((point, index) => {
    const arc = subpath.edges[index];
    if (arc) {
      const middle = center(subpath, index, arc);
      const from = subpath.points[previous(subpath, index)]!;
      const start = Math.atan2(from[1] - middle[1], from[0] - middle[0]);
      let angle = Math.atan2(point[1] - middle[1], point[0] - middle[0]) - start;
      const full = Math.PI * 2;
      if (arc.sweep === 1) while (angle <= 0) angle += full;
      else while (angle >= 0) angle -= full;
      const steps = 64;
      for (let step = 1; step < steps; step++) {
        const at = start + (angle * step) / steps;
        result.push([middle[0] + arc.radius * Math.cos(at), middle[1] + arc.radius * Math.sin(at)]);
      }
    }
    result.push(point);
  });
  return result;
}

/** Reads `M x y L x y A r r 0 large sweep x y … Z` subpaths (absolute, spaced; arcs circular, not rotated). */
function subpaths(d: string): Subpath[] {
  const tokens = d.split(/\s+/).filter(Boolean);
  const result: Subpath[] = [];
  const coordinate = (at: number) => {
    const value = tokens[at] === undefined ? undefined : readNumber(tokens[at]);
    if (value === undefined) throw new Error(`cannot round the path \`${d}\`: bad number at ${at}`);
    return value;
  };
  const flag = (at: number) => {
    if (tokens[at] === "0") return 0;
    if (tokens[at] === "1") return 1;
    throw new Error(`cannot round the path \`${d}\`: bad flag at ${at}`);
  };
  const last = () => {
    const subpath = result.at(-1);
    if (!subpath) throw new Error("a path starts with M");
    return subpath;
  };
  let index = 0;
  while (index < tokens.length) {
    const command = tokens[index];
    if (command === "M") {
      result.push({ points: [[coordinate(index + 1), coordinate(index + 2)]], edges: [undefined] });
      index += 3;
    } else if (command === "L") {
      const subpath = last();
      subpath.points.push([coordinate(index + 1), coordinate(index + 2)]);
      subpath.edges.push(undefined);
      index += 3;
    } else if (command === "A") {
      const radius = coordinate(index + 1);
      if (coordinate(index + 2) !== radius || coordinate(index + 3) !== 0) {
        throw new Error(`cannot round the path \`${d}\`: only circular, not rotated arcs are supported`);
      }
      const arc = { radius, large: flag(index + 4), sweep: flag(index + 5) };
      const subpath = last();
      subpath.points.push([coordinate(index + 6), coordinate(index + 7)]);
      subpath.edges.push(arc);
      index += 8;
    } else if (command === "Z") {
      index += 1;
    } else {
      throw new Error(`cannot round the path \`${d}\`: only M, L, A and Z are supported, found \`${command}\``);
    }
  }
  for (const subpath of result) {
    const first = subpath.points[0]!;
    const end = subpath.points.at(-1)!;
    if (subpath.points.length > 1 && first[0] === end[0] && first[1] === end[1]) {
      // The last edge closes the subpath: it arrives at the first point.
      subpath.points.pop();
      subpath.edges[0] = subpath.edges.pop();
    }
  }
  return result;
}

/** The even-odd fill test. */
function filled(point: Point, polygons: Point[][]): boolean {
  let inside = false;
  for (const polygon of polygons) {
    polygon.forEach((a, index) => {
      const b = polygon[(index + 1) % polygon.length]!;
      if (a[1] > point[1] !== b[1] > point[1]) {
        const x = a[0] + ((point[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
        if (point[0] < x) inside = !inside;
      }
    });
  }
  return inside;
}

/**
 * Rounds every external corner (its inside filled, even-odd) of a path of `M`, `L`, `A` (circular) and `Z` subpaths
 * by `radius`: each becomes an arc tangent to both edges; internal corners and joints next to arcs stay as they are.
 * When the arcs at both ends of an edge don't fit on it, both radii shrink by the same factor so they meet exactly.
 *
 * @example
 * roundPath("M 0 0 L 4 0 L 4 4 L 0 4 Z", 2); // a 4×4 square rounded into a circle
 */
export function roundPath(d: string, radius: number): string {
  if (radius === 0) return d;
  const paths = subpaths(d);
  const polygons = paths.map(flattened);
  const parts: string[] = [];
  for (const subpath of paths) {
    const polygon = subpath.points;
    const count = polygon.length;
    const corners = polygon.map((point, index) => {
      const back = toPrevious(subpath, index);
      const forward = toNext(subpath, index);
      const bisector: Point = [back[0] + forward[0], back[1] + forward[1]];
      const cosine = back[0] * forward[0] + back[1] * forward[1];
      const angle = Math.acos(Math.min(Math.max(cosine, -1), 1));
      const probe: Point = [point[0] + bisector[0] * 1e-6, point[1] + bisector[1] * 1e-6];
      const external = angle < Math.PI - 1e-6 && filled(probe, polygons);
      const arcs = subpath.edges[index] !== undefined || subpath.edges[next(subpath, index)] !== undefined;
      if (external && arcs) {
        throw new Error(
          `cannot round the path \`${d}\`: the external corner at (${point[0]}, ${point[1]}) touches an arc`,
        );
      }
      const cross = -back[0] * forward[1] + back[1] * forward[0];
      return { factor: external ? 1 / Math.tan(angle / 2) : undefined, sweep: cross > 0 ? 1 : 0 };
    });
    const radii = polygon.map(() => radius);
    for (let index = 0; index < count; index++) {
      const following = (index + 1) % count;
      const [, length] = unit(polygon[index]!, polygon[following]!);
      const needed = (corners[index]!.factor ?? 0) * radius + (corners[following]!.factor ?? 0) * radius;
      if (needed > length) {
        const scale = length / needed;
        radii[index] = Math.min(radii[index]!, radius * scale);
        radii[following] = Math.min(radii[following]!, radius * scale);
      }
    }
    const ends = polygon.map((point, index): [Point, Point] | undefined => {
      const { factor } = corners[index]!;
      if (factor === undefined) return undefined;
      const distance = factor * radii[index]!;
      const back = toPrevious(subpath, index);
      const forward = toNext(subpath, index);
      return [
        [point[0] + back[0] * distance, point[1] + back[1] * distance],
        [point[0] + forward[0] * distance, point[1] + forward[1] * distance],
      ];
    });
    const xy = (point: Point) => `${writeNumber(point[0])} ${writeNumber(point[1])}`;
    const arc = (index: number, end: Point) => {
      const value = writeNumber(radii[index]!);
      return `A ${value} ${value} 0 0 ${corners[index]!.sweep} ${xy(end)}`;
    };
    const edge = (index: number, to: Point) => {
      const input = subpath.edges[index];
      if (!input) return `L ${xy(to)}`;
      const value = writeNumber(input.radius);
      return `A ${value} ${value} 0 ${input.large} ${input.sweep} ${xy(to)}`;
    };
    let current = ends[0]?.[1] ?? polygon[0]!;
    parts.push(`M ${xy(current)}`);
    for (const index of [...Array.from({ length: count - 1 }, (_, at) => at + 1), 0]) {
      const found = ends[index];
      let to: Point;
      if (found) to = found[0];
      else if (index !== 0 || subpath.edges[0] !== undefined) to = polygon[index]!;
      else continue;
      if (xy(to) !== xy(current)) parts.push(edge(index, to));
      current = to;
      if (found) {
        parts.push(arc(index, found[1]));
        current = found[1];
      }
    }
    parts.push("Z");
  }
  return parts.join(" ");
}
