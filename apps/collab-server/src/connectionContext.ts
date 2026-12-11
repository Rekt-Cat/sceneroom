import type { LinkRole } from "@sceneroom/link-token";

/** What the server remembers about a connection, from the moment its token was checked. */
export type ConnectionContext = {
  projectId: string;
  role: LinkRole;
  /** Who the token was made for (tokens from accounts only), so that person can be disconnected. */
  userId?: string;
  /** Its own id, for the limit on connections per person (tokens from accounts only). */
  connectionId?: string;
};
