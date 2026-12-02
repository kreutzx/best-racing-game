// Ember Ridge GP — synthesized sound. One job: engine hum, skid noise,
// countdown beeps and a finish fanfare, all from WebAudio oscillators —
// zero audio files, zero network.
export function createAudio() {
  return {
    ctx: null,
    engineOsc: null,
    engineGain: null,
    skidSrc: null,
    skidGain: null,
    muted: false,
  };
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audio.ctx = new AC();
  // Engine: a sawtooth whose pitch follows speed, through a lowpass.
  audio.engineOsc = audio.ctx.createOscillator();
  audio.engineOsc.type = 'sawtooth';
  audio.engineOsc.frequency.value = 60;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  audio.engineGain = audio.ctx.createGain();
  audio.engineGain.gain.value = 0;
  audio.engineOsc.connect(filter);
  filter.connect(audio.engineGain);
  audio.engineGain.connect(audio.ctx.destination);
  audio.engineOsc.start();
  // Skid: looped noise buffer through a bandpass.
  const len = audio.ctx.sampleRate * 1;
  const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  audio.skidSrc = audio.ctx.createBufferSource();
  audio.skidSrc.buffer = buf;
  audio.skidSrc.loop = true;
  const band = audio.ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1400;
  audio.skidGain = audio.ctx.createGain();
  audio.skidGain.gain.value = 0;
  audio.skidSrc.connect(band);
  band.connect(audio.skidGain);
  audio.skidGain.connect(audio.ctx.destination);
  audio.skidSrc.start();
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

export function setEngineSound(audio, speedRatio, drifting, racing) {
  if (!audio.ctx || audio.muted) {
    if (audio.engineGain) audio.engineGain.gain.value = 0;
    if (audio.skidGain) audio.skidGain.gain.value = 0;
    return;
  }
  const target = racing ? 0.05 + speedRatio * 0.06 : 0;
  audio.engineGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.1);
  audio.engineOsc.frequency.setTargetAtTime(55 + speedRatio * 190, audio.ctx.currentTime, 0.08);
  audio.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, audio.ctx.currentTime, 0.05);
}

export function beep(audio, freq, seconds) {
  if (!audio.ctx || audio.muted) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  osc.type = 'square';
  osc.frequency.value = freq;
  const gain = audio.ctx.createGain();
  gain.gain.setValueAtTime(0.12, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain);
  gain.connect(audio.ctx.destination);
  osc.start(t);
  osc.stop(t + seconds);
}

export function fanfare(audio) {
  if (!audio.ctx || audio.muted) return;
  [523, 659, 784, 1047].forEach((f, i) => {
    setTimeout(() => beep(audio, f, 0.35), i * 140);
  });
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
