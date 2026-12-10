/**
 * Counts the open connections of each signed-in person, so one account cannot hold an unlimited number of them. Every
 * connection has an id of its own (a browser socket can open the same document several times, so the socket and the
 * document name are not enough).
 *
 * A place is reserved at the moment the token is accepted, in the same step as the check, so connections that arrive
 * together cannot all pass. It is confirmed when the connection opens and given back when it closes. A reservation that is
 * never confirmed (the connection failed before it opened) runs out by itself; a connection that opens after its
 * reservation ran out (a very slow document load) takes its place again, unless it has already closed.
 */
export type ConnectionCap = {
  /** Whether the person is at the limit now. Reserves nothing: a cheap check before the expensive ones. */
  isFull: (userId: string) => boolean;
  /** Reserves a place for a new connection of this person, or says false when they are at the limit. */
  tryReserve: (userId: string, connectionId: string) => boolean;
  /** The connection is open: keep its place until `remove`. */
  confirm: (userId: string, connectionId: string) => void;
  /** Safe to call for a connection that was never reserved, and twice. */
  remove: (userId: string, connectionId: string) => void;
};

type Place = { confirmed: boolean; at: number };

/** How long a place may stay reserved without the connection opening (ms). */
export const RESERVATION_MS = 30_000;
/** How long a closed connection is remembered, so a late `confirm` for it is not counted again (ms). */
const CLOSED_MEMORY_MS = 2 * RESERVATION_MS;

export function createConnectionCap(
  max: number,
  now: () => number = Date.now,
): ConnectionCap {
  const open = new Map<string, Map<string, Place>>();
  const closed = new Map<string, number>();

  const dropRunOut = (places: Map<string, Place>) => {
    for (const [id, place] of places) {
      if (!place.confirmed && now() - place.at > RESERVATION_MS) {
        places.delete(id);
      }
    }
  };
  const forgetOldClosed = () => {
    for (const [id, at] of closed) {
      if (now() - at > CLOSED_MEMORY_MS) closed.delete(id);
    }
  };
  const placesOf = (userId: string) => {
    const places = open.get(userId);
    if (places) dropRunOut(places);
    return places;
  };

  return {
    isFull: (userId) => (placesOf(userId)?.size ?? 0) >= max,
    tryReserve(userId, connectionId) {
      const places = placesOf(userId) ?? new Map<string, Place>();
      if (places.size >= max) return false;
      places.set(connectionId, { confirmed: false, at: now() });
      open.set(userId, places);
      return true;
    },
    confirm(userId, connectionId) {
      const places = open.get(userId) ?? new Map<string, Place>();
      const place = places.get(connectionId);
      if (place) {
        place.confirmed = true;
        return;
      }
      // Its reservation ran out while it loaded; it is open, so it counts. Not when it has already closed.
      if (closed.has(connectionId)) return;
      places.set(connectionId, { confirmed: true, at: now() });
      open.set(userId, places);
    },
    remove(userId, connectionId) {
      forgetOldClosed();
      closed.set(connectionId, now());
      const places = open.get(userId);
      if (!places) return;
      places.delete(connectionId);
      if (places.size === 0) open.delete(userId);
    },
  };
}
