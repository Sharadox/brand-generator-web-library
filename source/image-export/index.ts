import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Image, ImageJob } from "@sharadox/brand-generator-web-library/image-export/type";

const run = promisify(execFile);

/**
 * An image's file name: `index.png`, or `<width>x<height>.png`.
 *
 * @example
 * imageName({ width: 16, height: 16, index: false }); // "16x16.png"
 */
export function imageName({ width, height, index }: Image): string {
  return index ? "index.png" : `${width}x${height}.png`;
}

/**
 * The Inkscape actions that export a job's PNGs from its page.
 *
 * @example
 * exportActions({ folder: "/brand/source/icon/square/black/brand", images: [{ width: 1080, height: 1080, index: true }], favicon: [] });
 */
export function exportActions(job: ImageJob): string {
  const actions = ["export-type:png", "export-area-page"];
  for (const image of job.images) {
    actions.push(
      `export-width:${image.width}`,
      `export-height:${image.height}`,
      `export-filename:${join(job.folder, imageName(image))}`,
      "export-do",
    );
  }
  return actions.join(";");
}

let instance = 0;

/**
 * Exports every job's PNGs from its `inkscape.svg` with the Inkscape command line, `workers` at a time (each run with
 * its own application ID: parallel instances sharing one crash; a failing run is tried 3 times), then packs each
 * favicon with ImageMagick (`magick`). `progress` is told how many jobs are done.
 *
 * @example
 * await exportImages(jobs, 4);
 */
export async function exportImages(
  jobs: ImageJob[],
  workers: number,
  progress: (done: number, total: number) => void = () => {},
  command: (program: string, parameters: string[], folder?: string) => Promise<unknown> = (
    program,
    parameters,
    folder,
  ) => run(program, parameters, { cwd: folder, maxBuffer: 64 * 1024 * 1024 }),
): Promise<void> {
  const queue = [...jobs];
  let done = 0;
  const work = async () => {
    for (let job = queue.pop(); job; job = queue.pop()) {
      for (let attempt = 1; ; attempt++) {
        instance += 1;
        try {
          await command("inkscape", [
            `--app-id-tag=generator${process.pid}x${instance}`,
            `--actions=${exportActions(job)}`,
            join(job.folder, "inkscape.svg"),
          ]);
          break;
        } catch (error) {
          if (attempt === 3) throw new Error(`inkscape failed 3 times on ${job.folder}`, { cause: error });
        }
      }
      if (job.favicon.length) {
        await command("magick", [...job.favicon.map((side) => `${side}x${side}.png`), "favicon.ico"], job.folder);
      }
      done += 1;
      progress(done, jobs.length);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, workers) }, work));
}
