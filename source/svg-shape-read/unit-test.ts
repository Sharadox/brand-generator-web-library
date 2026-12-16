import { expect, test } from "vitest";
import { readSvgShapes } from "@sharadox/brand-generator-web-library/svg-shape-read";
import { IDENTITY } from "@sharadox/brand-generator-web-library/transform";
import type { Shape } from "@sharadox/brand-generator-web-library/svg-shape-read/type";

const f32 = Math.fround;

/** An SVG document with a 10 × 10 viewBox around some content. */
function svg(content: string, rootAttributes = 'viewBox="0 0 10 10"'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" ${rootAttributes}>${content}</svg>`;
}

/** The shapes of some content. */
function shapes(content: string, rootAttributes?: string): ReturnType<typeof readSvgShapes> {
  return readSvgShapes(svg(content, rootAttributes));
}

/** The only shape of some content. */
function shape(content: string): Shape {
  const found = shapes(content);
  expect(found).toHaveLength(1);
  return found[0] as Shape;
}

const RECTANGLE = { verbs: ["move", "line", "line", "line", "close"], points: [0, 0, 1, 0, 1, 1, 0, 1] };
const BLACK_FILL = { rgb: [0, 0, 0], opacity: 1, rule: "nonzero" };

test("reads a rectangle filled black by default", () => {
  expect(shapes('<rect width="1" height="1" />')).toEqual([{ path: RECTANGLE, transform: IDENTITY, fill: BLACK_FILL }]);
});

test("maps the viewBox onto the size", () => {
  const transform = (rootAttributes: string): unknown =>
    readSvgShapes(svg('<rect width="1" height="1" />', rootAttributes))[0]!.transform;
  const scale = (sx: number, sy: number, tx: number, ty: number): unknown => ({ sx, ky: 0, kx: 0, sy, tx, ty });
  expect(transform('width="20" height="10" viewBox="0 0 10 10"')).toEqual(scale(1, 1, 5, 0));
  expect(transform('width="20px" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMidYMid slice"')).toEqual(
    scale(2, 2, 0, -5),
  );
  expect(transform('width="20" height="10" viewBox="0,0,10,10" preserveAspectRatio="defer xMaxYMax"')).toEqual(
    scale(1, 1, 10, 0),
  );
  expect(transform('width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMinYMin meet"')).toEqual(
    scale(1, 1, 0, 0),
  );
  // −0 × 2: the offsets of a viewBox at the origin are negative zeros, as in usvg (written as 0).
  expect(transform('width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="none"')).toEqual(
    scale(2, 1, -0, -0),
  );
  expect(transform('width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMinYMin bad"')).toEqual(
    scale(1, 1, 5, 0),
  );
  expect(transform('width="20" height="10" viewBox="0 0 10 10" preserveAspectRatio="xMinYMin meet extra"')).toEqual(
    scale(1, 1, 5, 0),
  );
  expect(transform('width="10" height="10" viewBox="5 5 10 10"')).toEqual(scale(1, 1, -5, -5));
  // Only a width: the height follows the viewBox's ratio; only a height: the width does.
  expect(transform('width="20" viewBox="0 0 10 5"')).toEqual(scale(2, 2, 0, 0));
  expect(transform('height="20" viewBox="0 0 10 5"')).toEqual(scale(4, 4, 0, 0));
  expect(transform('width="50%" height="50%" viewBox="0 0 10 10"')).toEqual(scale(0.5, 0.5, 0, 0));
  expect(transform('width="10" height="10"')).toEqual(IDENTITY);
  expect(transform('width="10" height="10" viewBox="0 0 0 10"')).toEqual(IDENTITY);
  expect(transform('width="10" height="10" viewBox="0 0 10"')).toEqual(IDENTITY);
  expect(transform('width="10" height="10" viewBox="0 0 a 10"')).toEqual(IDENTITY);
});

test("refuses an SVG without a size", () => {
  expect(() => shapes("", "")).toThrow("an SVG without a `viewBox` needs a `width` and a `height`");
  expect(() => shapes("", 'width="10"')).toThrow("needs a `width` and a `height`");
  expect(() => shapes("", 'width="10" height="100%"')).toThrow("needs a `width` and a `height`");
  expect(() => shapes("", 'width="50%" height="10"')).toThrow("needs a `width` and a `height`");
  expect(() => shapes("", 'width="0" height="10"')).toThrow("the SVG has no size");
  expect(() => shapes("", 'width="10" height="-1" viewBox="0 0 1 1"')).toThrow("the SVG has no size");
  expect(() => shapes("", 'width="10mm" height="10" viewBox="0 0 1 1"')).toThrow("the unit `mm` is not supported");
});

