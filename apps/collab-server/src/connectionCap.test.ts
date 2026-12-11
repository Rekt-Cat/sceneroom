import { describe, expect, it } from "vitest";
import { RESERVATION_MS, createConnectionCap } from "./connectionCap";

describe("createConnectionCap", () => {
  it("lets in as many connections as the limit, even when they all ask before any opens", () => {
    const cap = createConnectionCap(2);
    const results = ["a", "b", "c", "d"].map((id) =>
      cap.tryReserve("erin", id),
    );
    expect(results).toEqual([true, true, false, false]);
  });

  it("counts each person on their own", () => {
    const cap = createConnectionCap(1);
    expect(cap.tryReserve("erin", "a")).toBe(true);
    expect(cap.tryReserve("dave", "b")).toBe(true);
    expect(cap.tryReserve("erin", "c")).toBe(false);
  });

  it("gives the place back when a connection closes, and closing twice or an unknown one is safe", () => {
    const cap = createConnectionCap(1);
    cap.tryReserve("erin", "a");
    cap.confirm("erin", "a");
    cap.remove("erin", "a");
    cap.remove("erin", "a");
    cap.remove("nobody", "x");
    expect(cap.tryReserve("erin", "b")).toBe(true);
  });

  it("frees a reservation whose connection never opened, but never an open connection", () => {
    let time = 0;
    const cap = createConnectionCap(2, () => time);
    cap.tryReserve("erin", "never-opened");
    cap.tryReserve("erin", "open");
    cap.confirm("erin", "open");
    expect(cap.tryReserve("erin", "c")).toBe(false);
    time = RESERVATION_MS + 1;
    expect(cap.tryReserve("erin", "c")).toBe(true);
    // the open one is still counted: only one more fits
    expect(cap.tryReserve("erin", "d")).toBe(false);
  });

  it("isFull says when a person is at the limit and reserves nothing", () => {
    const cap = createConnectionCap(1);
    expect(cap.isFull("erin")).toBe(false);
    expect(cap.isFull("erin")).toBe(false);
    cap.tryReserve("erin", "a");
    expect(cap.isFull("erin")).toBe(true);
    expect(cap.isFull("dave")).toBe(false);
  });

  it("a connection that opens after its reservation ran out takes its place again, unless it has closed", () => {
    let time = 0;
    const cap = createConnectionCap(1, () => time);
    cap.tryReserve("erin", "slow");
    time = RESERVATION_MS + 1;
    // Somebody else's connection took the free place while "slow" was still loading ... which then opens
    expect(cap.isFull("erin")).toBe(false);
    cap.confirm("erin", "slow");
    expect(cap.isFull("erin")).toBe(true);

    // One that closed before it was confirmed is not counted when its confirm arrives late
    cap.remove("erin", "slow");
    cap.tryReserve("erin", "quick");
    cap.remove("erin", "quick");
    cap.confirm("erin", "quick");
    expect(cap.isFull("erin")).toBe(false);
  });
});
