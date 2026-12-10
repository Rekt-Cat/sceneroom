import { describe, expect, it } from "vitest";
import {
  VOICE_MAX_MESSAGE_BYTES,
  VOICE_SDP_MAX_LINES,
  isAudioOnlySdp,
  parseVoiceClientMessage,
  parseVoiceServerMessage,
} from "./voiceMessages";

const PEER = "11111111-2222-3333-4444-555555555555";
const OTHER = "99999999-8888-7777-6666-555555555555";

const AUDIO_SDP = [
  "v=0",
  "o=- 4611731400430051336 2 IN IP4 127.0.0.1",
  "s=-",
  "t=0 0",
  "a=group:BUNDLE 0",
  "m=audio 9 UDP/TLS/RTP/SAVPF 111",
  "c=IN IP4 0.0.0.0",
  "a=rtpmap:111 opus/48000/2",
  "",
].join("\r\n");

const CANDIDATES = [
  "candidate:842163049 1 udp 1677729535 203.0.113.7 46154 typ srflx raddr 10.0.0.2 rport 46154 generation 0 ufrag abcd network-cost 999",
  "candidate:1 1 udp 2113937151 3f2c1a9e-7b1d-4c8a-9a52-0b1c4d5e6f70.local 54321 typ host generation 0",
  "candidate:3 1 tcp 1518280447 192.0.2.10 9 typ host tcptype active",
  "candidate:4 1 udp 41885439 2001:db8::1 3478 typ relay raddr 0.0.0.0 rport 0",
];

const signalOf = (data: unknown, extra: object = {}) =>
  JSON.stringify({ t: "voice/signal", to: PEER, data, ...extra });
const description = (sdp = AUDIO_SDP, type = "offer") => ({
  kind: "description",
  type,
  sdp,
});
const candidate = (text: string) => ({
  kind: "candidate",
  candidate: text,
  sdpMid: "0",
  sdpMLineIndex: 0,
});

