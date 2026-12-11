import { Pool } from "pg";
import type { LinkRole } from "@sceneroom/link-token";

/**
 * Who is a member of a project now, as the collab server asks it. A token says what a person was when it was made (up to an
 * hour ago); this says what they are now, so a removed member is refused and a demoted one becomes read-only.
 */
export type MemberLookup = {
  /** The person's current access, or null when they are not a member of the project (any more). */
  roleOf: (projectId: string, userId: string) => Promise<LinkRole | null>;
};

/**
 * Turns a project role into what a connection may do. The same rule as `collabAccess` in packages/db/src/roles.ts (the
 * collab server does not depend on that package): owner and editor write, commenter and viewer read. Anything else is
 * refused rather than guessed.
 */
export function linkRoleOf(role: string): LinkRole | null {
  if (role === "owner" || role === "editor") return "editor";
  if (role === "commenter" || role === "viewer") return "viewer";
  return null;
}

/** Reads `project_member` in the accounts database with plain SQL through `pg` (like postgresStore.ts). */
export class PostgresMemberLookup implements MemberLookup {
  private readonly pool: Pool;

  constructor(connectionString: string) {
    // Timeouts so a slow database makes a check fail (the person is refused) instead of queueing without end
    this.pool = new Pool({
      connectionString,
      max: 3,
      connectionTimeoutMillis: 5000,
      query_timeout: 5000,
    });
    this.pool.on("error", (error) => {
      console.error(
        "Postgres connection error (the pool will reconnect):",
        error,
      );
    });
  }

  async roleOf(projectId: string, userId: string): Promise<LinkRole | null> {
    const result = await this.pool.query<{ role: string }>(
      'SELECT role::text AS role FROM project_member WHERE "projectId" = $1 AND "userId" = $2',
      [projectId, userId],
    );
    const row = result.rows[0];
    return row ? linkRoleOf(row.role) : null;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

/** The most answers kept at once; when it is full the oldest half goes (a stranger cannot make it grow without end). */
const MAX_CACHED = 1000;

export type CachedMemberLookup = MemberLookup & {
  /** Drops what is remembered about one person, so the next question goes to the database (after a removal). */
  forget: (projectId: string, userId: string) => void;
  /** Drops what is remembered about everybody in one project (it was deleted, or all its links were cancelled). */
  forgetProject: (projectId: string) => void;
};

/**
 * Remembers each answer for `ttlMs`. For the file routes and the connect check, which a script can call many times in a
 * row; the cost is that a removal or a demotion is felt only after `ttlMs`, unless `forget` is called for that person.
 */
export function cachedMemberLookup(
  inner: MemberLookup,
  ttlMs: number,
  now: () => number = Date.now,
): CachedMemberLookup {
  const kept = new Map<string, { role: LinkRole | null; at: number }>();
  // Questions on their way to the database: a second question for the same person waits for the same answer instead of
  // asking again (a script that connects many times at once costs one query)
  const pending = new Map<string, Promise<LinkRole | null>>();
  // Raised at every `forget`: an answer that was asked for before a `forget` may be out of date, so it is not kept
  let epoch = 0;
  const keyOf = (projectId: string, userId: string) =>
    `${projectId}\u0000${userId}`;

  const ask = (key: string, projectId: string, userId: string) => {
    const askedAt = epoch;
    let question!: Promise<LinkRole | null>;
    question = (async () => {
      try {
        const role = await inner.roleOf(projectId, userId);
        if (askedAt === epoch) {
          if (kept.size >= MAX_CACHED) {
            for (const oldKey of [...kept.keys()].slice(0, MAX_CACHED / 2)) {
              kept.delete(oldKey);
            }
          }
          kept.set(key, { role, at: now() });
        }
        return role;
      } finally {
        if (pending.get(key) === question) pending.delete(key);
      }
    })();
    pending.set(key, question);
    return question;
  };

  return {
    roleOf(projectId, userId) {
      const key = keyOf(projectId, userId);
      const hit = kept.get(key);
      if (hit && now() - hit.at < ttlMs) return Promise.resolve(hit.role);
      return pending.get(key) ?? ask(key, projectId, userId);
    },
    forget(projectId, userId) {
      epoch += 1;
      const key = keyOf(projectId, userId);
      kept.delete(key);
      pending.delete(key);
    },
    forgetProject(projectId) {
      epoch += 1;
      for (const map of [kept, pending]) {
        for (const key of [...map.keys()]) {
          if (key.startsWith(`${projectId}\u0000`)) map.delete(key);
        }
      }
    },
  };
}
