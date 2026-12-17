// Efek suara kecil yang dibuat langsung dengan Web Audio (tanpa file audio).
import { getProfile } from './store.ts';

let ctx: AudioContext | null = null;

function audio() {
  if (!getProfile().settings.sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.12) {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  correct(combo = 0) {
    const lift = Math.min(combo, 12) * 18;
    tone(660 + lift, 0, 0.09, 'triangle');
    tone(990 + lift, 0.06, 0.12, 'triangle');
  },
  wrong() {
    tone(180, 0, 0.18, 'square', 0.06);
    tone(140, 0.08, 0.2, 'square', 0.05);
  },
  tick() {
    tone(1200, 0, 0.04, 'square', 0.03);
  },
  tap() {
    tone(520, 0, 0.03, 'triangle', 0.04);
  },
  go() {
    tone(523, 0, 0.1, 'triangle');
    tone(784, 0.1, 0.16, 'triangle');
  },
  count() {
    tone(440, 0, 0.08, 'triangle', 0.08);
  },
  finish() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.2, 'triangle', 0.1));
  },
  lose() {
    [392, 330, 262].forEach((f, i) => tone(f, i * 0.12, 0.22, 'triangle', 0.08));
  },
  switch() {
    tone(880, 0, 0.06, 'square', 0.05);
    tone(880, 0.1, 0.06, 'square', 0.05);
  },
};
