import { expect, test } from "vitest";
import { roundPath } from "@sharadox/brand-generator-web-library/path-round";

/** The Sharadox icon as drawn (sharp corner style): its outline and two holes. */
const ICON =
  "M 0 0 L 32 0 L 32 2.828125 L 17.55078125 14.72265625 L 32 29.171875 L 32 32 L 0 32 L 0 29.171875 L 14.44921875 17.27734375 L 0 2.828125 Z M 6.828125 4 L 25.87890625 4 L 17.27734375 14.44921875 Z M 14.72265625 17.55078125 L 25.171875 28 L 6.12109375 28 Z";
const HOLES =
  "M 6.828125 4 L 25.87890625 4 L 17.27734375 14.44921875 Z M 14.72265625 17.55078125 L 25.171875 28 L 6.12109375 28 Z";

test("leaves the path as drawn at radius 0", () => {
  expect(roundPath("anything", 0)).toBe("anything");
});

test("rounds the icon's external corners and keeps its holes sharp (the rounded corner style)", () => {
  expect(roundPath(ICON, 1)).toBe(
    `M 1 0 L 31 0 A 1 1 0 0 1 32 1 L 32 2.356078873641 A 1 1 0 0 1 31.635553604845 3.128135617261 L 17.55078125 14.72265625 L 31.707106781187 28.878981781187 A 1 1 0 0 1 32 29.586088562373 L 32 31 A 1 1 0 0 1 31 32 L 1 32 A 1 1 0 0 1 0 31 L 0 29.643921126359 A 1 1 0 0 1 0.364446395155 28.871864382739 L 14.44921875 17.27734375 L 0.292893218813 3.121018218813 A 1 1 0 0 1 0 2.413911437627 L 0 1 A 1 1 0 0 1 1 0 Z ${HOLES}`,
  );
});

test("shrinks both radii on an edge too short for them (the circle corner style)", () => {
  expect(roundPath(ICON, 2)).toBe(
    `M 1.999786365543 0 L 30.078779632405 0 A 1.921220367595 1.921220367595 0 0 1 32 1.921220367595 A 1.921220367595 1.921220367595 0 0 1 31.299818162732 3.404511508376 L 17.55078125 14.72265625 L 31.414276134457 28.586151134457 A 1.999786365543 1.999786365543 0 0 1 32 30.000213634457 A 1.999786365543 1.999786365543 0 0 1 30.000213634457 32 L 1.921220367595 32 A 1.921220367595 1.921220367595 0 0 1 0 30.078779632405 A 1.921220367595 1.921220367595 0 0 1 0.700181837268 28.595488491624 L 14.44921875 17.27734375 L 0.585723865543 3.413848865543 A 1.999786365543 1.999786365543 0 0 1 0 1.999786365543 A 1.999786365543 1.999786365543 0 0 1 1.999786365543 0 Z ${HOLES}`,
  );
});

test("rounds a square into a circle, leaving out the lines of no length between the arcs", () => {
  expect(roundPath("M 0 0 L 4 0 L 4 4 L 0 4 Z", 2)).toBe(
    "M 2 0 A 2 2 0 0 1 4 2 A 2 2 0 0 1 2 4 A 2 2 0 0 1 0 2 A 2 2 0 0 1 2 0 Z",
  );
});

test("reads a subpath closed by a line back to its start like one closed by Z", () => {
  const rounded = "M 1 0 L 3 0 A 1 1 0 0 1 4 1 L 4 3 A 1 1 0 0 1 3 4 L 1 4 A 1 1 0 0 1 0 3 L 0 1 A 1 1 0 0 1 1 0 Z";
  expect(roundPath("M 0 0 L 4 0 L 4 4 L 0 4 Z", 1)).toBe(rounded);
  expect(roundPath("M 0 0 L 4 0 L 4 4 L 0 4 L 0 0 Z", 1)).toBe(rounded);
});

test("keeps a point on a straight edge, which is no corner", () => {
  expect(roundPath("M 0 0 L 2 0 L 4 0 L 4 4 L 0 4 Z", 1)).toBe(
    "M 1 0 L 2 0 L 3 0 A 1 1 0 0 1 4 1 L 4 3 A 1 1 0 0 1 3 4 L 1 4 A 1 1 0 0 1 0 3 L 0 1 A 1 1 0 0 1 1 0 Z",
  );
});

