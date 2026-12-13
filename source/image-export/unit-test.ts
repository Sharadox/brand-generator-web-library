import { expect, test, vi } from "vitest";
import { exportActions, exportImages, imageName } from "@sharadox/brand-generator-web-library/image-export";

const job = {
  folder: "/brand/source/icon",
  images: [
    { width: 16, height: 16, index: false },
    { width: 1080, height: 1080, index: true },
  ],
  favicon: [16],
};

test("names the main image index.png and the others by their size", () => {
  expect(imageName(job.images[1]!)).toBe("index.png");
  expect(imageName(job.images[0]!)).toBe("16x16.png");
});

test("exports every image of a job from its page in one Inkscape run", () => {
  expect(exportActions(job)).toBe(
    "export-type:png;export-area-page;export-width:16;export-height:16;export-filename:/brand/source/icon/16x16.png;export-do;export-width:1080;export-height:1080;export-filename:/brand/source/icon/index.png;export-do",
  );
});

test("runs Inkscape on each job with its own application ID, then packs the favicon", async () => {
  const command = vi.fn(async () => {});
  const progress = vi.fn();
  await exportImages([job, { ...job, folder: "/brand/source/logotype", favicon: [] }], 2, progress, command);
  const runs = command.mock.calls as unknown as [string, string[], string?][];
  const inkscape = runs.filter(([program]) => program === "inkscape");
  expect(inkscape).toHaveLength(2);
  expect(new Set(inkscape.map(([, parameters]) => parameters[0])).size).toBe(2);
  expect(inkscape.map(([, parameters]) => parameters[2]).sort()).toEqual([
    "/brand/source/icon/inkscape.svg",
    "/brand/source/logotype/inkscape.svg",
  ]);
  expect(runs).toContainEqual(["magick", ["16x16.png", "favicon.ico"], "/brand/source/icon"]);
  expect(progress).toHaveBeenLastCalledWith(2, 2);
});

test("tries a failing Inkscape run 3 times before giving up", async () => {
  let failures = 0;
  const flaky = vi.fn(async () => {
    failures += 1;
    if (failures < 3) throw new Error("crash");
  });
  await exportImages([{ ...job, favicon: [] }], 1, undefined, flaky);
  expect(flaky).toHaveBeenCalledTimes(3);
  const broken = vi.fn(async () => {
    throw new Error("crash");
  });
  await expect(exportImages([job], 0, undefined, broken)).rejects.toThrow(
    "inkscape failed 3 times on /brand/source/icon",
  );
});

test("runs real programs by default", async () => {
  await expect(exportImages([{ folder: "/nowhere", images: [], favicon: [16] }], 1)).rejects.toThrow();
});
