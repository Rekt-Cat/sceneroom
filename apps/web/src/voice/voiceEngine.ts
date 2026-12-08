/**
 * What the screen needs from a voice call, and nothing about how the audio travels. The mesh in this folder (browsers
 * talk directly) is one engine; a media server such as LiveKit could be another, and the buttons would not change.
 */

/** How the audio link to one other person stands. */
export type LinkState = "connecting" | "connected" | "failed";

export type VoicePerson = {
  /** Made by the server for this call (never an account id). */
  id: string;
  name: string;
  muted: boolean;
  speaking: boolean;
  link: LinkState;
};

/**
 * off: not in a call. joining: asking the microphone and the server. in-call: in the call. ended: the call stopped by
 * itself (see `notice`); pressing Join starts again.
 */
export type VoicePhase = "off" | "joining" | "in-call" | "ended";

export type VoiceState = {
  phase: VoicePhase;
  /** My id in the call, once joined. */
  you: string | null;
  /** The most people allowed in this call (from the server). */
  max: number;
  /** I have muted myself. */
  muted: boolean;
  /** I am speaking now (from my own microphone level). */
  speaking: boolean;
  people: VoicePerson[];
  /** A plain sentence for the person: why the call ended, why joining failed, a link that failed. Empty = nothing to say. */
  notice: string;
  /** True when the browser blocked playing the others' sound until a click (Safari). */
  soundBlocked: boolean;
};

export const INITIAL_VOICE_STATE: VoiceState = {
  phase: "off",
  you: null,
  max: 0,
  muted: false,
  speaking: false,
  people: [],
  notice: "",
  soundBlocked: false,
};

export type VoiceEngine = {
  /** Opens the microphone (call this inside the click) and joins. Never throws: problems end up in `notice`. */
  join: (name: string) => Promise<void>;
  /** Leaves and stops every microphone track. Safe to call many times. */
  leave: () => void;
  setMuted: (muted: boolean) => void;
  /** Plays the sound again after the browser blocked it (needs a click). */
  resumeSound: () => void;
  getState: () => VoiceState;
  /** Calls the listener after every change. Returns the function that stops listening. */
  subscribe: (listener: (state: VoiceState) => void) => () => void;
};
