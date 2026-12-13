import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * Formats every SVG under the given folders (relative to the brand repository) with the brand repository's own
 * Prettier and configuration (`node_modules/prettier`, `prettier.config.mjs`), so the output passes its
 * `format:check`; `prettier` points at another Prettier command-line file.
 *
 * @example
 * await formatSvgs("/home/ubuntu/source/sharadox-brand-web-library", ["source/icon"]);
 */
export async function formatSvgs(
  repository: string,
  folders: string[],
  prettier = join(repository, "node_modules/prettier/bin/prettier.cjs"),
  command: (program: string, parameters: string[], folder: string) => Promise<unknown> = (
    program,
    parameters,
    folder,
  ) => run(program, parameters, { cwd: folder, maxBuffer: 64 * 1024 * 1024 }),
): Promise<void> {
  await command(
    "node",
    [
      prettier,
      "--write",
      "--no-error-on-unmatched-pattern",
      "--log-level",
      "warn",
      ...folders.map((folder) => join(folder, "**/*.svg")),
    ],
    repository,
  );
}
