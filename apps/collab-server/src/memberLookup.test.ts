import { describe, expect, it } from "vitest";
import {
  cachedMemberLookup,
  linkRoleOf,
  type MemberLookup,
} from "./memberLookup";

describe("linkRoleOf", () => {
  it("owner and editor write; commenter and viewer read; anything else is refused", () => {
    expect(linkRoleOf("owner")).toBe("editor");
    expect(linkRoleOf("editor")).toBe("editor");
    expect(linkRoleOf("commenter")).toBe("viewer");
    expect(linkRoleOf("viewer")).toBe("viewer");
    expect(linkRoleOf("admin")).toBeNull();
    expect(linkRoleOf("")).toBeNull();
  });
});

describe("cachedMemberLookup", () => {
  function counting(answer: "editor" | "viewer" | null) {
    const calls: string[] = [];
    const inner: MemberLookup = {
      roleOf: async (projectId, userId) => {
        calls.push(`${projectId}/${userId}`);
        return answer;
      },
    };
    return { inner, calls };
  }

  it("asks once within the time, again after it, and remembers 'not a member' too", async () => {
    const { inner, calls } = counting(null);
    let now = 1000;
    const lookup = cachedMemberLookup(inner, 5000, () => now);
    expect(await lookup.roleOf("p", "u")).toBeNull();
    expect(await lookup.roleOf("p", "u")).toBeNull();
    expect(calls).toHaveLength(1);
    now += 5001;
    await lookup.roleOf("p", "u");
    expect(calls).toHaveLength(2);
  });

  it("keeps different people and projects apart", async () => {
    const { inner, calls } = counting("editor");
    const lookup = cachedMemberLookup(inner, 5000);
    await lookup.roleOf("p1", "u");
    await lookup.roleOf("p2", "u");
    await lookup.roleOf("p1", "v");
    expect(calls).toEqual(["p1/u", "p2/u", "p1/v"]);
  });

  it("does not grow without end when many different people are asked about", async () => {
    const { inner, calls } = counting("viewer");
    const lookup = cachedMemberLookup(inner, 60_000);
    for (let i = 0; i < 3000; i++) await lookup.roleOf("p", `u${i}`);
    // The first people were forgotten, so asking again goes to the database
    const before = calls.length;
    await lookup.roleOf("p", "u0");
    expect(calls.length).toBe(before + 1);
  });

  it("does not remember a failure", async () => {
    let fail = true;
    const lookup = cachedMemberLookup(
      {
        roleOf: async () => {
          if (fail) throw new Error("database down");
          return "editor";
        },
      },
      5000,
    );
    await expect(lookup.roleOf("p", "u")).rejects.toThrow("database down");
    fail = false;
    expect(await lookup.roleOf("p", "u")).toBe("editor");
  });
});
