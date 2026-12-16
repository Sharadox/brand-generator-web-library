import { readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import type { XmlNode } from "@sharadox/brand-generator-web-library/xml-node/type";
import { readXml } from "@sharadox/brand-generator-web-library/xml-read";
import { formatFiles } from "@sharadox/brand-generator-web-library/svg-format";

/**
 * A component's name from its folder under `source/`: every folder name in Pascal case, joined (after `Digit` when
 * it starts with a digit, a digit character's folder).
 *
 * @example
 * componentName(["icon", "rounded", "inherit", "brand"]); // "IconRoundedInheritBrand"
 * componentName(["background", "16x9", "square", "black", "background"]); // "Background16x9SquareBlackBackground"
 */
export function componentName(folder: string[]): string {
  const name = folder
    .flatMap((part) => part.split("-"))
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");
  return /^\p{Nd}/u.test(name) ? `Digit${name}` : name;
}

/** An SVG attribute as a React property name: `fill-rule` → `fillRule`; `xmlns` and `viewBox` as they are. */
function propertyName(name: string): string {
  return name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}

/** The rules of a style sheet, by selector: `a { b: c; }`. */
function readRules(css: string): Map<string, Record<string, string>> {
  return new Map(
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => [
      selector!.replace("@media (prefers-color-scheme: dark)", "").trim(),
      Object.fromEntries(
        body!
          .split(";")
          .filter((declaration) => declaration.includes(":"))
          .map((declaration) => declaration.split(":").map((part) => part.trim())),
      ) as Record<string, string>,
    ]),
  );
}

/** The element a selector of child steps names (`:root > g:first-of-type > rect`). */
function select(root: XmlNode, selector: string): XmlNode {
  let node = root;
  for (const step of selector.split(" > ").slice(1)) {
    const [, name, position] = /^([a-zA-Z]+)(?::first-of-type|:nth-of-type\((\d+)\))?$/.exec(step) ?? [];
    if (!name) throw new Error(`unsupported selector step \`${step}\``);
    const found = node.children.filter((child) => child.name === name)[Number(position ?? 1) - 1];
    if (!found) throw new Error(`no element for \`${selector}\``);
    node = found;
  }
  return node;
}

/** The light and dark colors of an `index.svg`'s `<style>`, per element, as `light-dark()` values. */
function styleColors(root: XmlNode, css: string): Map<XmlNode, Record<string, string>> {
  const [light, dark = ""] = css.split("@media (prefers-color-scheme: dark)") as [string, string?];
  const darkRules = readRules(dark);
  const result = new Map<XmlNode, Record<string, string>>();
  for (const [selector, declarations] of readRules(light)) {
    const other = darkRules.get(selector) ?? {};
    result.set(
      select(root, selector),
      Object.fromEntries(
        Object.entries(declarations).map(([key, value]) => [key, `light-dark(${value}, ${other[key] ?? value})`]),
      ),
    );
  }
  return result;
}

/** An attribute as JSX: a quoted string, or an expression when the value holds a quote or a brace. */
function writeProperty(key: string, value: string): string {
  return /["{}]/.test(value) ? `${propertyName(key)}={${JSON.stringify(value)}}` : `${propertyName(key)}="${value}"`;
}

/** An element as JSX, its light/dark colors as inline styles. */
function jsx(node: XmlNode, colors: Map<XmlNode, Record<string, string>>, root: boolean): string {
  const properties = node.attributes.map(([key, value]) => writeProperty(key, value));
  const style = colors.get(node);
  if (style) {
    properties.push(
      `style={{ ${Object.entries(style)
        .map(([key, value]) => `${propertyName(key)}: "${value}"`)
        .join(", ")} }}`,
    );
  }
  if (root) properties.push("{...named}", "{...properties}");
  const children = node.children.filter(({ name }) => name !== "style");
  const opening = [node.name, ...properties].join(" ");
  if (!children.length) return `<${opening} />`;
  return `<${opening}>${children.map((child) => jsx(child, colors, false)).join("")}</${node.name}>`;
}

/**
 * The React component of an `index.svg`: the drawing as inline SVG (colors of a light/dark style as `light-dark()`,
 * which follows the CSS `color-scheme` where it is drawn), named `label` for assistive technology or hidden from it
 * when there is none, and every other SVG property passed on (a `className`, a size).
 *
 * @example
 * writeComponent(["icon", "square", "black", "brand"], svgText);
 */
export function writeComponent(folder: string[], svg: string): string {
  const root = readXml(svg);
  const style = root.children.find(({ name }) => name === "style");
  const colors = style?.text ? styleColors(root, style.text) : new Map<XmlNode, Record<string, string>>();
  const name = componentName(folder);
  return `import type { SVGProps } from "react";

/**
 * \`source/${folder.join("/")}/index.svg\` as inline SVG. Named \`label\` for assistive technology (hidden from it
 * without one); other properties go to the \`<svg>\` (a \`className\`, a size).
 *
 * @example
 * <${name} label="${folder[0]}" className={styles.image} />
 */
export function ${name}({ label, ...properties }: SVGProps<SVGSVGElement> & { label?: string }) {
  const named = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  return (${jsx(root, colors, true)});
}
`;
}

/**
 * Writes `index.tsx` beside every given `index.svg` folder (absolute paths under the repository's `source/`), then
 * formats them with the brand's Prettier.
 *
 * @example
 * await writeComponents("/home/ubuntu/source/sharadox-brand-web-library", folders);
 */
export async function writeComponents(
  repository: string,
  folders: string[],
  command?: Parameters<typeof formatFiles>[3],
): Promise<void> {
  const source = join(repository, "source");
  for (const folder of folders) {
    const parts = relative(source, folder).split("/");
    writeFileSync(join(folder, "index.tsx"), writeComponent(parts, readFileSync(join(folder, "index.svg"), "utf8")));
  }
  await formatFiles(
    repository,
    folders.map((folder) => join(relative(repository, folder), "index.tsx")),
    undefined,
    command,
  );
}
