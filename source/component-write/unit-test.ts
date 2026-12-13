import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import { componentName, writeComponent, writeComponents } from "@sharadox/brand-generator-web-library/component-write";

const inherit = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill-rule="evenodd">
  <style>
    :root > g:first-of-type {
      fill: rgb(0 0 0);
    }

    :root > g:first-of-type > rect:nth-of-type(2) {
      fill: rgb(255 255 255);
      stroke: rgb(1 2 3);
    }

    @media (prefers-color-scheme: dark) {
      :root > g:first-of-type {
        fill: rgb(255 255 255);
      }
    }
  </style>
  <g><rect x="0" /><rect x="1" /></g>
  <g data-name='say "hi"'></g>
</svg>`;

test("names a component after its folder, every word in Pascal case", () => {
  expect(componentName(["icon", "rounded", "inherit", "brand"])).toBe("IconRoundedInheritBrand");
  expect(componentName(["design", "name", "left-to-right", "16x9"])).toBe("DesignNameLeftToRight16x9");
  // A digit's folder starts with a digit: the name starts with "Digit".
  expect(componentName(["5", "left-to-right", "sans-serif"])).toBe("Digit5LeftToRightSansSerif");
});

test("writes a component drawing the SVG inline, with light-dark() colors instead of the style sheet", () => {
  const component = writeComponent(["icon", "square", "inherit", "brand"], inherit);
  expect(component).toContain("export function IconSquareInheritBrand({ label, ...properties }");
  expect(component).toContain(
    `<svg viewBox="0 0 32 32" fillRule="evenodd" {...named} {...properties}><g style={{ fill: "light-dark(rgb(0 0 0), rgb(255 255 255))" }}><rect x="0" /><rect x="1" style={{ fill: "light-dark(rgb(255 255 255), rgb(255 255 255))", stroke: "light-dark(rgb(1 2 3), rgb(1 2 3))" }} /></g><g dataName={"say \\"hi\\""} /></svg>`,
  );
  expect(component).not.toContain("<style");
});

test("writes a component of an SVG without a style sheet", () => {
  expect(writeComponent(["name"], `<svg viewBox="0 0 1 1"><path d="M 0 0" /></svg>`)).toContain(
    `<svg viewBox="0 0 1 1" {...named} {...properties}><path d="M 0 0" /></svg>`,
  );
});

test("refuses a style sheet it cannot place on an element", () => {
  const sheet = (selector: string) => `<svg><style>${selector} { fill: red; }</style><g /></svg>`;
  expect(() => writeComponent(["x"], sheet(":root > g + g"))).toThrow("unsupported selector step `g + g`");
  expect(() => writeComponent(["x"], sheet(":root > rect"))).toThrow("no element for `:root > rect`");
});

test("writes index.tsx beside every index.svg and formats them", async () => {
  const repository = mkdtempSync(join(tmpdir(), "component-write-"));
  const folder = join(repository, "source/name");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "index.svg"), `<svg viewBox="0 0 1 1"><path d="M 0 0" /></svg>`);
  const command = vi.fn(async () => {});
  await writeComponents(repository, [folder], command);
  expect(readFileSync(join(folder, "index.tsx"), "utf8")).toContain("export function Name(");
  expect(command).toHaveBeenCalledWith(
    "node",
    expect.arrayContaining(["--write", "source/name/index.tsx"]),
    repository,
  );
});

test("writes paint servers, photos and clip paths: their stop colors as light-dark() values, their attributes in JSX", () => {
  const svg = `<svg viewBox="0 0 2 2" fill="url(#brand-inherit)">
  <style>
    :root > defs > linearGradient > stop { stop-color: rgb(0 0 0); }

    @media (prefers-color-scheme: dark) {
      :root > defs > linearGradient > stop { stop-color: rgb(255 255 255); }
    }
  </style>
  <defs><linearGradient id="brand-inherit" gradientUnits="userSpaceOnUse"><stop offset="0" stop-opacity="0.5" /></linearGradient></defs>
  <g clip-path="url(#corner)"><clipPath id="corner"><rect x="0" /></clipPath><image href="data:image/jpeg;base64,AA==" preserveAspectRatio="xMidYMid slice" /></g>
</svg>`;
  expect(writeComponent(["icon", "square", "inherit", "brand"], svg)).toContain(
    `<defs><linearGradient id="brand-inherit" gradientUnits="userSpaceOnUse"><stop offset="0" stopOpacity="0.5" style={{ stopColor: "light-dark(rgb(0 0 0), rgb(255 255 255))" }} /></linearGradient></defs><g clipPath="url(#corner)"><clipPath id="corner"><rect x="0" /></clipPath><image href="data:image/jpeg;base64,AA==" preserveAspectRatio="xMidYMid slice" /></g>`,
  );
});
