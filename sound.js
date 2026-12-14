(() => {
  'use strict';
  // The five voicings share common tones so a scene change can ring out naturally.
  const chords = [
    [38, 45, 52, 57, 66], [35, 42, 50, 57, 64], [43, 50, 57, 59, 66],
    [38, 45, 54, 59, 64], [40, 47, 50, 57, 66]
  ];
  const scale = [57, 59, 62, 64, 66, 69, 71, 74, 76];
  const melody = [2, 4, 6, 5, 1, 3, 2, 0, 4, 5, 7, 6, 3, 1, 4, 2];
  const hz = key => 440 * 2 ** ((key - 69) / 12);
  const clamp = n => Math.max(0, Math.min(1, Number(n) || 0));
  let ctx, bus, master, bank, beat, sleep, revision = 0;
  let enabled = false, awake = false, scene = 0, speed = 1, step = 0;
  let lastTouch = -1, lastKey, lastPhrase = -1;

  function pan(position, dest) {
    if (!ctx.createStereoPanner) return dest;
    const p = ctx.createStereoPanner();
    p.pan.value = position;
    p.connect(dest);
    return p;
  }

  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) throw new Error('浏览器不支持 Web Audio');
    ctx = new Audio();
    lastTouch = lastPhrase = -1;
    bus = ctx.createGain();
    master = ctx.createGain();
    master.gain.value = 0;
    bus.connect(master).connect(ctx.destination);
    // Two staggered, damped reflections leave space between the notes.
    for (const side of [-1, 1]) {
      const delay = ctx.createDelay(), damp = ctx.createBiquadFilter();
      const feedback = ctx.createGain(), wet = ctx.createGain();
      delay.delayTime.value = 0.465 + side * 0.092;
      damp.frequency.value = 1250;
      damp.Q.value = -3;
      feedback.gain.value = 0.43;
      wet.gain.value = 0.16;
      bus.connect(delay).connect(damp).connect(feedback).connect(delay);
      damp.connect(wet).connect(pan(side * 0.76, master));
    }
    // A fixed oscillator bank bounds the cost of rapidly scrubbing through scenes.
    const warm = ctx.createPeriodicWave(new Float32Array(4), new Float32Array([0, 1, 0.18, 0.065]));
    bank = new Map();
    for (const key of new Set(chords.flat())) {
      const gains = [];
      for (const side of [-1, 1]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.setPeriodicWave(warm);
        o.frequency.value = hz(key) + side * (0.035 + key % 7 * 0.011);
        g.gain.value = 0;
        o.connect(g).connect(pan(side * (key < 45 ? 0.16 : 0.52), bus));
        o.start();
        gains.push(g.gain);
      }
      bank.set(key, gains);
    }
  }

  function tune() {
    for (const [key, gains] of bank) {
      const target = [0.035, 0.029, 0.022, 0.017, 0.011][chords[scene].indexOf(key)] || 0;
      for (const g of gains) g.setTargetAtTime(target, ctx.currentTime, 0.72);
    }
  }

  function bell(key, level, position, attack, decay) {
    const now = ctx.currentTime, out = pan(position, bus);
    for (const partial of [1, 2.002]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz(key) * partial;
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(level * (partial === 1 ? 1 : 0.12), now + attack);
      g.gain.setTargetAtTime(0, now + attack, decay / partial);
      o.connect(g).connect(out);
      o.start(now);
      o.stop(now + attack + 8 * decay / partial);
    }
  }

  function phrase() {
    if (!awake) return;
    const wait = 0.85 - (ctx.currentTime - lastPhrase);
    if (wait > 0) {
      beat = setTimeout(phrase, Math.max(40, wait * 1000));
      return;
    }
    lastPhrase = ctx.currentTime;
    const i = step++ % melody.length;
    bell(scale[melody[(i + scene * 3) % melody.length]], 0.031, 0.47 * Math.sin(i * 2.2), 0.19, 1.04);
    beat = setTimeout(phrase, [2350, 1350, 2700, 3900][i % 4] / Math.sqrt(speed));
  }

  async function sync() {
    const id = ++revision;
    awake = false;
    clearTimeout(beat);
    clearTimeout(sleep);
    if (!ctx || ctx.state === 'closed') return;
    if (!enabled || document.hidden) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.024);
      sleep = setTimeout(() => {
        if (id === revision) ctx.suspend().catch(() => {});
      }, 240);
      return;
    }
    try {
      await ctx.resume();
      if (id !== revision) return;
      if (ctx.state !== 'running') throw new Error('音频未能启动');
      awake = true;
      tune();
      master.gain.setTargetAtTime(0.79, ctx.currentTime, 0.32);
      phrase();
    } catch (error) {
      if (id !== revision) return;
      enabled = awake = false;
      throw error;
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (enabled) sync().catch(() => {});
  });
  window.FormaAudio = {
    async enable() {
      if (awake && ctx.state === 'running') return;
      if (!ctx || ctx.state === 'closed') init();
      enabled = true;
      await sync();
    },
    disable() { enabled = false; sync(); },
    scene(i) {
      if (!Number.isInteger(i) || !chords[i] || scene === i) return;
      scene = i;
      step = 0;
      if (awake) tune();
    },
    speed(value) { speed = Math.min(2, Math.max(0.25, Number(value) || 1)); },
    touch(x, y) {
      if (!awake || document.hidden || ctx.state !== 'running') return;
      const key = scale[Math.round(clamp(x) * (scale.length - 1))];
      if (ctx.currentTime - lastTouch < (lastKey === key ? 0.78 : 0.175)) return;
      lastTouch = ctx.currentTime;
      lastKey = key;
      bell(key, 0.048 - clamp(y) * 0.015, clamp(x) * 1.3 - 0.65, 0.045, 0.48 + clamp(y) * 0.32);
    }
  };
})();