test("draws nothing of a hidden root, and refuses a transformed one", () => {
  expect(shapes('<rect width="1" height="1" />', 'viewBox="0 0 1 1" display="none"')).toEqual([]);
  expect(() => shapes("", 'viewBox="0 0 1 1" transform="scale(2)"')).toThrow("a `transform` on the root `svg`");
});

test("refuses CSS and inherited values", () => {
  expect(() => shapes("<style>rect { fill: red }</style>")).toThrow("CSS is not supported");
  expect(() => shapes('<rect style="fill: red" />')).toThrow('the attribute `style="fill: red"` is not supported');
  expect(() => shapes('<g fill="#fff"><rect fill=" inherit" /></g>')).toThrow("is not supported");
});

test("composes the transforms of groups and shapes, skipping what is hidden or not drawn", () => {
  const found = shapes(
    '<title>Ignored</title><defs><rect width="1" height="1" /></defs><unknown><rect width="1" height="1" /></unknown>' +
      '<g transform="translate(1 2)"><g transform="scale(2)"><rect width="1" height="1" transform="translate(3)" />' +
      '</g></g><g display="none"><rect width="1" height="1" /></g><rect width="1" height="1" display="none" />' +
      '<g transform="scale(0)"><rect width="1" height="1" /></g><rect width="1" height="1" transform="nonsense" />',
  );
  expect(found.map(({ transform }) => transform)).toEqual([{ sx: 2, ky: 0, kx: 0, sy: 2, tx: 7, ty: 2 }, IDENTITY]);
});

test("refuses the elements and effects this port does not support", () => {
  for (const element of ["use", "text", "polyline", "polygon", "a", "switch", "svg"]) {
    expect(() => shapes(`<${element} />`)).toThrow(`the element <${element}> is not supported`);
  }
  expect(() => shapes('<g clip-path="url(#a)" />')).toThrow("`clip-path` is not supported");
  expect(() => shapes('<rect mask="url(#a)" />')).toThrow("`mask` is not supported");
  expect(() => shapes('<g filter="url(#a)" />')).toThrow("`filter` is not supported");
  expect(() => shapes('<g opacity="0.5" />')).toThrow("group opacity is not supported");
  expect(() => shapes('<g opacity="0.99999994" />')).toThrow("group opacity is not supported");
  expect(() => shapes('<rect opacity="50%" />')).toThrow("group opacity is not supported");
  expect(() => shapes('<path d="M 0 0 L 1 1" stroke="#000" marker-end="url(#a)" />')).toThrow(
    "markers are not supported",
  );
  // A shape's opacity within 4 representations of 1 makes no group; neither does an invalid one.
  expect(
    shapes(
      '<g opacity="1" filter="none" marker-start="none"><rect width="1" height="1" opacity="0.99999994" />' +
        '<rect width="1" height="1" opacity="1px" /></g>',
    ),
  ).toHaveLength(2);
});

test("converts circles, ellipses and lines", () => {
  const circle = shape('<circle cx="1" cy="1" r="1" />').path;
  expect(circle.verbs).toEqual(["move", "cubic", "cubic", "cubic", "cubic", "close"]);
  expect(circle.points.slice(0, 2)).toEqual([2, 1]);
  expect(circle.points.slice(-2)).toEqual([2, 1]);
  expect(shapes('<circle r="0" /><circle r="-1" />')).toEqual([]);
  const ellipse = shape('<ellipse rx="2" />').path;
  expect(ellipse.points.slice(6, 8)).toEqual([f32(1.2246467991473532e-16), 2]);
  expect(shape('<ellipse rx="-1" ry="3" />').path.points.slice(0, 2)).toEqual([3, 0]);
  expect(shapes('<ellipse /><ellipse rx="1" ry="0" />')).toEqual([]);
  expect(shape('<line x1="1" y1="2" x2="3" y2="4" stroke="#000" />').path).toEqual({
    verbs: ["move", "line"],
    points: [1, 2, 3, 4],
  });
  expect(shapes('<path fill="#000" /><path d="M 0 0" />')).toEqual([]);
});

