import { beforeEach, describe, expect, it, vi } from "vitest";
import { createEmptyScene } from "@sceneroom/shared";
import { createSceneSession } from "./collabSession";
import { useCollabStore } from "./collabStore";

type Handlers = {
  onStatus: (event: { status: string }) => void;
  onAuthenticated: (event: { scope: string }) => void;
};

// The connection and the browser's copy are stood in for: only the handlers the session gives them are looked at
const provider = vi.hoisted(() => ({ handlers: null as unknown }));
vi.mock("@hocuspocus/provider", () => ({
  HocuspocusProvider: class {
    awareness = null;
    constructor(options: unknown) {
      provider.handlers = options;
    }
    destroy() {}
  },
}));
vi.mock("y-indexeddb", () => ({
  IndexeddbPersistence: class {
    whenSynced = new Promise<void>(() => {});
    destroy() {}
  },
}));

function connect(): Handlers {
  createSceneSession({
    projectId: "test-project",
    sceneId: "test-scene",
    url: "ws://localhost:1",
    token: {
      fresh: async () => "test-token",
      cached: async () => "test-token",
    },
    scene: createEmptyScene(),
    applyRemote: () => {},
  });
  return provider.handlers as Handlers;
}

describe("the connection status of a shared scene", () => {
  beforeEach(() => useCollabStore.getState().setStatus("off"));

  it("is not online while the server has not accepted the connection", () => {
    const handlers = connect();
    handlers.onStatus({ status: "connecting" });
    handlers.onStatus({ status: "connected" });
    expect(useCollabStore.getState().status).toBe("connecting");
  });

  it("is online once accepted, offline when the connection is lost", () => {
    const handlers = connect();
    handlers.onStatus({ status: "connecting" });
    handlers.onStatus({ status: "connected" });
    handlers.onAuthenticated({ scope: "read-write" });
    expect(useCollabStore.getState().status).toBe("online");
    handlers.onStatus({ status: "disconnected" });
    expect(useCollabStore.getState().status).toBe("offline");
  });
});
