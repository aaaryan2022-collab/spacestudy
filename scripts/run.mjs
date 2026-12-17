import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import { loadEnv } from "./loadEnv.mjs";

/**
 * Wrapper so Prisma and tsx both see the repo-root .env without relying on a
 * runtime flag that behaves differently across Windows shells.
 *
 *   node scripts/run.mjs [--cwd apps/api] <bin> [args...]
 */
const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
loadEnv(repoRoot);

let argv = process.argv.slice(2);
let cwd = repoRoot;
if (argv[0] === "--cwd") {
  cwd = resolve(repoRoot, argv[1]);
  argv = argv.slice(2);
}

const [command, ...args] = argv;
const require = createRequire(import.meta.url);

function binPath(name) {
  // `node` and `npm` are the runtime itself, not an installed bin.
  if (name === "node") return process.execPath;
  const pkg = require.resolve(`${name}/package.json`, { paths: [repoRoot] });
  const meta = require(pkg);
  const entry = typeof meta.bin === "string" ? meta.bin : meta.bin?.[name];
  if (!entry) throw new Error(`${name} has no runnable bin entry`);
  return resolve(dirname(pkg), entry);
}

const bin = binPath(command);
// Plain `node` runs a script path; everything else is a bin entry plus its args.
const isNode = command === "node";
const result = spawnSync(
  process.execPath,
  isNode ? args : [bin, ...args],
  { stdio: "inherit", cwd },
);

if (result.error) console.error(result.error);
process.exit(result.status ?? 1);
