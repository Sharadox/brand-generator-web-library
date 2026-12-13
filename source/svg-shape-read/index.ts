import { PathBuilder } from "@sharadox/brand-generator-web-library/path-builder";
import type { PathData } from "@sharadox/brand-generator-web-library/path-builder/type";
import { readSvgColor } from "@sharadox/brand-generator-web-library/svg-color-read";
import type { SvgColor } from "@sharadox/brand-generator-web-library/svg-color-read/type";
import { convertSvgPath } from "@sharadox/brand-generator-web-library/svg-path-convert";
import { readSvg } from "@sharadox/brand-generator-web-library/svg-read";
import type { SvgElement } from "@sharadox/brand-generator-web-library/svg-read/type";
import type {
  Shape,
  ShapeFill,
  ShapeGradient,
  ShapeImage,
  ShapePaint,
  ShapeStroke,
} from "@sharadox/brand-generator-web-library/svg-shape-read/type";
import { concatenateTransforms, IDENTITY, readSvgTransform } from "@sharadox/brand-generator-web-library/transform";
import type { Transform } from "@sharadox/brand-generator-web-library/transform/type";

const f32 = Math.fround;

/** The shapes usvg draws. */
const SHAPES = new Set(["rect", "circle", "ellipse", "line", "path"]);
/** The elements usvg draws that this port does not support. */
const UNSUPPORTED = new Set(["use", "switch", "text", "polyline", "polygon", "a"]);
/** A number as svgtypes reads it. */
const NUMBER = "[+-]?(?:[0-9]+(?:\\.[0-9]*)?|\\.[0-9]+)(?:[eE][+-]?[0-9]+)?";
/** The color black, opaque. */
const BLACK: SvgColor = [0, 0, 0, 255];
/** A length: a number and an optional unit. */
const LENGTH = new RegExp(`^\\s*(${NUMBER})(%|em|ex|px|in|cm|mm|pt|pc)?\\s*$`);

/**
 * Reads the visible paths of an SVG exactly like usvg 0.51 resolves them (tiny-skia paths in f32, absolute transforms
 * composed in f32, fills and strokes with their inherited presentation attributes), in drawing order. Elements usvg
 * drops are dropped the same way: `display="none"`, invalid transforms, shapes of no size, paths with neither a fill
 * nor a stroke, hidden ones.
 *
 * Supported: the root `svg` (with `viewBox`, `width`, `height`, `preserveAspectRatio`), `g`, `rect` (rounded too),
 * `circle`, `ellipse`, `line`, `path` and `image` (with an `href`); plain colors and linear gradients in user space;
 * lengths without a unit or in pixels.
 *
 * @param svg - The SVG document.
 * @returns The shapes.
 * @throws When the SVG uses something this port does not support (CSS, `inherit`, other elements, units, paint
 * servers, markers, clip paths, masks, filters, group opacity).
 * @example
 * readSvgShapes('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2 2"><rect width="2" height="2" /></svg>');
 * // [{ path: { verbs: ["move", "line", "line", "line", "close"], … }, transform: IDENTITY, fill: { rgb: [0, 0, 0], … } }]
 */
export function readSvgShapes(svg: string): (Shape | ShapeImage)[] {
  const root = readSvg(svg);
  checkSupported(root);
  const shapes: (Shape | ShapeImage)[] = [];
  if (root.attributes.get("display") === "none") {
    return shapes;
  }
  if (root.attributes.has("transform")) {
    throw new Error("a `transform` on the root `svg` is not supported");
  }
  convertElement(root, rootTransform(root), shapes);
  return shapes;
}

/** Refuses what this port does not support anywhere in the document. */
function checkSupported(element: SvgElement): void {
  if (element.name === "style") {
    throw new Error("CSS is not supported");
  }
  for (const [name, value] of element.attributes) {
    if (name === "style" || value.trim() === "inherit") {
      throw new Error(`the attribute \`${name}="${value}"\` is not supported`);
    }
  }
  element.children.forEach(checkSupported);
}

