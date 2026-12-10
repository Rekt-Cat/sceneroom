import { afterEach, describe, expect, it, vi } from "vitest";
import { useCollabStore } from "@/collab/collabStore";
import { endCallWhenRefused } from "./voiceGuards";

describe("endCallWhenRefused", () => {
  afterEach(() => useCollabStore.setState({ status: "off" }));

  it("leaves the call when the server refuses the person, once", () => {
    const leave = vi.fn();
    const stop = endCallWhenRefused(leave);
    useCollabStore.setState({ status: "online" });
    expect(leave).not.toHaveBeenCalled();
    useCollabStore.setState({ status: "refused" });
    useCollabStore.setState({ detail: "still refused" });
    expect(leave).toHaveBeenCalledTimes(1);
    stop();
  });

  it("does nothing for other changes, or after it stopped watching", () => {
    const leave = vi.fn();
    const stop = endCallWhenRefused(leave);
    useCollabStore.setState({ status: "offline" });
    stop();
    useCollabStore.setState({ status: "refused" });
    expect(leave).not.toHaveBeenCalled();
  });
});
