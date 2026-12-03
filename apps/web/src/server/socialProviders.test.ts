import { describe, expect, it } from "vitest";
import { buildSocialProviders } from "./auth";

describe("buildSocialProviders", () => {
  it("gives Better Auth exactly the providers that are switched on, with their id and secret", () => {
    expect(
      buildSocialProviders({
        providers: [
          { id: "github", clientId: "a", clientSecret: "b" },
          { id: "google", clientId: "c", clientSecret: "d" },
        ],
      }),
    ).toEqual({
      github: { clientId: "a", clientSecret: "b" },
      google: { clientId: "c", clientSecret: "d" },
    });
  });

  it("gives nothing for a provider that is not set up", () => {
    expect(buildSocialProviders({ providers: [] })).toEqual({});
  });
});