/** usvg's root transform: the `viewBox` mapped onto the SVG's size. */
function rootTransform(root: SvgElement): Transform {
  const viewBoxText = root.attributes.get("viewBox");
  const viewBox = viewBoxText === undefined ? undefined : readViewBox(viewBoxText);
  const width = readLength(root, "width");
  const height = readLength(root, "height");
  if (viewBox === undefined) {
    if (width === undefined || height === undefined || width.unit === "%" || height.unit === "%") {
      throw new Error("an SVG without a `viewBox` needs a `width` and a `height`");
    }
    checkSize(userLength(width), userLength(height));
    return IDENTITY;
  }
  const [x, y, viewBoxWidth, viewBoxHeight] = viewBox;
  const resolvedWidth =
    width === undefined || width.unit === "%"
      ? f32(viewBoxWidth * f32(f32(width?.number ?? 100) / 100))
      : userLength(width);
  const resolvedHeight =
    height === undefined || height.unit === "%"
      ? f32(viewBoxHeight * f32(f32(height?.number ?? 100) / 100))
      : userLength(height);
  let sizeWidth = resolvedWidth;
  let sizeHeight = resolvedHeight;
  if (width !== undefined && height === undefined) {
    sizeHeight = f32(f32(viewBoxHeight * resolvedWidth) / viewBoxWidth);
  } else if (width === undefined && height !== undefined) {
    sizeWidth = f32(f32(viewBoxWidth * resolvedHeight) / viewBoxHeight);
  }
  checkSize(sizeWidth, sizeHeight);
  return viewBoxTransform(root, [x, y, viewBoxWidth, viewBoxHeight], sizeWidth, sizeHeight);
}

/** Refuses an SVG size that is not positive and finite (usvg's `InvalidSize`). */
function checkSize(width: number, height: number): void {
  if (!isValidLength(width) || !isValidLength(height)) {
    throw new Error("the SVG has no size");
  }
}

/** A `viewBox` in f32, or `undefined` when it does not parse or has no size. */
function readViewBox(text: string): [number, number, number, number] | undefined {
  const values = text
    .trim()
    .split(/[\s,]+/)
    .map((value) => (new RegExp(`^${NUMBER}$`).test(value) ? f32(Number(value)) : NaN));
  if (values.length !== 4 || !values.every(Number.isFinite) || !(values[2]! > 0 && values[3]! > 0)) {
    return undefined;
  }
  return values as [number, number, number, number];
}

/** usvg's `ViewBox::to_transform` with the root's `preserveAspectRatio`. */
function viewBoxTransform(
  root: SvgElement,
  [x, y, width, height]: [number, number, number, number],
  sizeWidth: number,
  sizeHeight: number,
): Transform {
  const [align, slice] = readAspectRatio(root.attributes.get("preserveAspectRatio") ?? "");
  let scaleX = f32(sizeWidth / width);
  let scaleY = f32(sizeHeight / height);
  if (align !== "none") {
    const scale = slice ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);
    scaleX = scale;
    scaleY = scale;
  }
  const left = f32(-x * scaleX);
  const top = f32(-y * scaleY);
  const extraWidth = f32(sizeWidth - f32(width * scaleX));
  const extraHeight = f32(sizeHeight - f32(height * scaleY));
  const alignX = align === "none" ? "Min" : align.slice(1, 4);
  const alignY = align === "none" ? "Min" : align.slice(5, 8);
  return {
    sx: scaleX,
    ky: 0,
    kx: 0,
    sy: scaleY,
    tx: alignX === "Min" ? left : alignX === "Mid" ? f32(left + f32(extraWidth / 2)) : f32(left + extraWidth),
    ty: alignY === "Min" ? top : alignY === "Mid" ? f32(top + f32(extraHeight / 2)) : f32(top + extraHeight),
  };
}

/** svgtypes' `AspectRatio`: the alignment and whether it slices; `xMidYMid meet` when absent or invalid. */
function readAspectRatio(text: string): [string, boolean] {
  const parts = text.trim().split(/\s+/);
  if (parts[0] === "defer") {
    parts.shift();
  }
  const [align = "", fit = "meet", ...rest] = parts;
  const valid = /^(?:none|x(?:Min|Mid|Max)Y(?:Min|Mid|Max))$/.test(align) && /^(?:meet|slice)$/.test(fit);
  return valid && rest.length === 0 ? [align, fit === "slice"] : ["xMidYMid", false];
}

