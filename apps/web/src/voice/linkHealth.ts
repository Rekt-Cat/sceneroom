import type { LinkState } from "./voiceEngine";
import {
  ANSWERER_WAIT_MS,
  LINK_TIMEOUT_MS,
  MAX_OFFER_REARMS,
  restartDelay,
} from "./mesh";

export type Timers = {
  setTimer: (callback: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

/** The state of one link and its timers: when to try again, when to give up. */
export type Health = {
  isClosed: () => boolean;
  /** Starts the "give up after the usual time" timer. */
  watch: () => void;
  /** The connection works: stop waiting and forget the failed tries. */
  connected: () => void;
  /** Something is wrong with the link: the offerer tries again a little later (twice), the other side waits for that. */
  troubled: () => void;
  /** An offer arrived on the answering side: the offerer is still trying, so the give-up time starts again (a few times only). */
  offerReceived: () => void;
  close: () => void;
};

export function createHealth(
  options: { offerer: boolean; onState: (state: LinkState) => void },
  pc: { close: () => void },
  timers: Timers,
  restart: () => void,
): Health {
  let closed = false;
  let state: LinkState = "connecting";
  let attempt = 0;
  let rearms = 0;
  let timer: unknown = null;

  const setState = (next: LinkState) => {
    if (closed || state === next || state === "failed") return;
    state = next;
    options.onState(next);
  };
  const stopTimer = () => {
    if (timer !== null) timers.clearTimer(timer);
    timer = null;
  };
  /** The link is lost. The offerer closes the connection (it has no more tries); the other side leaves it for `close`. */
  const failNow = (closeConnection: boolean) => {
    stopTimer();
    setState("failed");
    if (closeConnection) pc.close();
  };
  const giveUpAfter = options.offerer ? LINK_TIMEOUT_MS : ANSWERER_WAIT_MS;
  const watch = () => {
    stopTimer();
    timer = timers.setTimer(() => {
      timer = null;
      if (closed || state === "connected") return;
      if (options.offerer) troubled();
      else failNow(false);
    }, giveUpAfter);
  };
  const troubled = () => {
    if (closed || state === "failed") return;
    if (!options.offerer) {
      // The connection stays open: the offerer's restart arrives on it. Give up only after the usual time.
      if (timer === null) {
        setState("connecting");
        watch();
      }
      return;
    }
    const wait = restartDelay(attempt);
    if (wait === null) {
      failNow(true);
      return;
    }
    attempt += 1;
    stopTimer();
    timer = timers.setTimer(() => {
      timer = null;
      if (closed) return;
      setState("connecting");
      watch();
      restart();
    }, wait);
  };

  return {
    isClosed: () => closed,
    watch,
    troubled,
    offerReceived() {
      if (closed || options.offerer || state !== "connecting") return;
      if (rearms++ < MAX_OFFER_REARMS) watch();
    },
    connected() {
      stopTimer();
      attempt = 0;
      rearms = 0;
      setState("connected");
    },
    close() {
      closed = true;
      stopTimer();
    },
  };
}
