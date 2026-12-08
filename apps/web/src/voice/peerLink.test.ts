import { describe, expect, it } from "vitest";
import type { VoiceSignalData } from "@sceneroom/shared";
import { createPeerLink, type PeerConnectionLike } from "./peerLink";
import { LINK_TIMEOUT_MS, MAX_QUEUED_CANDIDATES } from "./mesh";

const SDP = "v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n";
const flush = () => new Promise((r) => setTimeout(r, 0));

function setup(offerer: boolean) {
  const pc = {
    connectionState: "new",
    localDescription: null as { type: string; sdp: string } | null,
    remoteDescription: null as unknown,
    closed: false,
    added: [] as unknown[],
    candidates: [] as unknown[],
    offers: [] as unknown[],
    onicecandidate: null,
    ontrack: null,
    onconnectionstatechange: null as (() => void) | null,
    addTrack(t: unknown) {
      this.added.push(t);
    },
    async createOffer(o: unknown) {
      this.offers.push(o);
      return { type: "offer", sdp: SDP };
    },
    async createAnswer() {
      return { type: "answer", sdp: SDP };
    },
    async setLocalDescription(d: { type: string; sdp: string }) {
      this.localDescription = d;
    },
    async setRemoteDescription(d: unknown) {
      this.remoteDescription = d;
    },
    async addIceCandidate(c: unknown) {
      this.candidates.push(c);
    },
    close() {
      this.closed = true;
    },
  };
  const sent: VoiceSignalData[] = [];
  const states: string[] = [];
  const timers = new Map<number, { cb: () => void; ms: number }>();
  let id = 0;
  const track = {} as MediaStreamTrack;
  const link = createPeerLink({
    offerer,
    localStream: { getAudioTracks: () => [track] } as unknown as MediaStream,
    createConnection: () => pc as unknown as PeerConnectionLike,
    send: (d) => sent.push(d),
    onState: (s) => states.push(s),
    onRemoteStream: () => undefined,
    setTimer: (cb, ms) => {
      timers.set(++id, { cb, ms });
      return id;
    },
    clearTimer: (h) => {
      timers.delete(h as number);
    },
  });
  const fire = (ms: number) => {
    const found = [...timers].find(([, t]) => t.ms === ms);
    if (!found) throw new Error(`no timer of ${ms}`);
    timers.delete(found[0]);
    found[1].cb();
  };
  return { pc, link, sent, states, timers, fire };
}

