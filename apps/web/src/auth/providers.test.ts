import { describe, expect, it } from "vitest";
import {
  providerButtons,
  providerById,
  SIGN_IN_PROVIDERS,
  type SignInProvider,
} from "./providers";

const two: SignInProvider[] = [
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

describe("the provider list", () => {
  it("has no repeated id or setting name", () => {
    const ids = SIGN_IN_PROVIDERS.map((p) => p.id);
    const vars = SIGN_IN_PROVIDERS.flatMap((p) => [
      p.clientIdVar,
      p.clientSecretVar,
    ]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(vars).size).toBe(vars.length);
  });

  it("starts with GitHub", () => {
    expect(SIGN_IN_PROVIDERS.map((p) => p.id)).toEqual(["github"]);
  });

  it("finds a provider by id, and nothing for anything that is not an id", () => {
    expect(providerById("github")?.label).toBe("GitHub");
    expect(providerById("google")).toBeUndefined();
    expect(providerById(["github"])).toBeUndefined();
    expect(providerById(undefined)).toBeUndefined();
    expect(providerById("google", two)?.label).toBe("Google");
  });

  it("makes one button for each switched-on provider, in the list's order, without any setting", () => {
    expect(providerButtons(["google", "github"], two)).toEqual([
      { id: "github", label: "GitHub" },
      { id: "google", label: "Google" },
    ]);
    expect(providerButtons(["github"], two)).toEqual([
      { id: "github", label: "GitHub" },
    ]);
    expect(providerButtons([], two)).toEqual([]);
  });
});
