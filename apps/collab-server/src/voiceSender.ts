import type { VoiceRefusalReason, VoiceServerMessage } from "@sceneroom/shared";
import type { Logger } from "./logger";
import type { VoiceConnection } from "./voiceRelayTypes";

/** Sends one message to a connection. A connection that is closing cannot be written to; its close handler cleans up. */
export function sendVoice(
  logger: Logger,
  connection: VoiceConnection,
  message: VoiceServerMessage,
) {
  try {
    connection.send(JSON.stringify(message));
  } catch (error) {
    logger.warn(
      `voice: could not send to a connection (${error instanceof Error ? error.message : "unknown"})`,
    );
  }
}

export function refuseVoice(
  logger: Logger,
  connection: VoiceConnection,
  reason: VoiceRefusalReason,
) {
  sendVoice(logger, connection, { t: "voice/refused", reason });
}
