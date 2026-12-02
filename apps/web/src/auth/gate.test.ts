import { describe, expect, it } from "vitest";
import { decideGate, type GateInput } from "./gate";

const visitor: GateInput = {
  pathname: "/",
  search: "",
  signedIn: false,
  skippedLogin: false,
  active: true,
};
const decide = (change: Partial<GateInput>) =>
  decideGate({ ...visitor, ...change });

const PASS = { kind: "pass" };

describe("the login gate, row by row", () => {
  it("a first-time visitor to the home screen is sent to the login page", () => {
    expect(decide({})).toEqual({ kind: "login", next: "/" });
  });

  it("someone who chose to continue without an account sees the home screen", () => {
    expect(decide({ skippedLogin: true })).toEqual(PASS);
  });

  it("someone with a session sees the home screen", () => {
    expect(decide({ signedIn: true })).toEqual(PASS);
  });

  it("an online project needs an account: the login page comes first, also after 'continue'", () => {
    const online = { pathname: "/p/abc", search: "?online=account&scene=s1" };
    const expected = {
      kind: "login",
      next: "/p/abc?online=account&scene=s1",
    };
    expect(decide(online)).toEqual(expected);
    expect(decide({ ...online, skippedLogin: true })).toEqual(expected);
    expect(decide({ ...online, signedIn: true })).toEqual(PASS);
  });

  it("the old link and the local project open as before", () => {
    expect(decide({ pathname: "/p/abc", search: "" })).toEqual(PASS);
    expect(
      decide({ pathname: "/p/abc", search: "?collab=ws%3A%2F%2Fx" }),
    ).toEqual(PASS);
  });

  it("the login page, invitations and the API are never sent anywhere", () => {
    for (const pathname of ["/login", "/invite/token", "/api/me"]) {
      expect(decide({ pathname })).toEqual(PASS);
    }
  });

  it("with accounts off or LOGIN_PAGE=off nothing is ever sent to the login page", () => {
    expect(decide({ active: false })).toEqual(PASS);
    expect(
      decide({ active: false, pathname: "/p/abc", search: "?online=account" }),
    ).toEqual(PASS);
  });
});
