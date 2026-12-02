import { z } from "zod";

/** The setting `LOGIN_PAGE`: `on` (the default) shows the login page first; `off` is the emergency switch. */
const modeSchema = z.enum(["on", "off"]);

export type LoginPageMode = { mode: "on" | "off"; problem: string | null };

/**
 * Reads LOGIN_PAGE. Not set or empty means `on`. A wrong value also means `on` (the safe default for a page that never
 * locks anyone out), and the problem names the variable, never its value.
 */
export function readLoginPageMode(
  source: Record<string, string | undefined>,
): LoginPageMode {
  const raw = source.LOGIN_PAGE?.trim().toLowerCase();
  if (raw === undefined || raw === "") return { mode: "on", problem: null };
  const parsed = modeSchema.safeParse(raw);
  if (parsed.success) return { mode: parsed.data, problem: null };
  return { mode: "on", problem: "LOGIN_PAGE: must be on or off" };
}
