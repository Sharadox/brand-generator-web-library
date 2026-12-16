/** A path data segment as written: its command (lowercase), whether it is absolute, and its numbers. */
export interface PathSegment {
  /** `m`, `l`, `h`, `v`, `c`, `s`, `q`, `t`, `a` or `z`. */
  command: string;
  absolute: boolean;
  /** The numbers, in order (an arc's flags as 0 or 1). */
  values: number[];
}

/** A simplified, absolute segment: a move, a line, a quadratic or cubic curve, or a close, with its points in f64. */
export interface SimpleSegment {
  kind: "move" | "line" | "quadratic" | "cubic" | "close";
  /** The points, as x, y pairs. */
  values: number[];
}
