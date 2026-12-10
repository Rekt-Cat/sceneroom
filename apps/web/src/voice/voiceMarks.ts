import type { Person } from "@/collab/presence";
import type { VoicePerson } from "./voiceEngine";

/**
 * Who in the people list is in the voice call, and who is speaking. A person's `voice` record is only a claim that comes
 * over the network, so it counts only when its id is in the call's own list (made by the server), and only for the first
 * person who claims that id (the lowest client number), so nobody can borrow another person's marker.
 */
export function voiceMarks(
  people: readonly Person[],
  roster: readonly Pick<VoicePerson, "id">[],
): Map<number, { voiceId: string; speaking: boolean }> {
  const inCall = new Set(roster.map((p) => p.id));
  const claimed = new Set<string>();
  const marks = new Map<number, { voiceId: string; speaking: boolean }>();
  for (const person of [...people].sort((a, b) => a.clientId - b.clientId)) {
    const claim = person.voice;
    if (!claim || !inCall.has(claim.id) || claimed.has(claim.id)) continue;
    claimed.add(claim.id);
    marks.set(person.clientId, { voiceId: claim.id, speaking: claim.speaking });
  }
  return marks;
}

/** Whether each person in the call is speaking, by their id in the call (from the marks of the people list). */
export function speakingByVoiceId(
  marks: ReturnType<typeof voiceMarks>,
): Map<string, boolean> {
  return new Map([...marks.values()].map((m) => [m.voiceId, m.speaking]));
}
