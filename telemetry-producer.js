import { createTelemetry } from "./telemetry.js";
// Browser producer: opt-in via window globals, default off. Wave bucket only.
const t = createTelemetry({ app: "stranded-horizons", version: "dev",
  endpoint: globalThis.TELEMETRY_ENDPOINT || "",
  optIn: globalThis.TELEMETRY_OPT_IN === true });
export function waveBucket(wave) { return wave < 5 ? "1-4" : wave < 10 ? "5-9" : wave < 20 ? "10-19" : "20+"; }
export function sessionEnded(wave) {
  try { if (t.event("session_ended", { wave_bucket: waveBucket(wave) })) t.flush().catch(() => {}); } catch {}
}