/** usvg's `convert_element` and `convert_group`: an element and its children, into shapes. */
function convertElement(element: SvgElement, parentTransform: Transform, shapes: (Shape | ShapeImage)[]): void {
  const name = element.name;
  const isRoot = element.parent === undefined;
  if (UNSUPPORTED.has(name) || (name === "svg" && !isRoot)) {
    throw new Error(`the element <${name}> is not supported`);
  }
  if (!SHAPES.has(name) && name !== "g" && name !== "svg" && name !== "image") {
    return;
  }
  const transformText = element.attributes.get("transform");
  const transform = transformText === undefined || isRoot ? IDENTITY : readSvgTransform(transformText);
  if (element.attributes.get("display") === "none" || transform === null) {
    return;
  }
  checkGroup(element);
  const absoluteTransform = concatenateTransforms(parentTransform, transform ?? IDENTITY);
  if (name === "g" || name === "svg") {
    for (const child of element.children) {
      convertElement(child, absoluteTransform, shapes);
    }
    return;
  }
  if (name === "image") {
    const href = element.attributes.get("href");
    const [width, height] = [userLengthOf(element, "width"), userLengthOf(element, "height")];
    if (href !== undefined && isValidLength(width) && isValidLength(height)) {
      const [align, slice] = readAspectRatio(element.attributes.get("preserveAspectRatio") ?? "");
      const [x, y] = [userLengthOf(element, "x"), userLengthOf(element, "y")];
      shapes.push({ transform: absoluteTransform, image: { href, x, y, width, height, align, slice } });
    }
    return;
  }
  const path = convertShape(element);
  if (path !== undefined) {
    convertPath(element, path, absoluteTransform, shapes);
  }
}

/** Refuses what would give the element's group an effect print does not support. */
function checkGroup(element: SvgElement): void {
  for (const name of ["clip-path", "mask", "filter"]) {
    const value = element.attributes.get(name);
    if (value !== undefined && value.trim() !== "none") {
      throw new Error(`\`${name}\` is not supported`);
    }
  }
  const opacity = readOpacity(element, "opacity");
  const required = element.name === "g" ? opacity !== 1 : !approximatelyEqual(opacity, 1);
  if (required) {
    throw new Error("group opacity is not supported");
  }
}

/** usvg's `shapes::convert`: an element's path. */
function convertShape(element: SvgElement): PathData | undefined {
  switch (element.name) {
    case "rect":
      return convertRectangle(element);
    case "circle": {
      const radius = userLengthOf(element, "r");
      return isValidLength(radius)
        ? ellipsePath(userLengthOf(element, "cx"), userLengthOf(element, "cy"), radius, radius)
        : undefined;
    }
    case "ellipse": {
      const [radiusX, radiusY] = resolveRadii(element);
      return isValidLength(radiusX) && isValidLength(radiusY)
        ? ellipsePath(userLengthOf(element, "cx"), userLengthOf(element, "cy"), radiusX, radiusY)
        : undefined;
    }
    case "line": {
      const builder = new PathBuilder();
      builder.moveTo(userLengthOf(element, "x1"), userLengthOf(element, "y1"));
      builder.lineTo(userLengthOf(element, "x2"), userLengthOf(element, "y2"));
      return builder.finish();
    }
    default: {
      const data = element.attributes.get("d");
      return data === undefined ? undefined : convertSvgPath(data);
    }
  }
}

