import { describe, expect, it } from "vitest";
import {
  guestDestination,
  loginAddress,
  needsAccount,
  safeReturnPath,
} from "./returnPath";

describe("safeReturnPath keeps our own addresses", () => {
  it("the home screen and a project", () => {
    expect(safeReturnPath("/")).toBe("/");
    expect(safeReturnPath("/p/abc-123_X")).toBe("/p/abc-123_X");
  });

  it("keeps only online=account and a good scene id from the query", () => {
    expect(safeReturnPath("/p/abc?online=account&scene=s1")).toBe(
      "/p/abc?online=account&scene=s1",
    );
    expect(safeReturnPath("/p/abc?scene=s1&online=account")).toBe(
      "/p/abc?online=account&scene=s1",
    );
    // An old link's collab server and token never travel through the login page
    expect(
      safeReturnPath("/p/abc?collab=ws%3A%2F%2Fx&token=secret&online=account"),
    ).toBe("/p/abc?online=account");
    expect(safeReturnPath("/p/abc?online=other&scene=a%20b")).toBe("/p/abc");
    // An encoded slash in the query is harmless: only checked parts are rebuilt
    expect(safeReturnPath("/p/abc?scene=a%2Fb&online=account")).toBe(
      "/p/abc?online=account",
    );
    expect(safeReturnPath("/p/abc#fragment")).toBe("/p/abc");
  });
});

describe("safeReturnPath refuses everything else (and goes home)", () => {
  const refused = [
    "//evil.example",
    "//evil.example/p/abc",
    "https://evil.example",
    "http://localhost:3000/p/abc",
    "javascript:alert(1)",
    "p/abc",
    "",
    "/\\evil.example",
    "/p/abc\\x",
    "/p/abc%2Fdef",
    "/p/abc%2fdef",
    "/p/abc%5Cdef",
    "/p/ab\nc",
    "/p/ab\tc",
    "/p/abc\u0000",
    "/p/a b",
    "/p/a%20b",
    "/p/abc/",
    "/p/abc/more",
    "/p/" + "x".repeat(65),
    "/p/abc?online=account&pad=" + "x".repeat(600),
    "/login",
    "/login?next=/p/abc",
    "/api/me",
    "/api/auth/sign-out",
    "/invite/secret-token",
    "/other",
  ];
  it.each(refused)("%j", (value) => {
    expect(safeReturnPath(value)).toBe("/");
  });

  it("anything that is not text", () => {
    for (const value of [undefined, null, 5, {}, ["/p/a"], true]) {
      expect(safeReturnPath(value)).toBe("/");
    }
  });
});

describe("needsAccount, guestDestination and loginAddress", () => {
  it("only an online project needs an account", () => {
    expect(needsAccount("/p/abc?online=account")).toBe(true);
    expect(needsAccount("/p/abc")).toBe(false);
    expect(needsAccount("/")).toBe(false);
    expect(needsAccount("//evil.example?online=account")).toBe(false);
  });

  it("a guest is sent back, except from an address that needs an account", () => {
    expect(guestDestination("/p/abc")).toBe("/p/abc");
    expect(guestDestination("/p/abc?online=account")).toBe("/");
    expect(guestDestination("https://evil.example")).toBe("/");
  });

  it("the login address carries where to go afterwards, safely encoded", () => {
    expect(loginAddress("/")).toBe("/login");
    expect(loginAddress("https://evil.example")).toBe("/login");
    expect(loginAddress("/p/abc?online=account&scene=s1")).toBe(
      "/login?next=%2Fp%2Fabc%3Fonline%3Daccount%26scene%3Ds1",
    );
    expect(loginAddress("/", "github")).toBe("/login?provider=github");
    expect(loginAddress("/p/abc", "github")).toBe(
      "/login?next=%2Fp%2Fabc&provider=github",
    );
    // A provider id that is not a plain id is left out
    expect(loginAddress("/", "a&b=c")).toBe("/login");
  });
});
