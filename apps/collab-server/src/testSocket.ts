/** A WebSocket for tests that sends the `Origin` header a browser would send (Node's own one sends none). */
export const TEST_ORIGIN = "http://localhost:3000";

export function webSocketWithOrigin(origin: string = TEST_ORIGIN) {
  return class OriginWebSocket extends WebSocket {
    constructor(url: string | URL, protocols?: string | string[]) {
      // Node's WebSocket accepts `headers` next to `protocols`; the browser type does not know it
      super(url, { protocols, headers: { Origin: origin } } as never);
    }
  };
}

/** The `url` and WebSocket class for a provider, so its connection carries an `Origin`. Spread it into the provider options. */
export function connectionTo(url: string, origin: string = TEST_ORIGIN) {
  return { url, WebSocketPolyfill: webSocketWithOrigin(origin) };
}
