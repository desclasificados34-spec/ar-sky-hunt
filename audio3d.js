(() => {
  'use strict';

  let ctx = null, masterGain = null, sfxGain = null;
  let masterVol = 0.9, sfxVol = 0.9, muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      masterGain = ctx.createGain();
      sfxGain = ctx.createGain();
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      applyVolumes();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  function applyVolumes() {
    if (!masterGain || !sfxGain) return;
    masterGain.gain.value = muted ? 0 : masterVol;
    sfxGain.gain.value = sfxVol;
  }

  function setVolumes(m, s, isMuted) {
    masterVol = Math.max(0, Math.min(1, Number(m)));
    sfxVol = Math.max(0, Math.min(1, Number(s)));
    if (typeof isMuted === 'boolean') muted = isMuted;
    applyVolumes();
  }

  function suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }

  function connectSpatial(node, panVal, distMeters) {
    const pan = Math.max(-1, Math.min(1, Number(panVal) || 0));
    const dist = Number(distMeters) > 0 ? Number(distMeters) : 6;
    const distAtten = Math.max(0.28, Math.min(1.0, 7.5 / Math.max(5.0, dist)));

    const attenGain = ctx.createGain();
    attenGain.gain.value = distAtten;
    node.connect(attenGain);

    if (typeof ctx.createStereoPanner === 'function' && Math.abs(pan) > 0.02) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      attenGain.connect(panner);
      panner.connect(sfxGain);
    } else {
      attenGain.connect(sfxGain);
    }
  }

  function play(type, panVal, distMeters) {
    if (!ensure() || muted || masterVol <= 0.01 || sfxVol <= 0.01) return;
    const now = ctx.currentTime;
    const jit = 0.95 + Math.random() * 0.1;

    if (type === 'SHOT' || type === 'LASER') {
      if (type === 'LASER') {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(1180 * jit, now); o.frequency.exponentialRampToValueAtTime(160, now + 0.16);
        g.gain.setValueAtTime(0.42, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        o.connect(g); connectSpatial(g, 0, 5); o.start(now); o.stop(now + 0.18); return;
      }
      const len = Math.floor(ctx.sampleRate * 0.18);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.24));
      const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = jit;
      const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 1850 * jit;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.78, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      src.connect(flt); flt.connect(g); connectSpatial(g, 0, 5); src.start(now);

      const o = ctx.createOscillator(), og = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(140 * jit, now); o.frequency.exponentialRampToValueAtTime(34, now + 0.13);
      og.gain.setValueAtTime(0.62, now); og.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      o.connect(og); connectSpatial(og, 0, 5); o.start(now); o.stop(now + 0.15);
    } else if (type === 'EMPTY') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(860 * jit, now);
      g.gain.setValueAtTime(0.18, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      o.connect(g); connectSpatial(g, 0, 5); o.start(now); o.stop(now + 0.045);
    } else if (type === 'RELOAD') {
      [0, 0.15].forEach((off, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime((i === 0 ? 310 : 520) * jit, now + off);
        g.gain.setValueAtTime(0.24, now + off); g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.08);
        o.connect(g); connectSpatial(g, 0, 5); o.start(now + off); o.stop(now + off + 0.09);
      });
    } else if (type === 'QUACK') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(540 * jit, now); o.frequency.exponentialRampToValueAtTime(340 * jit, now + 0.12);
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      o.connect(g); connectSpatial(g, panVal, distMeters); o.start(now); o.stop(now + 0.14);
    } else if (type === 'FLAP') {
      const len = Math.floor(ctx.sampleRate * 0.07);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const flt = ctx.createBiquadFilter(); flt.type = 'bandpass'; flt.frequency.value = 380 * jit;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.18, now);
      src.connect(flt); flt.connect(g); connectSpatial(g, panVal, distMeters); src.start(now);
    } else if (type === 'HIT') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(1750 * jit, now); o.frequency.exponentialRampToValueAtTime(2420, now + 0.06);
      g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      o.connect(g); connectSpatial(g, panVal, 6); o.start(now); o.stop(now + 0.08);
    } else if (type === 'SLOWMO') {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(520, now); o.frequency.exponentialRampToValueAtTime(110, now + 0.35);
      g.gain.setValueAtTime(0.34, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      o.connect(g); connectSpatial(g, 0, 5); o.start(now); o.stop(now + 0.38);
    } else if (type === 'CLAY_SHATTER') {
      const len = Math.floor(ctx.sampleRate * 0.14);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
      const src = ctx.createBufferSource(); src.buffer = buf;
      const flt = ctx.createBiquadFilter(); flt.type = 'highpass'; flt.frequency.value = 1800;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.44, now); g.gain.exponentialRampToValueAtTime(0.01, now + 0.14);
      src.connect(flt); flt.connect(g); connectSpatial(g, panVal, distMeters); src.start(now);
    } else if (type === 'WIN' || type === 'MISSION') {
      [523, 659, 784, 1046].forEach((freq, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(freq, now + i * 0.075);
        g.gain.setValueAtTime(0.16, now + i * 0.075); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.09);
        o.connect(g); connectSpatial(g, 0, 5); o.start(now + i * 0.075); o.stop(now + i * 0.075 + 0.1);
      });
    } else if (type === 'LAUGH') {
      [0, 0.12, 0.24, 0.36].forEach((off, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.setValueAtTime(i % 2 === 0 ? 440 : 330, now + off);
        g.gain.setValueAtTime(0.22, now + off); g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.09);
        o.connect(g); connectSpatial(g, 0, 5); o.start(now + off); o.stop(now + off + 0.1);
      });
    }
  }

  window.SkyHuntAudio = { ensure, setVolumes, suspend, play };
})();
