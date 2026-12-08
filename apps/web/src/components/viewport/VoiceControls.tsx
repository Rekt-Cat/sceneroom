"use client";

import { useEffect, useRef, useState } from "react";
import { useCollabStore } from "@/collab/collabStore";
import { cleanName, defaultName } from "@/collab/presence";
import {
  joinVoice,
  leaveVoice,
  resumeVoiceSound,
  setVoiceMuted,
} from "@/voice/voiceController";
import type { VoicePerson } from "@/voice/voiceEngine";
import { speakingByVoiceId, voiceMarks } from "@/voice/voiceMarks";
import { useVoiceStore } from "@/voice/voiceStore";

/** The line people read before they join: where the audio goes and who can see what. Also in docs/backend/VOICE.md. */
export const VOICE_PRIVACY_TEXT =
  "Voice goes directly between the browsers in the call, not through our server. The others in the call can see your internet (IP) address. Nothing is recorded.";

const buttonClass =
  "rounded-md border border-ed-border px-2 py-1 text-xs text-ed-text hover:bg-ed-raised focus-visible:outline-2 focus-visible:outline-ed-accent disabled:opacity-40";

function statusOf(person: VoicePerson, speaking: boolean): string {
  if (person.link === "failed") return "could not connect";
  if (person.link === "connecting") return "connecting";
  if (person.muted) return "muted";
  if (speaking) return "talking";
  return "connected";
}

/** Join, mute and leave for the voice call, in a small panel under the top bar. Only for an online project with an account. */
export default function VoiceControls() {
  const active = useCollabStore((state) => state.active);
  const mode = useCollabStore((state) => state.mode);
  const status = useCollabStore((state) => state.status);
  const me = useCollabStore((state) => state.me);
  const others = useCollabStore((state) => state.people);
  const myName = useCollabStore((state) => state.myName);
  const voice = useVoiceStore();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);

  const speakers = speakingByVoiceId(voiceMarks(others, voice.people));
  const inCall = voice.phase === "in-call";
  const joining = voice.phase === "joining";

  // A short sentence for screen readers when the call starts, ends or something goes wrong
  const announcement = voice.notice
    ? voice.notice
    : inCall
      ? `In the voice call with ${voice.people.length} other ${voice.people.length === 1 ? "person" : "people"}.`
      : "";

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // "refused": the server did not let this person in (not a member, or removed), so there is no call to join
  if (!active || mode !== "account" || status === "refused") return null;

  const shownName = cleanName(myName ?? "") ?? defaultName(me?.clientId ?? 0);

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
        className={`${buttonClass} ${inCall ? "border-ed-accent" : ""}`}
      >
        {inCall ? (voice.muted ? "Voice (muted)" : "Voice (on)") : "Voice"}
      </button>
      <span role="status" className="sr-only" data-testid="voice-announce">
        {announcement}
      </span>
      {open && (
        <div
          id="voice-panel"
          role="dialog"
          aria-label="Voice call"
          className="absolute top-8 right-0 z-30 flex w-72 flex-col gap-2 rounded-lg border border-ed-border bg-ed-panel p-3 text-xs shadow-lg"
        >
          {!inCall && (
            <>
              <p className="text-ed-text-2" data-testid="voice-privacy">
                {VOICE_PRIVACY_TEXT}
              </p>
              <button
                type="button"
                data-testid="voice-join"
                disabled={joining}
                onClick={() => joinVoice(shownName)}
                className={buttonClass}
              >
                {joining ? "Joining…" : "Join voice"}
              </button>
            </>
          )}
          {inCall && (
            <>
              <ul
                className="flex flex-col gap-1"
                aria-label="People in the voice call"
              >
                <li
                  data-testid="voice-person-me"
                  className="flex justify-between"
                >
                  <span>{shownName} (you)</span>
                  <span className="text-ed-text-3">
                    {voice.muted
                      ? "muted"
                      : voice.speaking
                        ? "talking"
                        : "microphone on"}
                  </span>
                </li>
                {voice.people.map((person) => (
                  <li
                    key={person.id}
                    data-testid="voice-person"
                    className="flex justify-between"
                  >
                    <span>{person.name}</span>
                    <span className="text-ed-text-3">
                      {statusOf(person, speakers.get(person.id) === true)}
                    </span>
                  </li>
                ))}
              </ul>
              {voice.people.length === 0 && (
                <p className="text-ed-text-3">
                  You are the only one in the call so far.
                </p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="voice-mute"
                  aria-pressed={voice.muted}
                  onClick={() => setVoiceMuted(!voice.muted)}
                  className={buttonClass}
                >
                  {voice.muted ? "Unmute" : "Mute"}
                </button>
                <button
                  type="button"
                  data-testid="voice-leave"
                  onClick={() => leaveVoice()}
                  className={buttonClass}
                >
                  Leave
                </button>
              </div>
              {voice.soundBlocked && (
                <button
                  type="button"
                  data-testid="voice-sound"
                  onClick={() => resumeVoiceSound()}
                  className={buttonClass}
                >
                  Click to turn sound on
                </button>
              )}
            </>
          )}
          {voice.notice && (
            <p className="text-ed-text-2" data-testid="voice-notice">
              {voice.notice}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