/** usvg's `convert_rect`: a rectangle, rounded when it has a radius. */
function convertRectangle(element: SvgElement): PathData | undefined {
  const width = userLengthOf(element, "width");
  const height = userLengthOf(element, "height");
  if (!isValidLength(width) || !isValidLength(height)) {
    return undefined;
  }
  const x = userLengthOf(element, "x");
  const y = userLengthOf(element, "y");
  let [radiusX, radiusY] = resolveRadii(element);
  radiusX = Math.min(radiusX, f32(width / 2));
  radiusY = Math.min(radiusY, f32(height / 2));
  if (approximatelyEqual(radiusX, 0)) {
    const right = f32(width + x);
    const bottom = f32(height + y);
    if (![x, y, right, bottom, f32(right - x), f32(bottom - y)].every(Number.isFinite)) {
      return undefined;
    }
    return PathBuilder.fromRectangle(x, y, right, bottom);
  }
  const builder = new PathBuilder();
  builder.moveTo(f32(x + radiusX), y);
  builder.lineTo(f32(f32(x + width) - radiusX), y);
  builder.arcTo(radiusX, radiusY, 0, false, true, f32(x + width), f32(y + radiusY));
  builder.lineTo(f32(x + width), f32(f32(y + height) - radiusY));
  builder.arcTo(radiusX, radiusY, 0, false, true, f32(f32(x + width) - radiusX), f32(y + height));
  builder.lineTo(f32(x + radiusX), f32(y + height));
  builder.arcTo(radiusX, radiusY, 0, false, true, x, f32(f32(y + height) - radiusY));
  builder.lineTo(x, f32(y + radiusY));
  builder.arcTo(radiusX, radiusY, 0, false, true, f32(x + radiusX), y);
  builder.close();
  return builder.finish();
}

/** usvg's `ellipse_to_path`. */
function ellipsePath(centerX: number, centerY: number, radiusX: number, radiusY: number): PathData | undefined {
  const builder = new PathBuilder();
  builder.moveTo(f32(centerX + radiusX), centerY);
  builder.arcTo(radiusX, radiusY, 0, false, true, centerX, f32(centerY + radiusY));
  builder.arcTo(radiusX, radiusY, 0, false, true, f32(centerX - radiusX), centerY);
  builder.arcTo(radiusX, radiusY, 0, false, true, centerX, f32(centerY - radiusY));
  builder.arcTo(radiusX, radiusY, 0, false, true, f32(centerX + radiusX), centerY);
  builder.close();
  return builder.finish();
}

/** usvg's `resolve_rx_ry`: negative radii are dropped, and a missing one takes the other's value. */
function resolveRadii(element: SvgElement): [number, number] {
  const valid = (name: string): number | undefined => {
    const length = readLength(element, name);
    return length === undefined || length.number < 0 || Object.is(length.number, -0) ? undefined : userLength(length);
  };
  const radiusX = valid("rx");
  const radiusY = valid("ry");
  return [radiusX ?? radiusY ?? 0, radiusY ?? radiusX ?? 0];
}

/** usvg's `convert_path`: a path with its fill and stroke, unless it is invisible. */
function convertPath(element: SvgElement, path: PathData, transform: Transform, shapes: (Shape | ShapeImage)[]): void {
  for (const name of ["marker-start", "marker-mid", "marker-end"]) {
    const value = findAttribute(element, name);
    if (value !== undefined && value.trim() !== "none") {
      throw new Error("markers are not supported");
    }
  }
  const fill = resolveFill(element);
  const stroke = resolveStroke(element);
  const visibility = findAttribute(element, "visibility") ?? "visible";
  if ((fill === undefined && stroke === undefined) || (visibility !== "visible" && isVisibility(visibility))) {
    return;
  }
  shapes.push({ path, transform, ...(fill && { fill }), ...(stroke && { stroke }) });
}

/** Whether a value is a valid `visibility` (an invalid one counts as `visible`). */
function isVisibility(value: string): boolean {
  return value === "hidden" || value === "collapse";
}

/** usvg's `resolve_fill`. */
function resolveFill(element: SvgElement): ShapeFill | undefined {
  const value = findAttribute(element, "fill");
  const paint =
    value === undefined ? { rgb: [0, 0, 0] as [number, number, number], opacity: 1 } : readPaint(element, value, true);
  if (paint === undefined) {
    return undefined;
  }
  const rule = findAttribute(element, "fill-rule");
  return {
    rgb: paint.rgb,
    opacity: f32(paint.opacity * findOpacity(element, "fill-opacity")),
    rule: rule === "evenodd" ? "evenodd" : "nonzero",
    ...(paint.gradient && { gradient: paint.gradient }),
  };
}

