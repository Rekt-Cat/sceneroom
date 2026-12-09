"use client";

import {
  leaveVoice,
  joinVoice,
  resumeVoiceSound,
  setVoiceMuted,
} from "@/voice/voiceController";
import type { VoicePerson, VoiceState } from "@/voice/voiceEngine";

/** The line people read before they join: where the audio goes and who can see what. Also in docs/backend/VOICE.md. */
export const VOICE_PRIVACY_TEXT =
  "Voice goes directly between the browsers in the call, not through our server. The others in the call can see your internet (IP) address. Nothing is recorded.";

export const voiceButtonClass =
  "rounded-md border border-ed-border px-2 py-1 text-xs text-ed-text hover:bg-ed-raised focus-visible:outline-2 focus-visible:outline-ed-accent disabled:opacity-40";

function statusOf(person: VoicePerson, speaking: boolean): string {
  if (person.link === "failed") return "could not connect";
  if (person.link === "connecting") return "connecting";
  if (person.muted) return "muted";
  if (speaking) return "talking";
  return "connected";
}

function myStatus(voice: VoiceState): string {
  if (voice.muted) return "muted";
  return voice.speaking ? "talking" : "microphone on";
}

function JoinSection({ joining, name }: { joining: boolean; name: string }) {
  return (
    <>
      <p className="text-ed-text-2" data-testid="voice-privacy">
        {VOICE_PRIVACY_TEXT}
      </p>
      <button
        type="button"
        data-testid="voice-join"
        disabled={joining}
        onClick={() => joinVoice(name)}
        className={voiceButtonClass}
      >
        {joining ? "Joining…" : "Join voice"}
      </button>
    </>
  );
}

type PanelProps = {
  voice: VoiceState;
  name: string;
  speakers: ReadonlyMap<string, boolean>;
};

function PeopleList({ voice, name, speakers }: PanelProps) {
  return (
    <ul className="flex flex-col gap-1" aria-label="People in the voice call">
      <li data-testid="voice-person-me" className="flex justify-between">
        <span>{name} (you)</span>
        <span className="text-ed-text-3">{myStatus(voice)}</span>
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
  );
}

function CallButtons({ muted }: { muted: boolean }) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        data-testid="voice-mute"
        aria-pressed={muted}
        onClick={() => setVoiceMuted(!muted)}
        className={voiceButtonClass}
      >
        {muted ? "Unmute" : "Mute"}
      </button>
      <button
        type="button"
        data-testid="voice-leave"
        onClick={() => leaveVoice()}
        className={voiceButtonClass}
      >
        Leave
      </button>
    </div>
  );
}

function CallSection({ voice, name, speakers }: PanelProps) {
  return (
    <>
      <PeopleList voice={voice} name={name} speakers={speakers} />
      {voice.people.length === 0 && (
        <p className="text-ed-text-3">
          You are the only one in the call so far.
        </p>
      )}
      <CallButtons muted={voice.muted} />
      {voice.soundBlocked && (
        <button
          type="button"
          data-testid="voice-sound"
          onClick={() => resumeVoiceSound()}
          className={voiceButtonClass}
        >
          Click to turn sound on
        </button>
      )}
    </>
  );
}

/** The dropdown under the Voice button: join before the call, people and buttons during it. */
export function VoicePanel({ voice, name, speakers }: PanelProps) {
  const inCall = voice.phase === "in-call";
  return (
    <div
      id="voice-panel"
      role="dialog"
      aria-label="Voice call"
      className="absolute top-8 right-0 z-30 flex w-72 flex-col gap-2 rounded-lg border border-ed-border bg-ed-panel p-3 text-xs shadow-lg"
    >
      {inCall ? (
        <CallSection voice={voice} name={name} speakers={speakers} />
      ) : (
        <JoinSection joining={voice.phase === "joining"} name={name} />
      )}
      {voice.notice && (
        <p className="text-ed-text-2" data-testid="voice-notice">
          {voice.notice}
        </p>
      )}
    </div>
  );
}