describe("peer link", () => {
  it("adds only the audio track and the offerer sends an offer", async () => {
    const s = setup(true);
    s.link.start();
    await flush();
    expect(s.pc.added).toHaveLength(1);
    expect(s.sent).toEqual([{ kind: "description", type: "offer", sdp: SDP }]);
  });

  it("the other side sends nothing until it gets an offer, then answers", async () => {
    const s = setup(false);
    s.link.start();
    await flush();
    expect(s.sent).toEqual([]);
    s.link.handleSignal({ kind: "description", type: "offer", sdp: SDP });
    await flush();
    expect(s.sent).toEqual([{ kind: "description", type: "answer", sdp: SDP }]);
  });

  it("keeps network addresses that come early and uses them after the description", async () => {
    const s = setup(false);
    s.link.start();
    const c: VoiceSignalData = {
      kind: "candidate",
      candidate: "candidate:1 1 udp 1 1.2.3.4 5 typ host",
      sdpMid: "0",
      sdpMLineIndex: 0,
    };
    s.link.handleSignal(c);
    await flush();
    expect(s.pc.candidates).toHaveLength(0);
    s.link.handleSignal({ kind: "description", type: "offer", sdp: SDP });
    await flush();
    expect(s.pc.candidates).toHaveLength(1);
  });

  it("drops early addresses past the limit", async () => {
    const s = setup(false);
    s.link.start();
    const c: VoiceSignalData = {
      kind: "candidate",
      candidate: "candidate:1 1 udp 1 1.2.3.4 5 typ host",
      sdpMid: "0",
      sdpMLineIndex: 0,
    };
    for (let i = 0; i < MAX_QUEUED_CANDIDATES + 20; i++) s.link.handleSignal(c);
    await flush();
    s.link.handleSignal({ kind: "description", type: "offer", sdp: SDP });
    await flush();
    expect(s.pc.candidates).toHaveLength(MAX_QUEUED_CANDIDATES);
  });

  it("becomes connected when the connection is", () => {
    const s = setup(true);
    s.link.start();
    s.pc.connectionState = "connected";
    s.pc.onconnectionstatechange?.();
    expect(s.states).toEqual(["connected"]);
    expect([...s.timers]).toHaveLength(0);
  });

  it("the offerer restarts after 2 s and 6 s, then gives up", async () => {
    const s = setup(true);
    s.link.start();
    await flush();
    s.pc.connectionState = "failed";
    s.pc.onconnectionstatechange?.();
    s.fire(2000);
    await flush();
    expect(s.pc.offers.at(-1)).toEqual({ iceRestart: true });
    s.pc.onconnectionstatechange?.();
    s.fire(6000);
    await flush();
    expect(s.pc.offers).toHaveLength(3);
    s.pc.onconnectionstatechange?.();
    expect(s.states.at(-1)).toBe("failed");
    expect(s.pc.closed).toBe(true);
  });

  it("the answering side fails after the link timeout", () => {
    const s = setup(false);
    s.link.start();
    s.fire(LINK_TIMEOUT_MS);
    expect(s.states).toEqual(["failed"]);
  });

  it("the answering side keeps the connection open when it is disturbed, so the restart can arrive", async () => {
    const s = setup(false);
    s.link.start();
    s.pc.connectionState = "connected";
    s.pc.onconnectionstatechange?.();
    s.pc.connectionState = "disconnected";
    s.pc.onconnectionstatechange?.();
    expect(s.states).toEqual(["connected", "connecting"]);
    expect(s.pc.closed).toBe(false);
    // the offerer's restart offer is accepted and answered
    s.link.handleSignal({ kind: "description", type: "offer", sdp: SDP });
    await flush();
    expect(s.sent.at(-1)).toMatchObject({ type: "answer" });
    s.pc.connectionState = "connected";
    s.pc.onconnectionstatechange?.();
    expect(s.states.at(-1)).toBe("connected");
  });

  it("the answering side gives up after the link timeout, without closing the connection itself", () => {
    const s = setup(false);
    s.link.start();
    s.pc.connectionState = "connected";
    s.pc.onconnectionstatechange?.();
    s.pc.connectionState = "failed";
    s.pc.onconnectionstatechange?.();
    s.fire(LINK_TIMEOUT_MS);
    expect(s.states.at(-1)).toBe("failed");
    expect(s.pc.closed).toBe(false);
    s.link.close();
    expect(s.pc.closed).toBe(true);
  });

  it("one network address that cannot be used does not end the link", async () => {
    for (const offerer of [true, false]) {
      const s = setup(offerer);
      s.pc.remoteDescription = { type: "offer", sdp: SDP };
      s.pc.addIceCandidate = async () => {
        throw new Error("bad address");
      };
      s.link.start();
      s.link.handleSignal({
        kind: "candidate",
        candidate: "candidate:1 1 udp 1 192.0.2.1 9 typ host",
        sdpMid: "0",
        sdpMLineIndex: 0,
      });
      await flush();
      expect(s.states).not.toContain("failed");
      expect(s.pc.closed).toBe(false);
    }
  });

  it("the offerer counts its tries from zero again after the link recovers", async () => {
    const s = setup(true);
    s.link.start();
    await flush();
    for (let round = 0; round < 3; round++) {
      s.pc.connectionState = "connected";
      s.pc.onconnectionstatechange?.();
      s.pc.connectionState = "disconnected";
      s.pc.onconnectionstatechange?.();
      s.fire(2000); // always the first wait, never the 6 s one or the end
      await flush();
    }
    expect(s.states).not.toContain("failed");
    expect(s.pc.closed).toBe(false);
  });

  it("addresses that arrive before the answer to a restart offer wait for it", async () => {
    const s = setup(true);
    s.link.start();
    await flush();
    s.link.handleSignal({ kind: "description", type: "answer", sdp: SDP });
    await flush();
    s.pc.connectionState = "disconnected";
    s.pc.onconnectionstatechange?.();
    s.fire(2000);
    await flush(); // the restart offer is out; no answer yet
    s.link.handleSignal({
      kind: "candidate",
      candidate: "candidate:2 1 udp 1 192.0.2.2 9 typ host",
      sdpMid: "0",
      sdpMLineIndex: 0,
    });
    await flush();
    expect(s.pc.candidates).toHaveLength(0);
    s.link.handleSignal({ kind: "description", type: "answer", sdp: SDP });
    await flush();
    expect(s.pc.candidates).toHaveLength(1);
  });

  it("close stops timers and the connection, and twice is safe", () => {
    const s = setup(true);
    s.link.start();
    s.link.close();
    s.link.close();
    expect([...s.timers]).toHaveLength(0);
    expect(s.pc.closed).toBe(true);
    s.link.handleSignal({ kind: "description", type: "answer", sdp: SDP });
  });
});
