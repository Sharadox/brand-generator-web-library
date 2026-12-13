/** A path segment kind, as tiny-skia stores it. */
export type PathVerb = "move" | "line" | "quadratic" | "cubic" | "close";

/** A path as tiny-skia stores it: its verbs, and its points as x, y pairs in f32. */
export interface PathData {
  /** The segments, in order. */
  verbs: PathVerb[];
  /** The points the verbs take (move and line one, quadratic two, cubic three, close none), as x, y pairs. */
  points: number[];
}
