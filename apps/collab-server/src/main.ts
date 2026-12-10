import { createCollabServer } from "./createServer";
import { loadConfig } from "./config";
import { consoleLogger } from "./logger";
import { FolderFileStore, type FileStore } from "./fileStore";
import { S3FileStore } from "./s3FileStore";
import { PostgresMemberLookup } from "./memberLookup";
import { PostgresDocumentStore } from "./postgresStore";
import { SqliteStore, type DocumentStore } from "./store";

const config = loadConfig(process.env);
// The SQLite file always holds the owners of stage A (links); documents go to Postgres when DATABASE_URL is set
const store = new SqliteStore(config.dbPath);
let documents: DocumentStore = store;
// With the accounts database a token is checked against who is a member now, not only against what it says
let members: PostgresMemberLookup | undefined;
if (config.databaseUrl) {
  const postgres = new PostgresDocumentStore(config.databaseUrl);
  await postgres.check();
  documents = postgres;
  members = new PostgresMemberLookup(config.databaseUrl);
} else {
  consoleLogger.warn(
    "DATABASE_URL is not set: tokens of accounts are trusted until they run out (membership is not re-checked)",
  );
}

// Big files: an S3-compatible bucket when it is set up (a host without a lasting disk), else a folder
const files: FileStore = config.s3
  ? new S3FileStore(config.s3)
  : new FolderFileStore(config.filesDir);

const server = createCollabServer({
  port: config.port,
  host: config.host,
  secret: config.secret,
  store: documents,
  owners: store,
  logger: consoleLogger,
  maxMessageBytes: config.maxMessageBytes,
  maxDocumentBytes: config.maxDocumentBytes,
  files,
  linkSharing: config.linkSharing,
  maxFileBytes: config.maxFileBytes,
  maxProjectFileBytes: config.maxProjectFileBytes,
  allowedOrigins: config.allowedOrigins,
  voiceMaxPeople: config.voiceMaxPeople,
  maxConnectionsPerUser: config.maxConnectionsPerUser,
  ...(members ? { members } : {}),
});

await server.listen();
consoleLogger.info(
  `listening on ${server.webSocketURL}, documents in ${config.databaseUrl ? "Postgres" : config.dbPath}, files in ${config.s3 ? `bucket ${config.s3.bucket}` : config.filesDir}, link sharing ${config.linkSharing ? "on" : "off"}, connections allowed from ${config.allowedOrigins.join(" ")}`,
);

// Save everything still waiting, then close the database, when asked to stop
async function stop(signal: string): Promise<void> {
  consoleLogger.info(`${signal}: saving and stopping`);
  await server.destroy();
  if (documents !== store) await documents.close();
  if (members) await members.close();
  await store.close();
  process.exit(0);
}
process.on("SIGINT", () => void stop("SIGINT"));
process.on("SIGTERM", () => void stop("SIGTERM"));
