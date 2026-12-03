/**
 * Builds script-links.html: which script uses which, with the lines of code that do it.
 * Reads the current code (including uncommitted files). Tests are left out.
 *
 *   node docs/diagrams/overview/script-links.generate.mjs
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../../..");
const require = createRequire(join(root, "apps/web/package.json"));
const ts = require("typescript");

const git = (...args) =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();

const files = git("ls-files", "-co", "--exclude-standard")
  .split("\n")
  .filter(
    (path) =>
      /\.(ts|tsx|mjs)$/.test(path) &&
      /^(apps|packages)\//.test(path) &&
      !/\.d\.ts$|\.(test|spec)\.|\/e2e\/|generated\/|config\.(ts|mjs)$|\/testSupport|testDatabase|testMeshes/.test(
        path,
      ) &&
      existsSync(join(root, path)),
  );
const known = new Set(files);
const absolute = (path) => join(root, path);
const relative = (path) => path.slice(root.length + 1);

const options = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  jsx: ts.JsxEmit.ReactJSX,
  allowJs: true,
  noEmit: true,
  skipLibCheck: true,
  baseUrl: absolute("apps/web"),
  paths: { "@/*": ["./src/*"] },
};
const program = ts.createProgram(files.map(absolute), options);
const checker = program.getTypeChecker();

/** edges.get("from>to") = { from, to, sites: [...] } */
const edges = new Map();
const MAX_LINES = 5;

function lineOf(source, position) {
  return source.getLineAndCharacterOfPosition(position).line;
}

/** The named function a node sits in, for "inside startCollab()". */
function insideOf(node) {
  const names = [];
  for (let at = node.parent; at; at = at.parent) {
    if (
      (ts.isFunctionDeclaration(at) || ts.isMethodDeclaration(at)) &&
      at.name
    ) {
      names.unshift(at.name.getText());
    } else if (
      (ts.isArrowFunction(at) || ts.isFunctionExpression(at)) &&
      (ts.isVariableDeclaration(at.parent) ||
        ts.isPropertyAssignment(at.parent))
    ) {
      names.unshift(at.parent.name.getText());
    }
  }
  return names.slice(0, 2).join(" → ");
}

/** The statement or call around a use, so the shown lines make sense on their own. */
function snippet(source, node) {
  const text = source.text.split("\n");
  const first = lineOf(source, node.getStart());
  let around = node;
  while (
    around.parent &&
    !ts.isSourceFile(around.parent) &&
    !ts.isBlock(around.parent) &&
    lineOf(source, around.parent.getStart()) === first
  ) {
    around = around.parent;
  }
  const last = lineOf(source, around.getEnd());
  const end = Math.min(last, first + MAX_LINES - 1);
  return {
    line: first + 1,
    code: text.slice(first, end + 1),
    more: last > end,
  };
}

function add(from, to, node, kind, name, byHand) {
  if (from === to || !known.has(to)) return;
  const source = program.getSourceFile(absolute(from));
  const key = `${from}>${to}`;
  if (!edges.has(key)) edges.set(key, { from, to, sites: [] });
  const site = {
    kind,
    name,
    inside: insideOf(node),
    ...snippet(source, node),
    ...(byHand ? { note: byHand } : {}),
  };
  const sites = edges.get(key).sites;
  if (!sites.some((s) => s.line === site.line && s.name === name))
    sites.push(site);
}

/** How an imported name is used at this spot. */
function kindOf(id) {
  for (let at = id; at.parent; at = at.parent) {
    if (ts.isTypeNode(at.parent) || ts.isTypeQueryNode(at.parent))
      return "type";
    if (ts.isStatement(at.parent)) break;
  }
  const parent = id.parent;
  if (
    (ts.isJsxOpeningElement(parent) || ts.isJsxSelfClosingElement(parent)) &&
    parent.tagName === id
  )
    return "shows";
  if (ts.isJsxClosingElement(parent)) return null;
  // Follow chains such as useSceneStore.getState().select(...)
  let chain = id;
  while (
    ts.isPropertyAccessExpression(chain.parent) &&
    chain.parent.expression === chain
  )
    chain = chain.parent;
  if (ts.isCallExpression(chain.parent) && chain.parent.expression === chain)
    return "calls";
  if (ts.isNewExpression(chain.parent) && chain.parent.expression === chain)
    return "creates";
  return "uses";
}

