import { describe, expect, it } from "vitest";
import { originAllowed, printableOrigin } from "./originCheck";

describe("originAllowed", () => {
  const allowed = ["http://localhost:3000", "https://app.example.com"];
  it("accepts only an address that is in the list, exactly", () => {
    expect(originAllowed("http://localhost:3000", allowed)).toBe(true);
    expect(originAllowed("https://app.example.com", allowed)).toBe(true);
    expect(originAllowed("https://app.example.com.evil.test", allowed)).toBe(
      false,
    );
    expect(originAllowed("http://localhost:3001", allowed)).toBe(false);
    expect(originAllowed("null", allowed)).toBe(false);
  });
  it("refuses a request without an address, and any address when the list is empty", () => {
    expect(originAllowed(undefined, allowed)).toBe(false);
    expect(originAllowed("http://localhost:3000", [])).toBe(false);
  });
});

describe("printableOrigin", () => {
  it("quotes the address, so a line break cannot start a fake log line, and cuts long ones", () => {
    expect(printableOrigin("https://a.test\nerror fake")).not.toContain("\n");
    expect(printableOrigin("x".repeat(500)).length).toBeLessThan(110);
    expect(printableOrigin(undefined)).toBe("none");
  });
});