/** usvg's `resolve_stroke`. */
function resolveStroke(element: SvgElement): ShapeStroke | undefined {
  const value = findAttribute(element, "stroke");
  const paint = value === undefined ? undefined : readPaint(element, value, false);
  if (paint === undefined) {
    return undefined;
  }
  const width = resolveLength(element, "stroke-width", 1);
  if (!isValidLength(width)) {
    return undefined;
  }
  const miterLimitText = findAttribute(element, "stroke-miterlimit");
  const miterLimit =
    miterLimitText !== undefined && new RegExp(`^\\s*${NUMBER}\\s*$`).test(miterLimitText)
      ? f32(Number(miterLimitText))
      : 4;
  const lineCap = findAttribute(element, "stroke-linecap");
  const lineJoin = findAttribute(element, "stroke-linejoin");
  const dashArray = readDashArray(element);
  return {
    rgb: paint.rgb,
    opacity: f32(paint.opacity * findOpacity(element, "stroke-opacity")),
    width,
    lineCap: lineCap === "round" || lineCap === "square" ? lineCap : "butt",
    lineJoin: lineJoin === "miter-clip" || lineJoin === "round" || lineJoin === "bevel" ? lineJoin : "miter",
    miterLimit: Math.max(miterLimit, 1),
    ...(dashArray && { dashArray }),
    dashOffset: resolveLength(element, "stroke-dashoffset", 0),
    ...(paint.gradient && { gradient: paint.gradient }),
  };
}

/** usvg's `conv_dasharray`: the dash lengths, doubled when odd; none when negative or adding up to zero. */
function readDashArray(element: SvgElement): number[] | undefined {
  const text = findAttribute(element, "stroke-dasharray");
  if (text === undefined) {
    return undefined;
  }
  const list: number[] = [];
  for (const item of text.trim().split(/\s*,\s*|\s+/)) {
    const length = parseLength(item);
    if (length === undefined) {
      break;
    }
    list.push(userLength(length));
  }
  if (list.some((value) => value < 0 || Object.is(value, -0))) {
    return undefined;
  }
  const sum = list.reduce((total, value) => f32(total + value), 0);
  if (approximatelyEqual(sum, 0)) {
    return undefined;
  }
  return list.length % 2 === 0 ? list : [...list, ...list];
}

