import { describe, expect, it } from "vitest";
import { readAccountsEnv } from "./accountsEnv";
import type { SignInProvider } from "@/auth/providers";

const good = {
  DATABASE_URL: "postgresql://u:p@127.0.0.1:5432/db",
  BETTER_AUTH_SECRET: "a".repeat(32),
  BETTER_AUTH_URL: "http://localhost:3000",
  GITHUB_CLIENT_ID: "id",
  GITHUB_CLIENT_SECRET: "secret",
  COLLAB_SECRET: "b".repeat(64),
};

describe("the collab server's address (optional)", () => {
  const url = (extra: Record<string, string>) => {
    const result = readAccountsEnv({ ...good, ...extra });
    return result.ok
      ? { ok: true as const, url: result.env.COLLAB_ADMIN_URL }
      : { ok: false as const };
  };

  it("is left out, empty or a real address; anything else is refused", () => {
    expect(url({})).toEqual({ ok: true, url: undefined });
    expect(url({ COLLAB_ADMIN_URL: "" })).toEqual({ ok: true, url: undefined });
    expect(url({ COLLAB_ADMIN_URL: "http://127.0.0.1:1234" })).toEqual({
      ok: true,
      url: "http://127.0.0.1:1234",
    });
    expect(url({ COLLAB_ADMIN_URL: "not a url" })).toEqual({ ok: false });
  });
});

describe("readAccountsEnv", () => {
  it("accepts a complete set", () => {
    expect(readAccountsEnv(good).ok).toBe(true);
  });

  it("names every missing variable, and no values", () => {
    const result = readAccountsEnv({ COLLAB_SECRET: "short-secret-value" });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    const text = result.problems.join("\n");
    expect(text).toContain("DATABASE_URL");
    expect(text).toContain("GITHUB_CLIENT_ID");
    expect(text).toContain("COLLAB_SECRET");
    expect(text).not.toContain("short-secret-value");
  });

  it("refuses a short secret and a bad address", () => {
    const result = readAccountsEnv({
      ...good,
      BETTER_AUTH_SECRET: "short",
      BETTER_AUTH_URL: "not a url",
    });
    expect(result.ok).toBe(false);
  });
});

describe("the sign-in providers", () => {
  const { GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET, ...withoutProvider } = good;
  void GITHUB_CLIENT_ID;
  void GITHUB_CLIENT_SECRET;
  const both: SignInProvider[] = [
    {
      id: "github",
      label: "GitHub",
      kind: "social",
      clientIdVar: "GITHUB_CLIENT_ID",
      clientSecretVar: "GITHUB_CLIENT_SECRET",
    },
    {
      id: "google",
      label: "Google",
      kind: "social",
      clientIdVar: "GOOGLE_CLIENT_ID",
      clientSecretVar: "GOOGLE_CLIENT_SECRET",
    },
  ];
  const providers = (extra: Record<string, string>) => {
    const result = readAccountsEnv({ ...withoutProvider, ...extra }, both);
    return result.ok
      ? { ok: true as const, ids: result.env.providers.map((p) => p.id) }
      : { ok: false as const, problems: result.problems.join("\n") };
  };

  it("a GitHub-only set (what the live site has) keeps working", () => {
    const result = readAccountsEnv(good);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.env.providers).toEqual([
        { id: "github", clientId: "id", clientSecret: "secret" },
      ]);
    }
  });

  it("one provider is enough, and each one that is set is switched on, in the list's order", () => {
    expect(
      providers({ GOOGLE_CLIENT_ID: "g", GOOGLE_CLIENT_SECRET: "s" }),
    ).toEqual({
      ok: true,
      ids: ["google"],
    });
    expect(
      providers({
        GOOGLE_CLIENT_ID: "g",
        GOOGLE_CLIENT_SECRET: "s",
        GITHUB_CLIENT_ID: "a",
        GITHUB_CLIENT_SECRET: "b",
      }),
    ).toEqual({ ok: true, ids: ["github", "google"] });
  });

  it("no provider at all means accounts stay off, and the problem names what to set", () => {
    const result = providers({});
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems).toContain("GITHUB_CLIENT_ID");
      expect(result.problems).toContain("GOOGLE_CLIENT_ID");
    }
  });

  it("an id without its secret (or the other way round) is a named problem, not a silent gap", () => {
    const result = providers({
      GITHUB_CLIENT_ID: "a",
      GITHUB_CLIENT_SECRET: "b",
      GOOGLE_CLIENT_ID: "g",
      GOOGLE_CLIENT_SECRET: "",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.problems).toContain("GOOGLE_CLIENT_SECRET");
      expect(result.problems).not.toContain("GITHUB");
    }
  });

  it("the problems never contain the values", () => {
    const result = providers({ GOOGLE_CLIENT_ID: "very-private-value" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems).not.toContain("very-private-value");
  });
});
