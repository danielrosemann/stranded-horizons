// Audio adapter: subscribes to sim/UI events, synthesizes every sound
// mathematically (Hollow Wake style) - no audio files. Noise bursts for
// shots/explosions, pitch envelopes for UI/pickups, master compressor so
// stacked sounds do not clip.
export function createAudioAdapter(bus, options = {}) {
  let audioCtx = null;
  let master = null;
  let noiseBuffer = null;
  const muted = options.muted === true;

  function ensureCtx() {
    if (muted) return null;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const comp = audioCtx.createDynamicsCompressor();
        master = audioCtx.createGain();
        master.gain.value = 0.5;
        master.connect(comp);
        comp.connect(audioCtx.destination);
        noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.5, audioCtx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch { return null; }
  }

  function tone(freqFrom, freqTo, duration, type = 'square', volume = 0.12, delay = 0) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, filterFreq, volume = 0.2, type = 'lowpass', delay = 0) {
    const ctx = ensureCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterFreq * 0.25), t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t0); src.stop(t0 + duration + 0.02);
  }

  const sounds = {
    'sfx:shoot': (p) => {
      if (p && p.weapon === 'shotgun') { noise(0.22, 900, 0.34); tone(150, 55, 0.18, 'triangle', 0.22); }
      else { noise(0.07, 3200, 0.16, 'highpass'); tone(720, 180, 0.06, 'square', 0.07); }
    },
    'sfx:enemyShoot': () => { noise(0.06, 1400, 0.07); tone(320, 140, 0.05, 'sawtooth', 0.04); },
    'sfx:reload': () => { noise(0.04, 2000, 0.08, 'bandpass'); tone(300, 200, 0.05, 'square', 0.05, 0.06); },
    'sfx:reloaded': () => { tone(520, 780, 0.07, 'triangle', 0.1); noise(0.03, 2600, 0.06, 'bandpass', 0.05); },
    'sfx:dash': () => noise(0.18, 1800, 0.1, 'bandpass'),
    'sfx:buy': () => { tone(660, 660, 0.06, 'triangle', 0.1); tone(990, 990, 0.09, 'triangle', 0.1, 0.07); },
    'sfx:hit': () => { tone(160, 70, 0.12, 'square', 0.16); noise(0.08, 700, 0.12); },
    'sfx:kill': () => tone(340 + Math.random() * 160, 90, 0.09, 'triangle', 0.1),
    'sfx:explosion': () => { noise(0.55, 500, 0.42); tone(110, 32, 0.5, 'sine', 0.34); },
    'sfx:pickup': () => tone(740, 1180, 0.09, 'sine', 0.12),
    'sfx:waveClear': () => { [523, 659, 784].forEach((f, i) => tone(f, f, 0.14, 'triangle', 0.11, i * 0.09)); },
    'sfx:ui': () => tone(660, 660, 0.04, 'square', 0.05)
  };
  for (const [event, fn] of Object.entries(sounds)) bus.on(event, fn);
  return { tone, noise };
}
