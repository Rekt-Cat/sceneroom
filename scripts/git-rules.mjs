#!/usr/bin/env node
// Checks commit messages, pull request titles and branch names against the rules in CLAUDE.md ("Git workflow").
// No dependencies, so the same file runs in the Git hooks (.husky/commit-msg, pre-push) and in CI (the pr-checks job).
//
//   node scripts/git-rules.mjs --message <file>                  one commit message (the file Git passes to commit-msg)
//   node scripts/git-rules.mjs --title "<text>"                  a pull request title
//   node scripts/git-rules.mjs --branch <name>                   a branch name
//   node scripts/git-rules.mjs --range <base>..<head> [--exclude <sha>]   every new commit message in a range
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const COMMIT_TYPES = [
  "feat",
  "fix",
  "docs",
  "refactor",
  "test",
  "perf",
  "build",
  "ci",
  "chore",
  "revert",
];
export const BRANCH_TYPES = ["feat", "fix", "docs", "refactor", "chore"];
export const TITLE_MAX = 72;
export const SLUG_MAX = 40;

// These types must explain themselves in a body (why, what, tests, risk)
const BODY_REQUIRED = new Set(["feat", "fix", "refactor", "perf", "revert"]);
// Messages Git or tools write themselves
const PASS_THROUGH = [/^Merge /, /^Revert "/, /^fixup! /, /^squash! /];
const FORBIDDEN_LINES = [
  {
    pattern: /^co-authored-by:/i,
    problem:
      'The message has a "Co-Authored-By" line (not allowed in this project).',
  },
  {
    pattern: /generated with/i,
    problem:
      'The message has a "Generated with" line (not allowed in this project).',
  },
];
// Past or third-person first words ("added", "fixes"): the title is written in the imperative ("add", "fix")
const NOT_IMPERATIVE =
  /^(added|adds|adding|fixed|fixes|fixing|updated|updates|updating|removed|removes|removing|changed|changes|changing)$/i;
const TITLE_PATTERN =
  /^(?<type>[a-z]+)(?:\((?<scope>[a-z0-9-]+)\))?(?<bang>!)?: (?<subject>.+)$/;
const BRANCH_PATTERN = new RegExp(
  `^(?:${BRANCH_TYPES.join("|")})/(?:[0-9]+-)?(?<slug>[a-z0-9]+(?:-[a-z0-9]+)*)$`,
);
const EXEMPT_BRANCHES = [/^main$/, /^dependabot\//];

/** Reads `commit-scopes: a, b, c` from the "Project facts" in CLAUDE.md; null when the line is missing. */
export function readScopes(claudeMdText) {
  const line = claudeMdText
    .split("\n")
    .find((l) => /^[-*]?\s*commit-scopes:/.test(l));
  if (!line) return null;
  const scopes = line
    .replace(/^[-*]?\s*commit-scopes:/, "")
    .split(",")
    .map((s) => s.trim().replace(/`/g, ""))
    .filter(Boolean);
  return scopes.length > 0 ? scopes : null;
}

/** Problems with a commit title or pull request title (an empty list means it is fine). */
export function checkTitle(title, { scopes = null } = {}) {
  const problems = [];
  const match = TITLE_PATTERN.exec(title);
  if (!match) {
    return [
      `The title must look like "type(scope): short description" (types: ${COMMIT_TYPES.join(", ")}).`,
    ];
  }
  const { type, scope, subject } = match.groups;
  if (!COMMIT_TYPES.includes(type))
    problems.push(
      `Unknown type "${type}". Use one of: ${COMMIT_TYPES.join(", ")}.`,
    );
  if (scope && scopes && !scopes.includes(scope)) {
    problems.push(
      `Unknown scope "${scope}". Use one of: ${scopes.join(", ")} (list in CLAUDE.md, "Project facts").`,
    );
  }
  if (title.length > TITLE_MAX)
    problems.push(
      `The title is ${title.length} characters; the limit is ${TITLE_MAX}.`,
    );
  if (subject.endsWith("."))
    problems.push("The title must not end with a full stop.");
  if (/^[A-Z]/.test(subject))
    problems.push("Start the description with a lowercase letter.");
  if (NOT_IMPERATIVE.test(subject.split(/\s+/)[0])) {
    problems.push(
      'Write the description in the imperative ("add", "fix", "remove"), not "added" or "adds".',
    );
  }
  return problems;
}

/** Problems with a whole commit message (title, blank line, body, footers). */
export function checkMessage(text, { scopes = null } = {}) {
  const lines = text
    .split("\n")
    .filter((l) => !l.startsWith("#"))
    .join("\n")
    .trim()
    .split("\n");
  const title = lines[0] ?? "";
  if (title === "") return ["The commit message is empty."];
  if (PASS_THROUGH.some((p) => p.test(title))) return [];

  const problems = checkTitle(title, { scopes });
  for (const { pattern, problem } of FORBIDDEN_LINES) {
    if (lines.some((l) => pattern.test(l))) problems.push(problem);
  }
  if (lines.length > 1 && lines[1].trim() !== "")
    problems.push("Leave an empty line between the title and the body.");
  const type = TITLE_PATTERN.exec(title)?.groups.type;
  const body = lines.slice(2).join("\n").trim();
  if (type && BODY_REQUIRED.has(type) && body === "") {
    problems.push(
      `A "${type}" commit needs a body: Why, What, Tests, Risk and follow-up (see CLAUDE.md, "Git workflow").`,
    );
  }
  return problems;
}

/** Problems with a branch name (an empty list means it is fine). */
export function checkBranch(name) {
  if (EXEMPT_BRANCHES.some((p) => p.test(name))) return [];
  const match = BRANCH_PATTERN.exec(name);
  if (!match) {
    return [
      `Branch "${name}" must look like <type>/<short-name> with a type from: ${BRANCH_TYPES.join(", ")}, ` +
        'lowercase words joined by hyphens (for example "feat/paint-layers" or "fix/collab-token-reconnect").',
    ];
  }
  if (match.groups.slug.length > SLUG_MAX)
    return [
      `The branch name part after the type is longer than ${SLUG_MAX} characters.`,
    ];
  return [];
}

function git(args) {
  return execFileSync("git", args, { encoding: "utf8" });
}

/** The new commit messages in a range, skipping merges and everything the exclude commit already contains. */
export function messagesInRange(range, excludeSha) {
  const args = ["log", "--no-merges", "--format=%H%x00%B%x01", range];
  if (excludeSha) args.push("--not", excludeSha);
  return git(args)
    .split("\x01")
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const [sha, ...rest] = chunk.split("\x00");
      return { sha, message: rest.join("\x00") };
    });
}

function argValue(argv, flag) {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

function scopesFromClaudeMd() {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  try {
    return readScopes(readFileSync(join(root, "CLAUDE.md"), "utf8"));
  } catch (error) {
    console.error(
      `Could not read CLAUDE.md to find the allowed scopes (${error.message}); scopes are not checked.`,
    );
    return null;
  }
}

/** Runs one check from the command line; returns the process exit code. */
export function main(argv) {
  const scopes = scopesFromClaudeMd();
  const messageFile = argValue(argv, "--message");
  const title = argValue(argv, "--title");
  const branch = argValue(argv, "--branch");
  const range = argValue(argv, "--range");
  const failures = [];

  if (messageFile !== undefined) {
    failures.push(
      ...checkMessage(readFileSync(messageFile, "utf8"), { scopes }),
    );
  } else if (title !== undefined) {
    failures.push(...checkTitle(title, { scopes }));
  } else if (branch !== undefined) {
    failures.push(...checkBranch(branch));
  } else if (range !== undefined) {
    for (const { sha, message } of messagesInRange(
      range,
      argValue(argv, "--exclude"),
    )) {
      for (const problem of checkMessage(message, { scopes }))
        failures.push(`${sha.slice(0, 8)}: ${problem}`);
    }
  } else {
    console.error(
      "Use one of: --message <file>, --title <text>, --branch <name>, --range <base>..<head>",
    );
    return 2;
  }

  if (failures.length === 0) return 0;
  console.error('Git rules (details in CLAUDE.md, "Git workflow"):');
  for (const problem of failures) console.error(`  - ${problem}`);
  return 1;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exit(main(process.argv.slice(2)));
}
