import type { Connection } from "@hocuspocus/server";
import type { ConnectionContext } from "./connectionContext";
import type { VoiceConnection } from "./voiceRelay";

/** One adapter per Hocuspocus connection, so the relay's per-connection memory (a WeakMap) finds it again. */
const voiceAdapters = new WeakMap<Connection, VoiceConnection>();

export function toVoiceConnection(connection: Connection): VoiceConnection {
  let adapter = voiceAdapters.get(connection);
  if (!adapter) {
    const context = connection.context as ConnectionContext;
    adapter = {
      context,
      send: (payload) => connection.sendStateless(payload),
      onClose: (callback) => {
        connection.onClose(() => callback());
      },
      close: (code, reason) => connection.webSocket.close(code, reason),
    };
    voiceAdapters.set(connection, adapter);
  }
  return adapter;
}
