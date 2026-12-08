import { describe, expect, it } from "vitest";
import { DEFAULT_STUN_URLS, parseStunUrls } from "./voiceConfig";
import {
  addPerson,
  failedLinkNotice,
  newPerson,
  peersToOffer,
  removePerson,
  restartDelay,
  updatePerson,
} from "./mesh";
import {
  SPEAKING_OFF_DB,
  SPEAKING_ON_DB,
  createSpeakingDetector,
  levelDb,
  levelDbFromBytes,
} from "./speaking";
import { describeMicError, voiceUnavailableReason } from "./micErrors";
import { parseVoiceClientMessage } from "@sceneroom/shared";
import { cleanName } from "../collab/presence";
import { INITIAL_VOICE_STATE } from "./voiceEngine";
import { resetVoiceState, setVoiceState, useVoiceStore } from "./voiceStore";

describe("parseStunUrls", () => {
  it("uses the default when nothing is set", () => {
    expect(parseStunUrls(undefined)).toEqual({
      stunUrls: [...DEFAULT_STUN_URLS],
      problem: null,
    });
    expect(parseStunUrls("  ").stunUrls).toEqual([...DEFAULT_STUN_URLS]);
  });
  it("reads a list and `off`", () => {
    expect(
      parseStunUrls("stun:a.example:3478, stuns:b.example").stunUrls,
    ).toEqual(["stun:a.example:3478", "stuns:b.example"]);
    expect(parseStunUrls("OFF")).toEqual({ stunUrls: [], problem: null });
  });
  it("refuses turn: and anything else, and falls back to the default", () => {
    for (const bad of [
      "turn:x.example",
      "turns:x.example",
      "http://x",
      "stun:a b",
      ",",
    ]) {
      const result = parseStunUrls(bad);
      expect(result.stunUrls).toEqual([...DEFAULT_STUN_URLS]);
      expect(result.problem).not.toBeNull();
    }
    expect(parseStunUrls("stun:ok.example,turn:x.example").stunUrls).toEqual([
      ...DEFAULT_STUN_URLS,
    ]);
  });
});

describe("mesh", () => {
  it("the later joiner offers to everyone in its list", () => {
    expect(peersToOffer([{ id: "a" }, { id: "b" }])).toEqual(["a", "b"]);
    expect(peersToOffer([])).toEqual([]);
  });
  it("restarts twice (2 s, 6 s) and then stops", () => {
    expect(restartDelay(0)).toBe(2000);
    expect(restartDelay(1)).toBe(6000);
    expect(restartDelay(2)).toBeNull();
  });
  it("changes the roster without changing the old list", () => {
    const a = newPerson({ id: "a", name: "Ann", muted: false });
    const list = addPerson([], a);
    const muted = updatePerson(list, "a", { muted: true, link: "connected" });
    expect(list[0]?.muted).toBe(false);
    expect(muted[0]).toMatchObject({ muted: true, link: "connected" });
    expect(addPerson(muted, a)).toHaveLength(1);
    expect(removePerson(muted, "a")).toEqual([]);
    expect(removePerson(muted, "zzz")).toHaveLength(1);
  });
  it("says plainly that a link failed", () => {
    expect(failedLinkNotice("Bob")).toContain("Bob");
  });
});