test("rounds a sharp angle with the radius that fits it", () => {
  expect(roundPath("M 0 0 L 10 0 L 0 1 Z", 1)).toBe(
    "M 0.47506218944 0 A 0.47506218944 0.47506218944 0 0 1 0.522332644055 0.947766735594 A 0.47506218944 0.47506218944 0 0 1 0 0.47506218944 A 0.47506218944 0.47506218944 0 0 1 0.47506218944 0 Z",
  );
});

test("rounds every subpath's outer corners, not those of a hole", () => {
  expect(roundPath("M 0 0 L 8 0 L 8 8 L 0 8 Z M 2 2 L 6 2 L 6 6 L 2 6 Z", 1)).toBe(
    "M 1 0 L 7 0 A 1 1 0 0 1 8 1 L 8 7 A 1 1 0 0 1 7 8 L 1 8 A 1 1 0 0 1 0 7 L 0 1 A 1 1 0 0 1 1 0 Z M 2 2 L 6 2 L 6 6 L 2 6 Z",
  );
});

test("keeps an input arc and the smooth joints beside it", () => {
  expect(roundPath("M 0 0 L 4 0 A 2 2 0 0 1 4 4 L 0 4 Z", 1)).toBe(
    "M 1 0 L 4 0 A 2 2 0 0 1 4 4 L 1 4 A 1 1 0 0 1 0 3 L 0 1 A 1 1 0 0 1 1 0 Z",
  );
});

test("starts at the first point when the subpath starts with an arc", () => {
  expect(roundPath("M 4 0 A 2 2 0 0 1 4 4 L 0 4 L 0 0 L 4 0 Z", 1)).toBe(
    "M 4 0 A 2 2 0 0 1 4 4 L 1 4 A 1 1 0 0 1 0 3 L 0 1 A 1 1 0 0 1 1 0 Z",
  );
});

test("ends with the arc that closes the subpath", () => {
  expect(roundPath("M 0 0 L 4 0 L 4 4 L 0 4 A 2 2 0 0 1 0 0 Z", 1)).toBe(
    "M 0 0 L 3 0 A 1 1 0 0 1 4 1 L 4 3 A 1 1 0 0 1 3 4 L 0 4 A 2 2 0 0 1 0 0 Z",
  );
  expect(roundPath("M 0 0 L 4 0 L 4 4 L 0 4 A 2 2 0 1 1 0 0 Z", 1)).toBe(
    "M 0 0 L 3 0 A 1 1 0 0 1 4 1 L 4 3 A 1 1 0 0 1 3 4 L 0 4 A 2 2 0 1 1 0 0 Z",
  );
});

test("rounds a subpath drawn counterclockwise with a counterclockwise arc", () => {
  expect(roundPath("M 0 0 L 0 4 L 4 4 L 4 0 A 2 2 0 0 0 0 0 Z", 1)).toBe(
    "M 0 0 L 0 3 A 1 1 0 0 0 1 4 L 3 4 A 1 1 0 0 0 4 3 L 4 0 A 2 2 0 0 0 0 0 Z",
  );
});

test("refuses an external corner that touches an arc", () => {
  expect(() => roundPath("M 0 0 L 4 0 A 4 4 0 0 1 0 4 Z", 1)).toThrow(
    /^cannot round the path `M 0 0 L 4 0 A 4 4 0 0 1 0 4 Z`: the external corner at .* touches an arc$/,
  );
});

test("refuses arcs that are not circular or are rotated", () => {
  expect(() => roundPath("M 0 0 L 4 0 A 2 3 0 0 1 4 4 Z", 1)).toThrow("only circular, not rotated arcs are supported");
  expect(() => roundPath("M 0 0 L 4 0 A 2 2 30 0 1 4 4 Z", 1)).toThrow("only circular, not rotated arcs are supported");
});

test("refuses a bad flag, a bad or missing number, another command and a path not starting with M", () => {
  expect(() => roundPath("M 0 0 L 4 0 A 2 2 0 2 1 4 4 Z", 1)).toThrow(
    "cannot round the path `M 0 0 L 4 0 A 2 2 0 2 1 4 4 Z`: bad flag at 10",
  );
  expect(() => roundPath("M 0 0 L 4 x Z", 1)).toThrow("cannot round the path `M 0 0 L 4 x Z`: bad number at 5");
  expect(() => roundPath("M 0 0 L 4", 1)).toThrow("bad number at 5");
  expect(() => roundPath("M 0 0 C 1 1 Z", 1)).toThrow("only M, L, A and Z are supported, found `C`");
  expect(() => roundPath("L 1 1", 1)).toThrow("a path starts with M");
});
