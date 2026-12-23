/* Neon Dodge - WebAudio synth. All sound is generated in code: no audio files needed. */
(function () {
  'use strict';

  var AC = window.AudioContext || window.webkitAudioContext;
  function clampVol(v) { v = Number(v); return isFinite(v) ? Math.max(0, Math.min(100, v)) : 100; }

  var A = {
    ctx: null,
    master: null,
    sfxBus: null,
    musicBus: null,
    muted: false,
    ready: false,
    musicOn: false,
    vol: { master: 80, music: 70, sfx: 85 },
    nextNote: 0,
    step: 0,
    STEP: 60 / 112 / 2, // eighth notes at 112 BPM
    LEAD: [69, 0, 76, 72, 74, 0, 79, 76, 69, 0, 76, 72, 81, 79, 76, 0],
    BASS: [45, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 43, 0, 0, 0]
  };

  function hz(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
  function masterLevel() { return A.muted ? 0 : (A.vol.master / 100) * 0.9; }
  function sfxLevel() { return (A.vol.sfx / 100) * 0.6; }
  function musicLevel() { return (A.vol.music / 100) * 0.5; }

  A.applyGains = function (instant) {
    if (!A.ready || !A.ctx) return;
    var t = A.ctx.currentTime;
    function set(node, v) {
      if (!node) return;
      if (instant) { node.gain.cancelScheduledValues(t); node.gain.setValueAtTime(v, t); }
      else { node.gain.setTargetAtTime(v, t, 0.025); }
    }
    set(A.master, masterLevel());
    set(A.sfxBus, sfxLevel());
    set(A.musicBus, musicLevel());
  };

  A.init = function () {
    if (A.ctx || !AC) return;
    try {
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = masterLevel();
      A.master.connect(A.ctx.destination);
      A.sfxBus = A.ctx.createGain();
      A.sfxBus.gain.value = sfxLevel();
      A.sfxBus.connect(A.master);
      A.musicBus = A.ctx.createGain();
      A.musicBus.gain.value = musicLevel();
      A.musicBus.connect(A.master);
      A.ready = true;
    } catch (e) { A.ready = false; }
  };

  A.unlock = function () {
    A.init();
    if (A.ctx && A.ctx.state === 'suspended') {
      try { A.ctx.resume(); } catch (e) {}
    }
  };

  A.setVolumes = function (master, music, sfx) {
    if (master !== undefined) A.vol.master = clampVol(master);
    if (music !== undefined) A.vol.music = clampVol(music);
    if (sfx !== undefined) A.vol.sfx = clampVol(sfx);
    A.applyGains(false);
  };

  A.setMuted = function (m) {
    A.muted = !!m;
    A.applyGains(false);
  };

  A.toggleMute = function () { A.setMuted(!A.muted); return A.muted; };

  function audible(bus) {
    if (!A.ready || !A.ctx || A.muted || A.vol.master <= 0) return false;
    if (bus === A.musicBus) return A.vol.music > 0;
    return A.vol.sfx > 0;
  }

  /* One shaped oscillator note. */
  A.tone = function (f0, dur, type, vol, f1, delay, bus) {
    if (!audible(bus)) return;
    var t = A.ctx.currentTime + (delay || 0);
    var o = A.ctx.createOscillator();
    var g = A.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1) { o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || A.sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
  };

  /* Filtered noise burst for impacts and whooshes. */
  A.noise = function (dur, vol, f0, f1, delay) {
    if (!audible(A.sfxBus)) return;
    var t = A.ctx.currentTime + (delay || 0);
    var len = Math.floor(A.ctx.sampleRate * dur);
    var buf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) { d[i] = Math.random() * 2 - 1; }
    var src = A.ctx.createBufferSource();
    src.buffer = buf;
    var f = A.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, f1 || f0), t + dur);
    var g = A.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(A.sfxBus);
    src.start(t); src.stop(t + dur + 0.02);
  };

  /* ---------- sound effects ---------- */
  A.ui = function () { A.tone(660, 0.07, 'triangle', 0.12, 880); };
  A.deny = function () {
    A.tone(220, 0.1, 'square', 0.07, 150);
    A.tone(160, 0.14, 'square', 0.06, 110, 0.09);
  };
  A.buy = function () {
    A.tone(660, 0.09, 'triangle', 0.14, 880);
    A.tone(990, 0.14, 'triangle', 0.12, 1320, 0.07);
  };
  A.start = function () {
    A.tone(523, 0.1, 'triangle', 0.16, 660);
    A.tone(784, 0.16, 'triangle', 0.16, 988, 0.09);
  };
  A.pickup = function (combo) {
    var base = 880 + Math.min(combo || 0, 6) * 60;
    A.tone(base, 0.09, 'triangle', 0.16, base * 1.5);
    A.tone(base * 1.5, 0.12, 'sine', 0.1, base * 2, 0.05);
  };
  A.shield = function () {
    A.tone(392, 0.35, 'sine', 0.16, 784);
    A.tone(587, 0.3, 'triangle', 0.1, 1175, 0.08);
    A.tone(1175, 0.25, 'sine', 0.08, 1568, 0.16);
  };
  A.shieldBreak = function () {
    A.tone(700, 0.3, 'sawtooth', 0.12, 180);
    A.noise(0.25, 0.22, 3200, 400);
  };
  A.crash = function () {
    A.tone(180, 0.5, 'sawtooth', 0.22, 40);
    A.tone(90, 0.6, 'square', 0.16, 30, 0.02);
    A.noise(0.65, 0.5, 2400, 90);
    A.noise(0.25, 0.3, 800, 120, 0.08);
  };
  A.overdrive = function () {
    [57, 64, 69, 76, 81].forEach(function (n, i) { A.tone(hz(n), 0.26, 'sawtooth', 0.055, 0, i * 0.07); });
    A.noise(0.55, 0.14, 700, 4200);
    A.tone(hz(45), 0.5, 'triangle', 0.12, 0, 0.1);
  };
  A.newBest = function () {
    [69, 73, 76, 81].forEach(function (n, i) { A.tone(hz(n), 0.22, 'triangle', 0.15, 0, i * 0.1); });
  };
  A.shoot = function (style) {
    if (style === 'rail') {
      A.tone(1100, 0.14, 'sawtooth', 0.07, 240);
      A.noise(0.09, 0.08, 3200, 700);
    } else if (style === 'nova') {
      A.tone(560, 0.13, 'triangle', 0.06, 1080);
      A.tone(840, 0.1, 'sine', 0.05, 1300, 0.02);
    } else if (style === 'spread') {
      A.tone(720, 0.07, 'square', 0.045, 500);
      A.tone(900, 0.06, 'triangle', 0.04, 620, 0.02);
    } else if (style === 'twin') {
      A.tone(1040, 0.055, 'triangle', 0.055, 700);
      A.tone(880, 0.055, 'triangle', 0.045, 600, 0.015);
    } else {
      A.tone(980, 0.06, 'triangle', 0.065, 620);
    }
  };
  A.rockHit = function () {
    A.noise(0.07, 0.13, 1900, 500);
    A.tone(250, 0.06, 'square', 0.045, 130);
  };
  A.rockBreak = function () {
    A.noise(0.24, 0.24, 1500, 180);
    A.tone(190, 0.22, 'sawtooth', 0.1, 60);
    A.tone(520, 0.12, 'triangle', 0.06, 260, 0.02);
  };
  A.weapon = function () {
    [76, 83, 88].forEach(function (n, i) { A.tone(hz(n), 0.16, 'square', 0.06, 0, i * 0.06); });
    A.tone(hz(95), 0.22, 'triangle', 0.11, 0, 0.1);
  };
  A.upgrade = function () {
    [72, 76, 79, 84].forEach(function (n, i) { A.tone(hz(n), 0.18, 'triangle', 0.13, 0, i * 0.07); });
  };

  /* ---------- music ---------- */
  A.startMusic = function () {
    if (!A.ready) return;
    A.musicOn = true;
    A.step = 0;
    A.nextNote = A.ctx.currentTime + 0.08;
  };
  A.stopMusic = function () { A.musicOn = false; };

  A.tick = function () {
    if (!audible(A.musicBus) || !A.musicOn || A.ctx.state !== 'running') return;
    var now = A.ctx.currentTime;
    if (A.nextNote < now - 0.5) { A.nextNote = now + 0.05; }
    var guard = 0;
    while (A.nextNote < now + 0.22 && guard++ < 12) {
      var s = A.step % A.LEAD.length;
      var lead = A.LEAD[s];
      var bass = A.BASS[s];
      if (lead) {
        A.tone(hz(lead), 0.23, 'triangle', 0.055, 0, A.nextNote - now, A.musicBus);
        A.tone(hz(lead + 12), 0.16, 'sine', 0.02, 0, A.nextNote - now, A.musicBus);
      }
      if (bass) {
        A.tone(hz(bass), 0.42, 'sine', 0.15, 0, A.nextNote - now, A.musicBus);
      }
      A.step++;
      A.nextNote += A.STEP;
    }
  };

  window.NeonAudio = A;
})();
