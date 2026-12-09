import { describe, expect, it } from "vitest";
import type { LinkRole } from "@sceneroom/link-token";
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

describe("cachedMemberLookup.forget", () => {
  it("makes the next question for that person go to the database again", async () => {
    let asked = 0;
    let role: LinkRole | null = "editor";
    const cached = cachedMemberLookup(
      {
        roleOf: async () => {
          asked += 1;
          return role;
        },
      },
      5000,
      () => 0,
    );
    expect(await cached.roleOf("p", "u")).toBe("editor");
    role = null;
    expect(await cached.roleOf("p", "u")).toBe("editor");
    cached.forget("p", "u");
    expect(await cached.roleOf("p", "u")).toBeNull();
    expect(asked).toBe(2);
  });
});

describe("cachedMemberLookup after a removal", () => {
  it("forgetProject drops everybody of that project and nobody of another", async () => {
    let asked = 0;
    const cached = cachedMemberLookup(
      {
        roleOf: async () => {
          asked += 1;
          return "editor";
        },
      },
      5000,
      () => 0,
    );
    await cached.roleOf("p1", "u1");
    await cached.roleOf("p1", "u2");
    await cached.roleOf("p2", "u1");
    cached.forgetProject("p1");
    await cached.roleOf("p1", "u1");
    await cached.roleOf("p1", "u2");
    await cached.roleOf("p2", "u1");
    expect(asked).toBe(5);
  });

  it("an answer that was asked for before a forget is not kept", async () => {
    let release: (role: LinkRole | null) => void = () => {};
    let call = 0;
    const cached = cachedMemberLookup(
      {
        roleOf: () => {
          call += 1;
          if (call === 1) {
            return new Promise<LinkRole | null>((resolve) => {
              release = resolve;
            });
          }
          return Promise.resolve(null);
        },
      },
      5000,
      () => 0,
    );
    // The question is on its way to the database when the person is removed
    const slow = cached.roleOf("p", "u");
    cached.forget("p", "u");
    release("editor");
    expect(await slow).toBe("editor");
    // The old answer was not kept: the next question goes to the database and hears the truth
    expect(await cached.roleOf("p", "u")).toBeNull();
  });
});

describe("cachedMemberLookup with questions at the same time", () => {
  it("asks the database once when the same person is asked about many times before the answer comes", async () => {
    let asked = 0;
    let answer: (role: LinkRole | null) => void = () => {};
    const cached = cachedMemberLookup(
      {
        roleOf: () => {
          asked += 1;
          return new Promise<LinkRole | null>((resolve) => {
            answer = resolve;
          });
        },
      },
      5000,
      () => 0,
    );
    const all = Promise.all(
      Array.from({ length: 50 }, () => cached.roleOf("p", "u")),
    );
    answer("editor");
    expect(await all).toEqual(Array(50).fill("editor"));
    expect(asked).toBe(1);
  });

  it("a forget while a question is on its way means the next question is asked again", async () => {
    let asked = 0;
    const answers: ((role: LinkRole | null) => void)[] = [];
    const cached = cachedMemberLookup(
      {
        roleOf: () => {
          asked += 1;
          return new Promise<LinkRole | null>((resolve) => {
            answers.push(resolve);
          });
        },
      },
      5000,
      () => 0,
    );
    const old = cached.roleOf("p", "u");
    cached.forget("p", "u");
    const fresh = cached.roleOf("p", "u");
    expect(asked).toBe(2);
    answers[1]?.(null);
    answers[0]?.("editor");
    expect(await fresh).toBeNull();
    expect(await old).toBe("editor");
    // the old answer was not kept
    expect(await cached.roleOf("p", "u")).toBeNull();
  });

  it("a failed question is not kept: the next one asks again", async () => {
    let asked = 0;
    const cached = cachedMemberLookup(
      {
        roleOf: async () => {
          asked += 1;
          if (asked === 1) throw new Error("database down");
          return "editor";
        },
      },
      5000,
      () => 0,
    );
    await expect(cached.roleOf("p", "u")).rejects.toThrow("database down");
    expect(await cached.roleOf("p", "u")).toBe("editor");
  });
});
