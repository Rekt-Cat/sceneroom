import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkBranch,
  checkMessage,
  checkTitle,
  messagesInRange,
  readScopes,
} from "./git-rules.mjs";

const SCOPES = ["editor", "collab", "accounts", "ci", "kit"];
const FIX_BODY =
  "\n\nWhy:\nA reason.\n\nWhat:\n- a change\n\nTests:\n- a test\n\nRisk and follow-up:\n- none";

test("accepts good commit messages", () => {
  const good = [
    `feat(editor): add paint layers${FIX_BODY}`,
    `fix(collab): resend the sign-in token after a reconnect${FIX_BODY}\n\nBug-kind: wrong-result\nRefs: #41`,
    "docs: correct the setup steps",
    `feat(accounts)!: drop the legacy table${FIX_BODY}\n\nBREAKING CHANGE: run the migration first`,
    'Merge branch "main" into feat/x',
    'Revert "feat(editor): add paint layers"',
    "fixup! feat(editor): add paint layers",
  ];
  for (const message of good)
    assert.deepEqual(checkMessage(message, { scopes: SCOPES }), [], message);
});

test("refuses bad commit titles", () => {
  const bad = [
    "update stuff",
    "feature(editor): add paint layers",
    "fix(unknown): do a thing",
    `feat(editor): ${"a".repeat(70)}`,
    "docs: correct the setup steps.",
    "fix(db): Added a check",
    "fix(db): Fixed a check",
  ];
  for (const title of bad)
    assert.notDeepEqual(checkTitle(title, { scopes: SCOPES }), [], title);
});

test("a feat or fix needs a body, and a blank line after the title", () => {
  assert.match(
    checkMessage("feat(editor): add paint layers", { scopes: SCOPES }).join(
      " ",
    ),
    /needs a body/,
  );
  assert.match(
    checkMessage("docs: tidy up\nno blank line here", { scopes: SCOPES }).join(
      " ",
    ),
    /empty line between/,
  );
});

test("refuses attribution lines", () => {
  const withCoAuthor = `docs: tidy up\n\nbody\n\nCo-Authored-By: Someone <a@example.com>`;
  assert.match(
    checkMessage(withCoAuthor, { scopes: SCOPES }).join(" "),
    /Co-Authored-By/,
  );
  assert.match(
    checkMessage("docs: tidy up\n\n🤖 Generated with a tool", {
      scopes: SCOPES,
    }).join(" "),
    /Generated with/,
  );
});

test("ignores comment lines Git adds to the message", () => {
  assert.deepEqual(
    checkMessage(
      "docs: tidy up\n# Please enter the commit message\n# lines starting with #",
      {},
    ),
    [],
  );
});

test("does not check scopes when the list is missing", () => {
  assert.deepEqual(checkTitle("docs(anything): tidy up", { scopes: null }), []);
});

test("accepts and refuses branch names", () => {
  for (const name of [
    "feat/42-paint-layers",
    "fix/collab-token-reconnect",
    "chore/harden-secrets-and-ci",
    "main",
  ]) {
    assert.deepEqual(checkBranch(name), [], name);
  }
  assert.deepEqual(checkBranch("dependabot/npm_and_yarn/next-16.1.0"), []);
  for (const name of [
    "feature/x",
    "fix/Bug",
    "fix/",
    "misc/x",
    `feat/${"a".repeat(41)}`,
    "feat/two--hyphens",
  ]) {
    assert.notDeepEqual(checkBranch(name), [], name);
  }
});

test("reads the scope list from CLAUDE.md", () => {
  const text =
    "## Project facts\n- default-branch: main\n- commit-scopes: editor, `scene`, collab\n";
  assert.deepEqual(readScopes(text), ["editor", "scene", "collab"]);
  assert.equal(readScopes("nothing here"), null);
});

test("checks every new commit in a range and skips the excluded history", () => {
  const dir = mkdtempSync(join(tmpdir(), "git-rules-"));
  const run = (...args) =>
    execFileSync("git", args, { cwd: dir, encoding: "utf8" }).trim();
  const commit = (message) => {
    writeFileSync(join(dir, "file.txt"), message);
    run("add", ".");
    run(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.com",
      "commit",
      "-q",
      "-m",
      message,
    );
    return run("rev-parse", "HEAD");
  };
  run("init", "-q", "-b", "main");
  const oldCommit = commit("an old commit with a free sentence title");
  commit("docs: tidy up");
  commit("update stuff");

  const previous = process.cwd();
  process.chdir(dir);
  try {
    const found = messagesInRange("HEAD");
    assert.equal(found.length, 3);
    const checked = messagesInRange("HEAD", oldCommit);
    assert.equal(checked.length, 2);
    const problems = checked.flatMap(({ message }) =>
      checkMessage(message, { scopes: SCOPES }),
    );
    assert.equal(problems.length > 0, true);
  } finally {
    process.chdir(previous);
  }
});
