#!/usr/bin/env node
// Writes docs/INDEX.md: every document with its headings and their line numbers, so a reader (or Claude) can read the
// section it needs instead of a whole long file. No dependencies, no network.
//
//   node scripts/docs-index.mjs            write docs/INDEX.md
//   node scripts/docs-index.mjs --check    fail when it is out of date
import {
  existsSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const FOLDER = "docs";
const INDEX = "docs/INDEX.md";

function documents(root, folder) {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = `${folder}/${entry.name}`;
      if (entry.isDirectory())
        return entry.name === "node_modules" ? [] : documents(root, path);
      return path.endsWith(".md") &&
        !path.endsWith(".local.md") &&
        path !== INDEX
        ? [path]
        : [];
    },
  );
}

/** Headings (levels 1 to 3) with their line numbers; lines inside code blocks are not headings. */
export function headings(text) {
  const found = [];
  let fenced = false;
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const match = !fenced && /^(#{1,3})\s+(.+?)\s*#*$/.exec(line);
    if (match)
      found.push({ line: i + 1, level: match[1].length, title: match[2] });
  });
  return found;
}

export function buildIndex(root) {
  const parts = [
    "# Docs index",
    "",
    "Made by `node scripts/docs-index.mjs`; do not edit. Find the heading here, then read that part of the file only.",
  ];
  if (!existsSync(join(root, FOLDER))) return `${parts.join("\n")}\n`;
  for (const path of documents(root, FOLDER).sort()) {
    const text = readFileSync(join(root, path), "utf8");
    parts.push(
      "",
      `## ${path} (${text.replace(/\r?\n$/, "").split(/\r?\n/).length} lines)`,
      "",
    );
    for (const h of headings(text))
      parts.push(`${"  ".repeat(h.level - 1)}- ${h.line}: ${h.title}`);
  }
  return `${parts.join("\n")}\n`;
}

/** True when docs/INDEX.md matches the documents as they are now. */
export function isCurrent(root) {
  const path = join(root, INDEX);
  return (
    existsSync(path) &&
    readFileSync(path, "utf8").replace(/\r\n/g, "\n") === buildIndex(root)
  );
}

/** True when this file is the program Node was started with. Both sides are real paths: the typed one may go through a link. */
function startedDirectly() {
  const started = process.argv[1];
  if (!started) return false;
  try {
    return (
      realpathSync(started) === realpathSync(fileURLToPath(import.meta.url))
    );
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return false;
    throw error;
  }
}

if (startedDirectly()) {
  const root = process.cwd();
  if (process.argv.includes("--check")) {
    if (!isCurrent(root)) {
      console.error(
        `${INDEX} is out of date. Run: node scripts/docs-index.mjs`,
      );
      process.exitCode = 1;
    }
  } else if (!existsSync(join(root, FOLDER))) {
    console.error(`There is no ${FOLDER}/ folder here.`);
    process.exitCode = 1;
  } else {
    writeFileSync(join(root, INDEX), buildIndex(root));
    console.log(`Wrote ${INDEX}.`);
  }
}
