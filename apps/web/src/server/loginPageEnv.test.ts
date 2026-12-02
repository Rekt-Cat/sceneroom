import { describe, expect, it } from "vitest";
import { readLoginPageMode } from "./loginPageEnv";

describe("LOGIN_PAGE", () => {
  it("is on when it is not set, or empty", () => {
    expect(readLoginPageMode({})).toEqual({ mode: "on", problem: null });
    expect(readLoginPageMode({ LOGIN_PAGE: "" })).toEqual({
      mode: "on",
      problem: null,
    });
  });

  it("can be switched off or on, in any letter case", () => {
    expect(readLoginPageMode({ LOGIN_PAGE: "off" }).mode).toBe("off");
    expect(readLoginPageMode({ LOGIN_PAGE: " OFF " }).mode).toBe("off");
    expect(readLoginPageMode({ LOGIN_PAGE: "on" }).mode).toBe("on");
  });

  it("a wrong value counts as on, and the problem names the variable but not the value", () => {
    const result = readLoginPageMode({ LOGIN_PAGE: "optional-maybe" });
    expect(result.mode).toBe("on");
    expect(result.problem).toContain("LOGIN_PAGE");
    expect(result.problem).not.toContain("optional-maybe");
  });
});
