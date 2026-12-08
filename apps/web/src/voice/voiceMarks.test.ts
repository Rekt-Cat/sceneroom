import { describe, expect, it } from "vitest";
import type { Person } from "@/collab/presence";
import { speakingByVoiceId, voiceMarks } from "./voiceMarks";

const person = (clientId: number, voice: Person["voice"]): Person => ({
  clientId,
  name: `P${clientId}`,
  color: "#112233",
  selection: [],
  voice,
});

describe("voiceMarks", () => {
  it("marks only people whose id is in the call's own list", () => {
    const marks = voiceMarks(
      [
        person(1, { id: "peer-aaaaaa", speaking: true }),
        person(2, { id: "peer-notin1", speaking: true }),
        person(3, null),
      ],
      [{ id: "peer-aaaaaa" }],
    );
    expect([...marks.keys()]).toEqual([1]);
    expect(marks.get(1)).toEqual({ voiceId: "peer-aaaaaa", speaking: true });
  });

  it("gives an id to the lowest client number only, so nobody borrows a marker", () => {
    const marks = voiceMarks(
      [
        person(9, { id: "peer-aaaaaa", speaking: true }),
        person(4, { id: "peer-aaaaaa", speaking: false }),
      ],
      [{ id: "peer-aaaaaa" }],
    );
    expect([...marks.keys()]).toEqual([4]);
  });

  it("marks nobody when there is no call", () => {
    expect(
      voiceMarks([person(1, { id: "peer-aaaaaa", speaking: true })], []).size,
    ).toBe(0);
  });

  it("looks up who is speaking by id in the call", () => {
    const marks = voiceMarks(
      [person(1, { id: "peer-aaaaaa", speaking: true })],
      [{ id: "peer-aaaaaa" }],
    );
    expect(speakingByVoiceId(marks).get("peer-aaaaaa")).toBe(true);
    expect(speakingByVoiceId(marks).get("other")).toBeUndefined();
  });
});
