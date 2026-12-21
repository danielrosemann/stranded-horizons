import { createTelemetry } from "./telemetry.js";
const t = createTelemetry({app:"stranded-horizons",version:"dev",endpoint:globalThis.TELEMETRY_ENDPOINT||"",optIn:globalThis.TELEMETRY_OPT_IN===true});
export function sessionEnded(waveBucket,difficulty){try{if(t.event("session_ended",{wave_bucket:waveBucket,difficulty}))t.flush().catch(()=>{});}catch{}}
