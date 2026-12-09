/* Sound packs. A pack maps event names to sounds. The 'synth' pack makes every
   sound in code (no files). A later pack can map the same names to audio files
   with { url: 'sounds/pop.mp3' } and nothing else in the game changes. */
(function () {
  SDT.define('soundPack', 'synth', {
    name: 'Toy synth',
    sounds: {
      click:   { wave: 'triangle', notes: [520], dur: 0.05, vol: 0.12 },
      pop:     { wave: 'sine', notes: [660, 990], dur: 0.07, vol: 0.18 },
      whoosh:  { noise: true, dur: 0.22, from: 400, to: 2400, vol: 0.12 },
      crumple: { noise: true, dur: 0.16, from: 2000, to: 300, vol: 0.14 },
      coin:    { wave: 'square', notes: [988, 1319], dur: 0.06, vol: 0.08 },
      error:   { wave: 'sawtooth', notes: [220, 180], dur: 0.12, vol: 0.08 },
      alarm:   { wave: 'square', notes: [880, 660, 880, 660], dur: 0.12, vol: 0.07 },
      handled: { wave: 'triangle', notes: [523, 659, 784, 1047], dur: 0.09, vol: 0.16 },
      cheer:   { wave: 'triangle', notes: [523, 659, 784, 659, 784, 1047], dur: 0.1, vol: 0.16 },
      hop:     { wave: 'sine', notes: [400, 700], dur: 0.06, vol: 0.1 }
    }
  });

  SDT.define('soundPack', 'soft', {
    name: 'Soft chimes',
    sounds: {
      click:   { wave: 'sine', notes: [700], dur: 0.04, vol: 0.08 },
      pop:     { wave: 'sine', notes: [880, 1175], dur: 0.08, vol: 0.12 },
      whoosh:  { noise: true, dur: 0.25, from: 600, to: 1800, vol: 0.06 },
      crumple: { noise: true, dur: 0.14, from: 1400, to: 400, vol: 0.07 },
      coin:    { wave: 'sine', notes: [1319, 1760], dur: 0.07, vol: 0.08 },
      error:   { wave: 'sine', notes: [330, 262], dur: 0.14, vol: 0.1 },
      alarm:   { wave: 'triangle', notes: [784, 587, 784, 587], dur: 0.13, vol: 0.08 },
      handled: { wave: 'sine', notes: [659, 784, 988, 1319], dur: 0.1, vol: 0.12 },
      cheer:   { wave: 'sine', notes: [659, 784, 988, 784, 988, 1319], dur: 0.11, vol: 0.12 },
      hop:     { wave: 'sine', notes: [520, 780], dur: 0.06, vol: 0.06 }
    }
  });

  let ctx = null;
  function audio() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    return ctx;
  }
  const vol = () => Math.max(0.0001, SDT.config.volume == null ? 1 : SDT.config.volume);
  function tone(ac, s) {
    let t = ac.currentTime;
    s.notes.forEach(f => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = s.wave; o.frequency.value = f;
      g.gain.setValueAtTime(s.vol * vol(), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + s.dur);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + s.dur + 0.02);
      t += s.dur * 0.9;
    });
  }
  function noise(ac, s) {
    const len = Math.floor(ac.sampleRate * s.dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    const f = ac.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(s.from, ac.currentTime);
    f.frequency.exponentialRampToValueAtTime(s.to, ac.currentTime + s.dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(s.vol * vol(), ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + s.dur);
    src.connect(f).connect(g).connect(ac.destination);
    src.start();
  }
  const fileCache = {};
  SDT.sound = {
    ctx: () => audio(),
    play(name) {
      if (SDT.config.muted) return;
      const pack = SDT.get('soundPack', SDT.config.soundPack) || SDT.get('soundPack', 'synth');
      const s = pack.sounds[name];
      if (!s) return;
      try {
        if (s.url) {
          const a = fileCache[s.url] || (fileCache[s.url] = new Audio(s.url));
          a.volume = Math.min(1, vol()); a.currentTime = 0; a.play().catch(() => {});
          return;
        }
        const ac = audio(); if (!ac) return;
        if (ac.state === 'suspended') ac.resume();
        if (s.noise) noise(ac, s); else tone(ac, s);
      } catch (e) { /* sound is optional */ }
    }
  };
})();