/** svgtypes' `Paint` as usvg converts it: a plain color and its alpha, or `undefined` for none. */
function readPaint(element: SvgElement, value: string, isFill: boolean): ShapePaint | undefined {
  const text = value.trim();
  if (text === "none") {
    return undefined;
  }
  const url = /^url\(\s*#([^)\s]+)\s*\)$/.exec(text);
  if (url) {
    const gradient = readGradient(element, text, url[1]!);
    return { rgb: gradient.stops[0]!.rgb, opacity: 1, gradient };
  }
  if (text.startsWith("url(") || text === "context-fill" || text === "context-stroke") {
    throw new Error(`the paint \`${text}\` is not supported`);
  }
  const color =
    text === "currentColor" ? (readSvgColor(findAttribute(element, "color") ?? "black") ?? BLACK) : readSvgColor(text);
  if (color === undefined) {
    return isFill ? { rgb: [0, 0, 0], opacity: 1 } : undefined;
  }
  return { rgb: [color[0], color[1], color[2]], opacity: f32(color[3] / 255) };
}

/** The element with an `id` in an element's document. */
function findById(element: SvgElement, id: string): SvgElement | undefined {
  let root = element;
  while (root.parent !== undefined) root = root.parent;
  const search = (node: SvgElement): SvgElement | undefined =>
    node.attributes.get("id") === id ? node : node.children.map(search).find((found) => found !== undefined);
  return search(root);
}

/** A linear gradient paint in user space (the only kind print draws), its line and its stops. */
function readGradient(element: SvgElement, text: string, id: string): ShapeGradient {
  const gradient = findById(element, id);
  if (gradient === undefined) throw new Error(`the paint \`${text}\` is not found`);
  if (gradient.name !== "linearGradient") throw new Error(`the paint \`${text}\` is not a linear gradient`);
  if (gradient.attributes.get("gradientUnits") !== "userSpaceOnUse") {
    throw new Error(`the gradient \`${id}\` needs \`gradientUnits="userSpaceOnUse"\``);
  }
  if (gradient.attributes.has("gradientTransform") || gradient.attributes.has("spreadMethod")) {
    throw new Error(`the gradient \`${id}\` has a \`gradientTransform\` or \`spreadMethod\``);
  }
  const line = (["x1", "y1", "x2", "y2"] as const).map((name) => {
    const length = readLength(gradient, name);
    if (length === undefined) throw new Error(`the gradient \`${id}\` has no \`${name}\``);
    return userLength(length);
  }) as [number, number, number, number];
  let previous = 0;
  const stops = gradient.children
    .filter(({ name }) => name === "stop")
    .map((stop) => {
      const offset = readOpacity(stop, "offset");
      previous = Math.max(previous, stop.attributes.has("offset") ? offset : 0);
      const color = readSvgColor(stop.attributes.get("stop-color") ?? "black") ?? BLACK;
      return {
        offset: previous,
        rgb: [color[0], color[1], color[2]] as [number, number, number],
        opacity: f32(readOpacity(stop, "stop-opacity") * f32(color[3] / 255)),
      };
    });
  if (stops.length < 2) throw new Error(`the gradient \`${id}\` needs two stops`);
  return { line, stops };
}

/** An inheritable presentation attribute: the element's own value, or its nearest ancestor's. */
function findAttribute(element: SvgElement, name: string): string | undefined {
  for (let node: SvgElement | undefined = element; node !== undefined; node = node.parent) {
    const value = node.attributes.get(name);
    if (value !== undefined) {
      return value;
    }
  }
  return undefined;
}

/** usvg's `resolve_length`: the nearest length of an inheritable attribute, or a default. */
function resolveLength(element: SvgElement, name: string, fallback: number): number {
  for (let node: SvgElement | undefined = element; node !== undefined; node = node.parent) {
    if (node.attributes.has(name)) {
      const length = readLength(node, name);
      return length === undefined ? fallback : userLength(length);
    }
  }
  return fallback;
}

/** An inheritable opacity (`fill-opacity`, `stroke-opacity`), 1 when absent or invalid. */
function findOpacity(element: SvgElement, name: string): number {
  for (let node: SvgElement | undefined = element; node !== undefined; node = node.parent) {
    if (node.attributes.has(name)) {
      return readOpacity(node, name);
    }
  }
  return 1;
}

/** usvg's `Opacity` attribute: a number or a percentage, clamped to 0–1 (1 when absent or invalid). */
function readOpacity(element: SvgElement, name: string): number {
  const length = readLength(element, name);
  if (length === undefined || (length.unit !== undefined && length.unit !== "%")) {
    return 1;
  }
  const value = length.unit === "%" ? f32(f32(length.number) / 100) : f32(length.number);
  return Math.min(1, Math.max(0, value));
}

/** A length attribute of an element, or `undefined` when absent or invalid. */
function readLength(element: SvgElement, name: string): { number: number; unit?: string } | undefined {
  const text = element.attributes.get(name);
  return text === undefined ? undefined : parseLength(text);
}

/** svgtypes' `Length`: a number and an optional unit. */
function parseLength(text: string): { number: number; unit?: string } | undefined {
  const match = LENGTH.exec(text);
  if (match === null) {
    return undefined;
  }
  return { number: Number(match[1]), ...(match[2] !== undefined && { unit: match[2] }) };
}

/** An element's length in user units (default 0). */
function userLengthOf(element: SvgElement, name: string): number {
  const length = readLength(element, name);
  return length === undefined ? 0 : userLength(length);
}

/** A length in user units, in f32: only unitless and pixel lengths are supported. */
function userLength(length: { number: number; unit?: string }): number {
  if (length.unit !== undefined && length.unit !== "px") {
    throw new Error(`the unit \`${length.unit}\` is not supported`);
  }
  return f32(length.number);
}

/** usvg's `is_valid_length`: positive and finite. */
function isValidLength(value: number): boolean {
  return value > 0 && Number.isFinite(value);
}

/**
 * float-cmp's `approx_eq_ulps(…, 4)` for f32 values that are never negative here (opacities, radii, dash sums): equal,
 * or at most 4 representations apart.
 */
function approximatelyEqual(a: number, b: number): boolean {
  const bits = new Int32Array(new Float32Array([a, b]).buffer);
  return a === b || Math.abs(bits[0]! - bits[1]!) <= 4;
}
