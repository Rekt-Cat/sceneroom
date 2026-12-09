"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { useCollabStore } from "@/collab/collabStore";
import { cleanName, defaultName } from "@/collab/presence";
import type { VoiceState } from "@/voice/voiceEngine";
import { speakingByVoiceId, voiceMarks } from "@/voice/voiceMarks";
import { useVoiceStore } from "@/voice/voiceStore";
import { VoicePanel, voiceButtonClass } from "./VoicePanel";

export { VOICE_PRIVACY_TEXT } from "./VoicePanel";

/** A short sentence for screen readers when the call starts, ends or something goes wrong. */
function announcementFor(voice: VoiceState): string {
  if (voice.notice) return voice.notice;
  if (voice.phase !== "in-call") return "";
  const count = voice.people.length;
  return `In the voice call with ${count} other ${count === 1 ? "person" : "people"}.`;
}

function toggleLabel(voice: VoiceState): string {
  if (voice.phase !== "in-call") return "Voice";
  return voice.muted ? "Voice (muted)" : "Voice (on)";
}

/** Escape closes the panel and puts the focus back on the button that opened it. */
function useCloseOnEscape(
  open: boolean,
  close: () => void,
  trigger: RefObject<HTMLButtonElement | null>,
) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      trigger.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close, trigger]);
}

/** Join, mute and leave for the voice call, in a small panel under the top bar. Only for an online project with an account. */
export default function VoiceControls() {
  const active = useCollabStore((state) => state.active);
  const mode = useCollabStore((state) => state.mode);
  const status = useCollabStore((state) => state.status);
  const clientId = useCollabStore((state) => state.me?.clientId ?? 0);
  const others = useCollabStore((state) => state.people);
  const myName = useCollabStore((state) => state.myName);
  const voice = useVoiceStore();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useCloseOnEscape(open, () => setOpen(false), trigger);

  // "refused": the server did not let this person in (not a member, or removed), so there is no call to join
  if (!active || mode !== "account" || status === "refused") return null;

  const inCall = voice.phase === "in-call";
  return (
    <div className="relative ml-1" data-testid="voice-controls">
      <button
        ref={trigger}
        type="button"
        data-testid="voice-toggle"
        aria-expanded={open}
        aria-controls="voice-panel"
        title="Voice call"
        onClick={() => setOpen((value) => !value)}
        className={`${voiceButtonClass} ${inCall ? "border-ed-accent" : ""}`}
      >
        {toggleLabel(voice)}
      </button>
      <span role="status" className="sr-only" data-testid="voice-announce">
        {announcementFor(voice)}
      </span>
      {open && (
        <VoicePanel
          voice={voice}
          name={cleanName(myName ?? "") ?? defaultName(clientId)}
          speakers={speakingByVoiceId(voiceMarks(others, voice.people))}
        />
      )}
    </div>
  );
}