describe("voice messages from a browser", () => {
  it("accepts join, leave, mute, a description and a candidate", () => {
    const texts = [
      JSON.stringify({ t: "voice/join", name: "  Alice " }),
      JSON.stringify({ t: "voice/leave" }),
      JSON.stringify({ t: "voice/mute", muted: true }),
      signalOf(description()),
      signalOf(description(AUDIO_SDP, "answer")),
      ...CANDIDATES.map((text) => signalOf(candidate(text))),
    ];
    for (const text of texts) {
      expect(parseVoiceClientMessage(text).ok, text.slice(0, 60)).toBe(true);
    }
  });

  it("trims a name and refuses an empty or too long one", () => {
    const joined = parseVoiceClientMessage(
      JSON.stringify({ t: "voice/join", name: "  Alice " }),
    );
    expect(joined.ok && joined.message).toEqual({
      t: "voice/join",
      name: "Alice",
    });
    for (const name of ["", "   ", "x".repeat(31)]) {
      expect(
        parseVoiceClientMessage(JSON.stringify({ t: "voice/join", name })).ok,
      ).toBe(false);
    }
  });

  it("refuses an unknown type, a made-up from, extra fields, wrong types and a bad target", () => {
    const bad = [
      JSON.stringify({ t: "voice/hack" }),
      JSON.stringify({ t: "voice/join", name: "A", from: PEER }),
      signalOf(description(), { from: OTHER }),
      signalOf(description(), { extra: 1 }),
      JSON.stringify({ t: "voice/mute", muted: "yes" }),
      JSON.stringify({ t: "voice/signal", to: "short", data: description() }),
      JSON.stringify({
        t: "voice/signal",
        to: "a b c d e f g h",
        data: description(),
      }),
      JSON.stringify({ t: "voice/signal", data: description() }),
      "[]",
      "null",
      "42",
    ];
    for (const text of bad) {
      expect(parseVoiceClientMessage(text).ok, text.slice(0, 60)).toBe(false);
    }
  });

  it("refuses text that is not JSON, not text at all, or over the size limit, without repeating it", () => {
    expect(parseVoiceClientMessage("{nope")).toEqual({
      ok: false,
      reason: "not JSON",
    });
    expect(parseVoiceClientMessage(undefined)).toEqual({
      ok: false,
      reason: "not text",
    });
    const huge = JSON.stringify({
      t: "voice/join",
      name: "x".repeat(VOICE_MAX_MESSAGE_BYTES),
    });
    expect(parseVoiceClientMessage(huge)).toEqual({
      ok: false,
      reason: "too big",
    });
    const result = parseVoiceClientMessage(
      JSON.stringify({ t: "voice/join", name: "SECRET-NAME", extra: 1 }),
    );
    expect(JSON.stringify(result)).not.toContain("SECRET-NAME");
  });

  it("refuses a description that asks for video, a data channel, or is not a description", () => {
    const withMedia = (line: string) => `${AUDIO_SDP}${line}\r\n`;
    const bad = [
      withMedia("m=video 9 UDP/TLS/RTP/SAVPF 96"),
      withMedia("m=application 9 UDP/DTLS/SCTP webrtc-datachannel"),
      "",
      "hello",
      AUDIO_SDP.replace("v=0", "v=1"),
      AUDIO_SDP.replace("m=audio", "m=text"),
      `${AUDIO_SDP}a=${"x".repeat(12_000)}`,
      `${AUDIO_SDP}\u0000`,
      `${AUDIO_SDP}a=é\r\n`,
      AUDIO_SDP.split("\r\n")[0] + "\r\ns=-\r\n", // no media section at all
    ];
    for (const sdp of bad) {
      expect(isAudioOnlySdp(sdp), JSON.stringify(sdp).slice(0, 50)).toBe(false);
      expect(parseVoiceClientMessage(signalOf(description(sdp))).ok).toBe(
        false,
      );
    }
    const manyLines = `${AUDIO_SDP}${"a=x\r\n".repeat(VOICE_SDP_MAX_LINES)}`;
    expect(isAudioOnlySdp(manyLines)).toBe(false);
  });

  it("refuses a candidate that is not the strict form, or is too long, or has a bad index", () => {
    const bad = [
      "",
      "hello",
      "candidate:1 1 udp 1 10.0.0.1 5 typ host; rm -rf",
      "candidate:1 1 icmp 1 10.0.0.1 5 typ host",
      "candidate:1 1 udp 1 10.0.0.1 5 typ evil",
      "candidate:1 1 udp 1 10.0.0.1 5 typ host <script>",
      `${CANDIDATES[0]} ${"x".repeat(1000)}`,
    ];
    for (const text of bad) {
      expect(
        parseVoiceClientMessage(signalOf(candidate(text))).ok,
        text.slice(0, 50),
      ).toBe(false);
    }
    const wrongIndex = { ...candidate(CANDIDATES[0]!), sdpMLineIndex: 99 };
    expect(parseVoiceClientMessage(signalOf(wrongIndex)).ok).toBe(false);
    const nullable = {
      ...candidate(CANDIDATES[0]!),
      sdpMid: null,
      sdpMLineIndex: null,
    };
    expect(parseVoiceClientMessage(signalOf(nullable)).ok).toBe(true);
  });
});

describe("voice messages from the server", () => {
  it("accepts every kind", () => {
    const peer = { id: PEER, name: "Bob", muted: false };
    const texts = [
      { t: "voice/joined", you: OTHER, max: 6, peers: [peer] },
      { t: "voice/peer-joined", peer },
      { t: "voice/peer-left", id: PEER },
      { t: "voice/signal", from: PEER, data: description() },
      { t: "voice/mute", from: PEER, muted: true },
      { t: "voice/refused", reason: "full" },
    ].map((message) => JSON.stringify(message));
    for (const text of texts) {
      expect(parseVoiceServerMessage(text).ok, text.slice(0, 60)).toBe(true);
    }
  });

  it("refuses a bad reason, a bad size, too many people and extra fields", () => {
    const peer = { id: PEER, name: "Bob", muted: false };
    const bad = [
      { t: "voice/refused", reason: "because" },
      { t: "voice/joined", you: OTHER, max: 99, peers: [] },
      { t: "voice/joined", you: OTHER, max: 1, peers: [] },
      {
        t: "voice/joined",
        you: OTHER,
        max: 6,
        peers: Array.from({ length: 13 }, () => peer),
      },
      { t: "voice/peer-left", id: PEER, extra: true },
      { t: "voice/signal", from: "x", data: description() },
    ].map((message) => JSON.stringify(message));
    for (const text of bad) {
      expect(parseVoiceServerMessage(text).ok, text.slice(0, 60)).toBe(false);
    }
  });
});