describe("speaking", () => {
  it("measures levels", () => {
    expect(levelDb([])).toBe(-100);
    expect(levelDb([0, 0, 0])).toBe(-100);
    expect(levelDb([1, -1, 1, -1])).toBeCloseTo(0, 5);
    expect(levelDb([0.1, -0.1])).toBeCloseTo(-20, 5);
    expect(levelDbFromBytes([128, 128])).toBe(-100);
    expect(levelDbFromBytes([255, 1])).toBeGreaterThan(-1);
  });
  it("needs 100 ms of loud to start and 400 ms of quiet to stop", () => {
    const d = createSpeakingDetector();
    expect(d.update(-30, 0)).toBe(false);
    expect(d.update(-30, 99)).toBe(false);
    expect(d.update(-30, 100)).toBe(true);
    expect(d.update(-80, 200)).toBe(true);
    expect(d.update(-80, 599)).toBe(true);
    expect(d.update(-80, 600)).toBe(false);
  });
  it("a short click does not count, and a short pause does not stop", () => {
    const d = createSpeakingDetector();
    d.update(-30, 0);
    d.update(-80, 50);
    expect(d.update(-30, 120)).toBe(false);
    const e = createSpeakingDetector();
    e.update(-30, 0);
    e.update(-30, 100);
    e.update(-80, 150);
    expect(e.update(-30, 300)).toBe(true);
    expect(e.update(-80, 400)).toBe(true);
  });
  it("a level between the two thresholds changes nothing", () => {
    const between = (SPEAKING_ON_DB + SPEAKING_OFF_DB) / 2;
    const d = createSpeakingDetector();
    for (let t = 0; t < 2000; t += 100)
      expect(d.update(between, t)).toBe(false);
    d.update(-30, 2000);
    d.update(-30, 2100);
    for (let t = 2200; t < 5000; t += 100)
      expect(d.update(between, t)).toBe(true);
  });
  it("never ends in a state the thresholds forbid, for generated levels", () => {
    let seed = 7;
    const next = () =>
      (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const d = createSpeakingDetector();
    let loudSince: number | null = null;
    for (let t = 0; t < 60_000; t += 100) {
      const db = -100 + next() * 90;
      const speaking = d.update(db, t);
      loudSince = db > SPEAKING_ON_DB ? (loudSince ?? t) : null;
      // Loud for 100 ms in a row must mean speaking
      if (loudSince !== null && t - loudSince >= 100)
        expect(speaking).toBe(true);
    }
    d.reset();
    expect(d.update(-90, 0)).toBe(false);
  });
});

describe("micErrors", () => {
  it("names each kind in plain words", () => {
    expect(describeMicError({ name: "NotAllowedError" }).message).toMatch(
      /blocked/,
    );
    expect(describeMicError({ name: "NotFoundError" }).message).toMatch(
      /No microphone/,
    );
    expect(describeMicError({ name: "NotReadableError" }).message).toMatch(
      /in use/,
    );
    expect(describeMicError({ name: "OverconstrainedError" }).retryPlain).toBe(
      true,
    );
    expect(describeMicError(new Error("secret detail")).message).not.toContain(
      "secret",
    );
    expect(describeMicError(null).retryPlain).toBe(false);
  });
  it("explains why voice is unavailable", () => {
    const ok = {
      isSecureContext: true,
      hasGetUserMedia: true,
      hasPeerConnection: true,
    };
    expect(voiceUnavailableReason(ok)).toBeNull();
    expect(voiceUnavailableReason({ ...ok, isSecureContext: false })).toMatch(
      /secure/,
    );
    expect(voiceUnavailableReason({ ...ok, hasPeerConnection: false })).toMatch(
      /cannot/,
    );
  });
});

describe("voiceStore", () => {
  it("holds a state and resets it", () => {
    setVoiceState({
      ...INITIAL_VOICE_STATE,
      phase: "in-call",
      you: "x",
      max: 6,
    });
    expect(useVoiceStore.getState().phase).toBe("in-call");
    resetVoiceState();
    expect(useVoiceStore.getState()).toMatchObject(INITIAL_VOICE_STATE);
  });
});

describe("long names", () => {
  it("any name the page sends is cut so the server accepts the join", () => {
    const typed = [
      "x".repeat(31),
      "y".repeat(500),
      "a".repeat(29) + "   b",
      "  \t " + "z".repeat(40),
      "\u{1F600}".repeat(40),
    ];
    for (const raw of typed) {
      const name = cleanName(raw);
      expect(name, raw.slice(0, 10)).not.toBeNull();
      const parsed = parseVoiceClientMessage(
        JSON.stringify({ t: "voice/join", name }),
      );
      expect(parsed.ok, raw.slice(0, 10)).toBe(true);
    }
  });
});
