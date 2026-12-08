import { create } from "zustand";
import { INITIAL_VOICE_STATE, type VoiceState } from "./voiceEngine";

/** What the voice buttons and the list show. The engine writes to it; components only read it. */
export const useVoiceStore = create<VoiceState>()(() => INITIAL_VOICE_STATE);

export function setVoiceState(state: VoiceState): void {
  useVoiceStore.setState(state, true);
}

export function resetVoiceState(): void {
  useVoiceStore.setState(INITIAL_VOICE_STATE, true);
}
