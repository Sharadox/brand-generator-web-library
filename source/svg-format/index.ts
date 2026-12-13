import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * Formats files (paths or patterns relative to the brand repository) with the brand repository's own Prettier and
 * configuration (`node_modules/prettier`, `prettier.config.mjs`), so the output passes its `format:check`; `prettier`
 * points at another Prettier command-line file. Long lists are formatted in batches.
 *
 * @example
 * await formatFiles("/home/ubuntu/source/sharadox-brand-web-library", ["source/icon/**\/*.svg"]);
 */
export async function formatFiles(
  repository: string,
  patterns: string[],
  prettier = join(repository, "node_modules/prettier/bin/prettier.cjs"),
  command: (program: string, parameters: string[], folder: string) => Promise<unknown> = (
    program,
    parameters,
    folder,
  ) => run(program, parameters, { cwd: folder, maxBuffer: 64 * 1024 * 1024 }),
): Promise<void> {
  for (let start = 0; start < patterns.length; start += 500) {
    await command(
      "node",
      [
        prettier,
        "--write",
        "--no-error-on-unmatched-pattern",
        "--log-level",
        "warn",
        ...patterns.slice(start, start + 500),
      ],
      repository,
    );
  }
}