test("converts rectangles, rounded or not", () => {
  expect(shape('<rect x="1px" y="abc" width="1" height="1" />').path.points).toEqual([1, 0, 2, 0, 2, 1, 1, 1]);
  expect(shapes('<rect width="0" height="1" /><rect width="1" /><rect x="3e38" width="3e38" height="1" />')).toEqual(
    [],
  );
  expect(shape('<rect width="1" height="1" rx="1e-45" />').path).toEqual(RECTANGLE);
  // The radii are clamped to half the size, and a missing or negative one takes the other's value.
  const rounded = shape('<rect width="4" height="2" rx="5" />').path;
  expect(rounded.verbs).toEqual(["move", "line", "cubic", "line", "cubic", "line", "cubic", "line", "cubic", "close"]);
  expect(rounded.points.slice(0, 4)).toEqual([2, 0, 2, 0]);
  expect(shape('<rect width="4" height="4" rx="-1" ry="1" />').path.points.slice(0, 4)).toEqual([1, 0, 3, 0]);
  expect(shape('<rect width="4" height="4" rx="-0" ry="-1" />').path).toEqual({
    verbs: ["move", "line", "line", "line", "close"],
    points: [0, 0, 4, 0, 4, 4, 0, 4],
  });
});

test("resolves fills, inherited or not", () => {
  expect(shape('<g fill="#fff" fill-rule="evenodd" fill-opacity="50%"><rect width="1" height="1" /></g>').fill).toEqual(
    { rgb: [255, 255, 255], opacity: 0.5, rule: "evenodd" },
  );
  expect(shape('<rect width="1" height="1" fill="rgba(1 2 3 / 0.5)" fill-rule="even" />').fill).toEqual({
    rgb: [1, 2, 3],
    opacity: f32(128 / 255),
    rule: "nonzero",
  });
  expect(shape('<g color="#fff"><rect width="1" height="1" fill="currentColor" /></g>').fill!.rgb).toEqual([
    255, 255, 255,
  ]);
  expect(shape('<rect width="1" height="1" fill="currentColor" color="nonsense" />').fill!.rgb).toEqual([0, 0, 0]);
  expect(shape('<rect width="1" height="1" fill="currentColor" />').fill!.rgb).toEqual([0, 0, 0]);
  expect(shape('<rect width="1" height="1" fill="nonsense" />').fill).toEqual(BLACK_FILL);
  expect(shape('<rect width="1" height="1" fill-opacity="2" />').fill!.opacity).toBe(1);
  expect(shape('<rect width="1" height="1" fill-opacity="1mm" />').fill!.opacity).toBe(1);
  expect(() => shapes('<rect width="1" height="1" fill="url(#gradient) red" />')).toThrow(
    "the paint `url(#gradient) red` is not supported",
  );
  expect(() => shapes('<rect width="1" height="1" fill="context-fill" />')).toThrow("is not supported");
  expect(() => shapes('<rect width="1" height="1" fill="context-stroke" />')).toThrow("is not supported");
});

test("resolves strokes, inherited or not", () => {
  const inherited = shape(
    '<g stroke="#a1a1a1" stroke-width="2" stroke-opacity="0.5" stroke-miterlimit="0.5" stroke-linecap="round" ' +
      'stroke-linejoin="bevel" stroke-dasharray="1, 2 3" stroke-dashoffset="1"><path d="M 0 0 L 1 1" fill="none" /></g>',
  );
  expect(inherited.fill).toBeUndefined();
  expect(inherited.stroke).toEqual({
    rgb: [161, 161, 161],
    opacity: 0.5,
    width: 2,
    lineCap: "round",
    lineJoin: "bevel",
    miterLimit: 1,
    dashArray: [1, 2, 3, 1, 2, 3],
    dashOffset: 1,
  });
  const defaults = shape(
    '<path d="M 0 0 L 1 1" fill="none" stroke="#000" stroke-linecap="arrow" stroke-linejoin="arcs" />',
  );
  expect(defaults.stroke).toEqual({
    rgb: [0, 0, 0],
    opacity: 1,
    width: 1,
    lineCap: "butt",
    lineJoin: "miter",
    miterLimit: 4,
    dashOffset: 0,
  });
  const stroke = (attributes: string): unknown => shape(`<path d="M 0 0 L 1 1" stroke="#000" ${attributes} />`).stroke;
  expect(stroke('stroke-linecap="square" stroke-linejoin="round"')).toMatchObject({
    lineCap: "square",
    lineJoin: "round",
  });
  expect(stroke('stroke-linejoin="miter-clip" stroke-miterlimit="x"')).toMatchObject({
    lineJoin: "miter-clip",
    miterLimit: 4,
  });
  expect(stroke('stroke-width="abc"')).toMatchObject({ width: 1 });
  expect(shape('<g stroke-width="abc"><path d="M 0 0 L 1 1" stroke="#000" /></g>').stroke).toMatchObject({ width: 1 });
  for (const dashes of ["none", "1 -1", "0 0", "-0 1"]) {
    expect(stroke(`stroke-dasharray="${dashes}"`)).not.toHaveProperty("dashArray");
  }
  expect(stroke('stroke-dasharray="1 2 x 3"')).toMatchObject({ dashArray: [1, 2] });
  // No stroke: no width, an invalid paint.
  expect(shape('<path d="M 0 0 L 1 1" stroke="#000" stroke-width="0" />').stroke).toBeUndefined();
  expect(shape('<path d="M 0 0 L 1 1" stroke="nonsense" />').stroke).toBeUndefined();
});

