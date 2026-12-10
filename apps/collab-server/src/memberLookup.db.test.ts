import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresMemberLookup } from "./memberLookup";
import { shouldRunDatabaseTests } from "./testDatabase";

// Uses the real Postgres of docker-compose.yml; only touches rows whose ids start with "mlk-".
const DATABASE_URL =
  process.env.DATABASE_URL ??
  "postgresql://sceneroom:sceneroom@127.0.0.1:5432/sceneroom";
const PROJECT = "mlk-project";
const dbTests = await shouldRunDatabaseTests(DATABASE_URL);
const describeDb = dbTests ? describe : describe.skip;

describeDb("PostgresMemberLookup", () => {
  const pool = new Pool({ connectionString: DATABASE_URL });
  const lookup = new PostgresMemberLookup(DATABASE_URL);

  async function clean() {
    await pool.query('DELETE FROM project_member WHERE "projectId" = $1', [
      PROJECT,
    ]);
    await pool.query("DELETE FROM project WHERE id = $1", [PROJECT]);
    await pool.query("DELETE FROM \"user\" WHERE id LIKE 'mlk-%'");
  }

  beforeAll(async () => {
    await clean();
    for (const id of ["mlk-owner", "mlk-editor", "mlk-viewer", "mlk-out"]) {
      await pool.query(
        'INSERT INTO "user" (id, name, email, "updatedAt") VALUES ($1, $1, $2, now())',
        [id, `${id}@example.test`],
      );
    }
    await pool.query(
      'INSERT INTO project (id, name, "ownerId") VALUES ($1, $1, $2)',
      [PROJECT, "mlk-owner"],
    );
    for (const [user, role] of [
      ["mlk-owner", "owner"],
      ["mlk-editor", "editor"],
      ["mlk-viewer", "viewer"],
    ] as const) {
      await pool.query(
        'INSERT INTO project_member ("projectId", "userId", role) VALUES ($1, $2, $3::"Role")',
        [PROJECT, user, role],
      );
    }
  });
  afterAll(async () => {
    await clean();
    await pool.end();
    await lookup.close();
  });

  it("gives the current access of each member and null for everyone else", async () => {
    expect(await lookup.roleOf(PROJECT, "mlk-owner")).toBe("editor");
    expect(await lookup.roleOf(PROJECT, "mlk-editor")).toBe("editor");
    expect(await lookup.roleOf(PROJECT, "mlk-viewer")).toBe("viewer");
    expect(await lookup.roleOf(PROJECT, "mlk-out")).toBeNull();
    expect(await lookup.roleOf("mlk-other", "mlk-editor")).toBeNull();
  });

  it("feels a removal and a change of role at the next question", async () => {
    await pool.query(
      'UPDATE project_member SET role = \'viewer\' WHERE "projectId" = $1 AND "userId" = $2',
      [PROJECT, "mlk-editor"],
    );
    expect(await lookup.roleOf(PROJECT, "mlk-editor")).toBe("viewer");
    await pool.query(
      'DELETE FROM project_member WHERE "projectId" = $1 AND "userId" = $2',
      [PROJECT, "mlk-editor"],
    );
    expect(await lookup.roleOf(PROJECT, "mlk-editor")).toBeNull();
  });
});
