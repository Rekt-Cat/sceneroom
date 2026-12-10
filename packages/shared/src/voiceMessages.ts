import { z } from "zod";

/**
 * The messages of a voice call (docs/backend/VOICE.md). They travel as Hocuspocus stateless messages (a JSON text) on a
 * voice-only connection to the project document, and the collab server relays them between the people in the call. The
 * audio itself goes directly between browsers and never through here. Everything read from the network is checked with
 * these schemas, on the server and in the browser.
 */

/** The longest voice message the server accepts, in bytes (a normal offer is a few thousand). */
export const VOICE_MAX_MESSAGE_BYTES = 16_384;
export const VOICE_NAME_MAX_LENGTH = 30;
/** The longest session description, in characters, and in lines. */
export const VOICE_SDP_MAX_CHARS = 12_000;
export const VOICE_SDP_MAX_LINES = 200;
export const VOICE_CANDIDATE_MAX_CHARS = 1000;
/** The largest call the server may be set to, and the default. */
export const VOICE_MAX_PEOPLE_LIMIT = 12;
export const VOICE_DEFAULT_MAX_PEOPLE = 6;

/** A person's id inside one call: made by the server for each join (never an account id). */
export const voicePeerIdSchema = z.string().regex(/^[A-Za-z0-9-]{8,64}$/);

const nameSchema = z.string().trim().min(1).max(VOICE_NAME_MAX_LENGTH);

/**
 * A session description that only offers audio. Video, screen sharing and data channels are never wanted here, so a
 * description that asks for them, is too long, or has anything but plain text in it is refused before it reaches another
 * person's browser.
 */
export function isAudioOnlySdp(sdp: string): boolean {
  if (sdp.length === 0 || sdp.length > VOICE_SDP_MAX_CHARS) return false;
  // Only printable characters and the line breaks of the format
  if (/[^\r\n\x20-\x7e]/.test(sdp)) return false;
  const lines = sdp.split(/\r?\n/).filter((line) => line !== "");
  if (lines.length > VOICE_SDP_MAX_LINES) return false;
  if (lines[0] !== "v=0") return false;
  const media = lines.filter((line) => line.startsWith("m="));
  return media.length > 0 && media.every((line) => line.startsWith("m=audio "));
}

const sdpSchema = z.string().refine(isAudioOnlySdp, {
  message: "not an audio-only session description",
});

/** The extra words an ICE candidate may carry after `typ <kind>`. */
const CANDIDATE =
  /^candidate:[A-Za-z0-9+/]{1,32} \d{1,5} (?:udp|tcp|UDP|TCP) \d{1,10} [A-Za-z0-9:.-]{1,64} \d{1,5} typ (?:host|srflx|prflx|relay)(?: (?:raddr|rport|tcptype|generation|ufrag|network-id|network-cost) [A-Za-z0-9:.+/-]{1,64})*$/;

const candidateSchema = z
  .string()
  .max(VOICE_CANDIDATE_MAX_CHARS)
  .regex(CANDIDATE);

/** What one person sends another to set up the link between their browsers. */
export const voiceSignalDataSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("description"),
      type: z.enum(["offer", "answer"]),
      sdp: sdpSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("candidate"),
      candidate: candidateSchema,
      sdpMid: z.string().max(64).nullable(),
      sdpMLineIndex: z.number().int().min(0).max(15).nullable(),
    })
    .strict(),
]);
export type VoiceSignalData = z.infer<typeof voiceSignalDataSchema>;

/** Browser to server. `.strict()`: an extra field (for example a made-up `from`) makes the message invalid. */
export const voiceClientMessageSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("voice/join"), name: nameSchema }).strict(),
  z.object({ t: z.literal("voice/leave") }).strict(),
  z
    .object({
      t: z.literal("voice/signal"),
      to: voicePeerIdSchema,
      data: voiceSignalDataSchema,
    })
    .strict(),
  z.object({ t: z.literal("voice/mute"), muted: z.boolean() }).strict(),
]);
export type VoiceClientMessage = z.infer<typeof voiceClientMessageSchema>;

export const VOICE_REFUSAL_REASONS = [
  "full",
  "not-allowed",
  "already-in-call",
  "too-many-messages",
] as const;
export type VoiceRefusalReason = (typeof VOICE_REFUSAL_REASONS)[number];

const peerSchema = z
  .object({ id: voicePeerIdSchema, name: nameSchema, muted: z.boolean() })
  .strict();
export type VoicePeer = z.infer<typeof peerSchema>;

/** Server to browser. */
export const voiceServerMessageSchema = z.discriminatedUnion("t", [
  z
    .object({
      t: z.literal("voice/joined"),
      you: voicePeerIdSchema,
      max: z.number().int().min(2).max(VOICE_MAX_PEOPLE_LIMIT),
      /** The people who were in the call before you; you offer to each of them. */
      peers: z.array(peerSchema).max(VOICE_MAX_PEOPLE_LIMIT),
    })
    .strict(),
  z.object({ t: z.literal("voice/peer-joined"), peer: peerSchema }).strict(),
  z.object({ t: z.literal("voice/peer-left"), id: voicePeerIdSchema }).strict(),
  z
    .object({
      t: z.literal("voice/signal"),
      from: voicePeerIdSchema,
      data: voiceSignalDataSchema,
    })
    .strict(),
  z
    .object({
      t: z.literal("voice/mute"),
      from: voicePeerIdSchema,
      muted: z.boolean(),
    })
    .strict(),
  z
    .object({
      t: z.literal("voice/refused"),
      reason: z.enum(VOICE_REFUSAL_REASONS),
    })
    .strict(),
]);
export type VoiceServerMessage = z.infer<typeof voiceServerMessageSchema>;

export type VoiceParsed<T> =
  { ok: true; message: T } | { ok: false; reason: string };

/** How many bytes a text takes as UTF-8 (this package has no TextEncoder: it runs in the browser and in Node). */
function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

function parse<T>(
  schema: z.ZodType<T>,
  text: unknown,
  maxBytes: number,
): VoiceParsed<T> {
  if (typeof text !== "string") return { ok: false, reason: "not text" };
  if (utf8Length(text) > maxBytes) {
    return { ok: false, reason: "too big" };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: "not JSON" };
  }
  const result = schema.safeParse(json);
  return result.success
    ? { ok: true, message: result.data }
    : { ok: false, reason: "not a voice message" };
}

/** Reads a message that arrived at the server. The reason never repeats what was sent. */
export function parseVoiceClientMessage(
  text: unknown,
): VoiceParsed<VoiceClientMessage> {
  return parse(voiceClientMessageSchema, text, VOICE_MAX_MESSAGE_BYTES);
}

/** Reads a message that arrived in a browser. */
export function parseVoiceServerMessage(
  text: unknown,
): VoiceParsed<VoiceServerMessage> {
  return parse(voiceServerMessageSchema, text, VOICE_MAX_MESSAGE_BYTES);
}