/** The file a name was imported from (following re-exports such as @sceneroom/shared's index). */
function importedFrom(id) {
  let symbol =
    ts.isShorthandPropertyAssignment(id.parent) && id.parent.name === id
      ? checker.getShorthandAssignmentValueSymbol(id.parent)
      : checker.getSymbolAtLocation(id);
  if (!symbol || !(symbol.flags & ts.SymbolFlags.Alias)) return null;
  const local = symbol.declarations?.[0];
  if (
    !local ||
    !(
      ts.isImportSpecifier(local) ||
      ts.isImportClause(local) ||
      ts.isNamespaceImport(local)
    )
  )
    return null;
  symbol = checker.getAliasedSymbol(symbol);
  const declaration = symbol.declarations?.[0];
  return declaration ? relative(declaration.getSourceFile().fileName) : null;
}

const routes = files
  .filter((path) => /apps\/web\/src\/app\/api\/.*route\.ts$/.test(path))
  .map((path) => ({
    path,
    parts: path.replace(/^.*\/src\/app\/|\/route\.ts$/g, "").split("/"),
  }));

/** The route file that answers an address written in the code, or null. */
function routeFor(address) {
  const parts = address.split("?")[0].replace(/^\//, "").split("/");
  return routes.find(
    (route) =>
      route.parts.length === parts.length &&
      route.parts.every((part, i) =>
        part.startsWith("[") ? parts[i] === "*" : part === parts[i],
      ),
  )?.path;
}

for (const path of files) {
  const source = program.getSourceFile(absolute(path));
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    if (ts.isIdentifier(node)) {
      const target = importedFrom(node);
      if (target) {
        const kind = kindOf(node);
        if (kind) add(path, target, node, kind, node.text);
      }
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      const found = ts.resolveModuleName(
        node.arguments[0].text,
        absolute(path),
        options,
        ts.sys,
      ).resolvedModule?.resolvedFileName;
      if (found)
        add(path, relative(found), node, "loads later", node.arguments[0].text);
    }
    if (
      path.startsWith("apps/web/") &&
      (ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateExpression(node))
    ) {
      const address = ts.isTemplateExpression(node)
        ? node.head.text +
          node.templateSpans.map((span) => "*" + span.literal.text).join("")
        : node.text;
      // A type such as RouteContext<"/api/..."> is not a request
      if (address.startsWith("/api/") && !ts.isLiteralTypeNode(node.parent)) {
        const target = routeFor(address);
        if (target)
          add(path, target, node, "network", address.replaceAll("*", "<id>"));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/**
 * Requests the code does not spell out as an "/api/..." address. Each rule names the line to show by its text, so the
 * line number stays right when the file changes. A rule that no longer matches is reported.
 */
const BY_HAND = [
  [
    "apps/web/src/collab/collabSession.ts",
    "new HocuspocusProvider(",
    "apps/collab-server/src/createServer.ts",
    "opens a WebSocket to the collab server",
  ],
  [
    "apps/web/src/collab/fileClient.ts",
    "call(address(id)",
    "apps/collab-server/src/fileRoutes.ts",
    "HTTP request to the collab server's /files/ address",
  ],
  [
    "apps/web/src/collab/shareClient.ts",
    "call(serverHttpUrl(",
    "apps/collab-server/src/shareRoutes.ts",
    "HTTP request to the collab server's /share/ address",
  ],
  [
    "apps/web/src/server/collabAdmin.ts",
    "/internal/disconnect",
    "apps/collab-server/src/adminRoutes.ts",
    "the web app's server calls the collab server",
  ],
  [
    "apps/web/src/auth/authClient.ts",
    "createAuthClient()",
    "apps/web/src/app/api/auth/[...all]/route.ts",
    "the sign-in library sends requests to /api/auth",
  ],
];
for (const [from, text, to, note] of BY_HAND) {
  const source = program.getSourceFile(absolute(from));
  const at = source ? source.text.indexOf(text) : -1;
  if (at < 0 || !known.has(to)) {
    console.warn(`Network rule no longer matches: ${from} -> ${to}`);
    continue;
  }
  let found = source;
  const find = (node) => {
    if (node.getStart(source) <= at && at < node.getEnd()) {
      found = node;
      ts.forEachChild(node, find);
    }
  };
  ts.forEachChild(source, find);
  add(
    from,
    to,
    found,
    "network",
    note,
    "Link added by a rule in the generator.",
  );
}

/** The first doc comment of a file: what the script is for, in the author's words. */
function aboutOf(source) {
  for (const statement of source.statements) {
    if (ts.isImportDeclaration(statement)) continue;
    const doc = statement.jsDoc?.[0];
    if (doc) {
      const text =
        typeof doc.comment === "string"
          ? doc.comment
          : (doc.comment ?? []).map((part) => part.text).join("");
      return text.replace(/\s*\n\s*/g, " ").trim();
    }
  }
  return "";
}

/** Who starts a script that nothing imports. */
function startedBy(path) {
  if (/src\/app\/.*page\.tsx$|src\/app\/layout\.tsx$/.test(path))
    return "Next.js runs this when someone opens its address.";
  if (/src\/app\/api\/.*route\.ts$/.test(path))
    return "Next.js runs this when a request reaches its address.";
  if (path === "apps/collab-server/src/main.ts")
    return "Node.js runs this first when the collab server starts.";
  if (
    /makeToken|migrateDocuments|checkFileStore|seed\.ts|migrate-remote/.test(
      path,
    )
  )
    return "A person runs this from the terminal.";
  return "";
}

const AREAS = [
  [/^apps\/web\/src\/app\/api\//, "API routes", "server"],
  [/^apps\/web\/src\/app\//, "Pages", "browser"],
  [/^apps\/web\/src\/components\/viewport\//, "Editor screen", "browser"],
  [/^apps\/web\/src\/components\/home\//, "Home screen", "browser"],
  [/^apps\/web\/src\/store\//, "Stores", "browser"],
  [/^apps\/web\/src\/collab\//, "Collaboration", "browser"],
  [
    /^apps\/web\/src\/(persistence|sceneFile|assets|export|home)\//,
    "Saving and files",
    "browser",
  ],
  [/^apps\/web\/src\/(meshEdit|mesh|paint|bake)\//, "Mesh tools", "browser"],
  [/^apps\/web\/src\/server\//, "Web server logic", "server"],
  [/^apps\/web\//, "Other web files", "browser"],
  [/^apps\/collab-server\//, "Collab server", "collab"],
  [/^packages\/shared\//, "Shared scene logic", "shared"],
  [/^packages\/db\//, "Database", "server"],
  [/^packages\/link-token\//, "Tokens", "server"],
];

const scripts = files.map((path) => {
  const source = program.getSourceFile(absolute(path));
  const [, area, side] = AREAS.find(([pattern]) => pattern.test(path)) ?? [
    null,
    "Other",
    "shared",
  ];
  return {
    path,
    area,
    side,
    lines: source.text.split("\n").length - 1,
    about: aboutOf(source),
    started: startedBy(path),
  };
});

const index = new Map(scripts.map((script, i) => [script.path, i]));
const data = {
  made: new Date().toISOString().slice(0, 10),
  branch: git("branch", "--show-current"),
  commit: git("rev-parse", "--short", "HEAD"),
  dirty: git("status", "--porcelain", "--", "apps", "packages") !== "",
  scripts,
  edges: [...edges.values()].map((edge) => ({
    from: index.get(edge.from),
    to: index.get(edge.to),
    sites: edge.sites.sort((a, b) => a.line - b.line),
  })),
};

const template = readFileSync(join(here, "script-links.template.html"), "utf8");
// "<" is escaped so that code inside the data can never close the script tag
const json = JSON.stringify(data).replaceAll("<", "\\u003c");
const MARK = /\/\*DATA\*\/\s*null/;
if (!MARK.test(template)) throw new Error("The template has no data mark.");
const output = join(here, "script-links.html");
// Formatted here, so the repository's format check passes after every rebuild
const prettier = createRequire(join(root, "package.json"))("prettier");
const html = template.replace(MARK, () => json);
writeFileSync(output, await prettier.format(html, { filepath: output }));
console.log(
  `script-links.html: ${scripts.length} scripts, ${data.edges.length} links, ` +
    `${data.edges.reduce((n, e) => n + e.sites.length, 0)} code spots`,
);
