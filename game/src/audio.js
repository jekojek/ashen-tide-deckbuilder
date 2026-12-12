// Tiny WebAudio synth: no audio files, every sound is generated.
let ctx = null, muted = false;
export const setMuted = (m) => { muted = m; };
export const isMuted = () => muted;
function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur = 0.12, type = "sine", gain = 0.12, slide = 0) {
  if (muted) return;
  try {
    const c = ac(), o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + dur);
  } catch { /* audio is decoration */ }
}
function noise(dur = 0.15, gain = 0.1, freq = 1200) {
  if (muted) return;
  try {
    const c = ac(), len = c.sampleRate * dur, buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(c.destination); src.start();
  } catch { /* ignore */ }
}
export const sfx = {
  card: () => noise(0.08, 0.06, 2400),
  hit: () => { noise(0.12, 0.14, 700); tone(140, 0.12, "triangle", 0.14, -70); },
  lightning: () => { noise(0.2, 0.16, 3800); tone(1400, 0.18, "sawtooth", 0.05, -1100); },
  block: () => tone(320, 0.1, "triangle", 0.1, 60),
  hurt: () => tone(200, 0.2, "sawtooth", 0.1, -110),
  bell: () => { tone(392, 0.9, "sine", 0.16); tone(587, 0.7, "sine", 0.07); tone(784, 0.5, "sine", 0.04); },
  coin: () => { tone(1180, 0.07, "square", 0.05); setTimeout(() => tone(1560, 0.1, "square", 0.05), 60); },
  heal: () => { tone(523, 0.15, "sine", 0.09); setTimeout(() => tone(659, 0.2, "sine", 0.09), 110); },
  win: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.35, "triangle", 0.12), i * 140)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, "triangle", 0.12), i * 180)),
  turn: () => tone(660, 0.06, "sine", 0.05),
};
