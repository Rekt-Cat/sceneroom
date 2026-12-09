/**
 * Whether a WebSocket upgrade may go on, judged by the page address the browser put in `Origin`. A browser always sends
 * it and a page cannot change it, so this keeps other websites from opening a connection for the person visiting them.
 * A request without `Origin` (a script, not a browser) is refused too: nothing but the editor needs this connection.
 */
export function originAllowed(
  origin: string | undefined,
  allowedOrigins: readonly string[],
): boolean {
  return origin !== undefined && allowedOrigins.includes(origin);
}

/** An address from the outside made safe for a log line: JSON-quoted (no line breaks) and cut short. */
export function printableOrigin(origin: string | undefined): string {
  if (origin === undefined) return "none";
  return JSON.stringify(origin.slice(0, 100));
}
