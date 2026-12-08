import type { Vec3 } from "./presence";

/** What the 3D view needs from the running presence: to tell the others where this person's pointer is. */
export type CursorSender = (position: Vec3 | null) => void;

let sender: CursorSender | null = null;

export function setCursorSender(next: CursorSender | null): void {
  sender = next;
}

/** Tells the others where the pointer is in the scene (null = it left the view). Does nothing when not online. */
export function sendCursor(position: Vec3 | null): void {
  sender?.(position);
}

/** What is shared about this person's voice call: their id in the call and whether they are speaking, or null. */
export type VoiceMark = { id: string; speaking: boolean } | null;
export type VoiceSender = (mark: VoiceMark) => void;

let voiceSender: VoiceSender | null = null;
/** Kept so a new connection (the scene tab changed) shares it again at once. */
let lastVoiceMark: VoiceMark = null;

export function setVoiceSender(next: VoiceSender | null): void {
  voiceSender = next;
  if (next) next(lastVoiceMark);
}

/** Tells the others that this person is in the call (or left it, with null) and whether they are speaking. */
export function sendVoiceMark(mark: VoiceMark): void {
  lastVoiceMark = mark;
  voiceSender?.(mark);
}