test("drops paths with neither fill nor stroke, and hidden ones", () => {
  expect(
    shapes(
      '<path d="M 0 0 L 1 1" fill="none" /><rect width="1" height="1" visibility="hidden" />' +
        '<g visibility="collapse"><rect width="1" height="1" /></g>',
    ),
  ).toEqual([]);
  expect(shapes('<rect width="1" height="1" visibility="nonsense" />')).toHaveLength(1);
});

/** A linear gradient in user space, from black to white across (0, 0)–(10, 0). */
const GRADIENT =
  '<defs><linearGradient id="g" x1="0" y1="0" x2="10" y2="0" gradientUnits="userSpaceOnUse">' +
  '<stop offset="0" stop-color="#000" /><stop offset="50%" stop-color="rgb(255,255,255)" stop-opacity="1" />' +
  "</linearGradient></defs>";

test("reads a fill by a linear gradient in user space, its stops and line", () => {
  const found = shape(`${GRADIENT}<rect width="1" height="1" fill="url(#g)" />`);
  expect(found.fill).toEqual({
    rgb: [0, 0, 0],
    opacity: 1,
    rule: "nonzero",
    gradient: {
      line: [0, 0, 10, 0],
      stops: [
        { offset: 0, rgb: [0, 0, 0], opacity: 1 },
        { offset: 0.5, rgb: [255, 255, 255], opacity: 1 },
      ],
    },
  });
  // A stop without a color is black; one without an offset sits at 0.
  const plain = shape(
    '<defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1" gradientUnits="userSpaceOnUse"><stop />' +
      '<stop offset="2" stop-color="none" /></linearGradient></defs><rect width="1" height="1" stroke="url(#p)" fill="none" />',
  );
  expect(plain.stroke!.gradient!.stops).toEqual([
    { offset: 0, rgb: [0, 0, 0], opacity: 1 },
    { offset: 1, rgb: [0, 0, 0], opacity: 1 },
  ]);
});

test("refuses the paint servers print cannot draw", () => {
  const paint = (defs: string) => () => shapes(`<defs>${defs}</defs><rect width="1" height="1" fill="url(#g)" />`);
  expect(paint("")).toThrow("the paint `url(#g)` is not found");
  expect(paint('<radialGradient id="g" />')).toThrow("the paint `url(#g)` is not a linear gradient");
  expect(paint('<linearGradient id="g" x1="0" y1="0" x2="1" y2="0" />')).toThrow(
    'the gradient `g` needs `gradientUnits="userSpaceOnUse"`',
  );
  const user = 'gradientUnits="userSpaceOnUse"';
  expect(paint(`<linearGradient id="g" x1="0" y1="0" x2="1" ${user} />`)).toThrow("the gradient `g` has no `y2`");
  expect(paint(`<linearGradient id="g" x1="0" y1="0" x2="1" y2="0" ${user} gradientTransform="scale(2)" />`)).toThrow(
    "the gradient `g` has a `gradientTransform` or `spreadMethod`",
  );
  expect(paint(`<linearGradient id="g" x1="0" y1="0" x2="1" y2="0" ${user}><stop /></linearGradient>`)).toThrow(
    "the gradient `g` needs two stops",
  );
  expect(() => shapes('<rect width="1" height="1" fill="context-fill" />')).toThrow(
    "the paint `context-fill` is not supported",
  );
});

test("reads an image: its address, box and alignment", () => {
  const found = shapes(
    '<g transform="translate(1 2)"><image x="1" y="1" width="8" height="4" href="data:a" preserveAspectRatio="xMidYMid slice" />' +
      '<image width="2" height="2" href="data:b" /><image width="0" height="2" href="data:c" /><image width="1" height="1" /></g>',
  );
  expect(found).toEqual([
    {
      transform: { ...IDENTITY, tx: 1, ty: 2 },
      image: { href: "data:a", x: 1, y: 1, width: 8, height: 4, align: "xMidYMid", slice: true },
    },
    {
      transform: { ...IDENTITY, tx: 1, ty: 2 },
      image: { href: "data:b", x: 0, y: 0, width: 2, height: 2, align: "xMidYMid", slice: false },
    },
  ]);
});
