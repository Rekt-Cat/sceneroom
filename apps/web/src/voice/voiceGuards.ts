import { useCollabStore } from "@/collab/collabStore";

/**
 * The call must not outlive the right to be in the project: when the server refuses this person (removed, or the link no
 * longer works) the microphone is stopped, even if the voice panel is no longer shown. Returns a function that stops watching.
 */
export function endCallWhenRefused(leave: () => void): () => void {
  return useCollabStore.subscribe((state, before) => {
    if (state.status === "refused" && before.status !== "refused") leave();
  });
}
