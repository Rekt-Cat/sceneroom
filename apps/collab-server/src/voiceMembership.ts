import type { LinkRole } from "@sceneroom/link-token";
import type { Logger } from "./logger";
import type { MemberLookup } from "./memberLookup";

/** What the membership check at a join found. */
export type JoinCheck = "member" | "removed" | "unavailable";

/** Asks again whether this person is still a member (a token can be older than a removal). Never throws. */
export async function checkMembership(
  members: MemberLookup,
  projectId: string,
  userId: string,
  logger: Logger,
): Promise<JoinCheck> {
  let current: LinkRole | null;
  try {
    current = await members.roleOf(projectId, userId);
  } catch (error) {
    logger.error(
      `voice: could not check membership (${error instanceof Error ? error.message : String(error)})`,
    );
    return "unavailable";
  }
  if (!current) {
    logger.warn("voice: a person who is not a member tried to join");
    return "removed";
  }
  return "member";
}
