/* Neon Dodge - endless arcade dodger. Vanilla JS + Canvas, zero dependencies. */
(function () {
  'use strict';

  // ---------- tiny helpers ----------
  function $(id) { return document.getElementById(id); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var TAU = Math.PI * 2;

  var DATA = window.NeonData;
  var A = window.NeonAudio;
  var COL = { cyan: '#35e6ff', pink: '#ff3d86', gold: '#ffd34d', green: '#55ffa9', violet: '#9d6bff', white: '#ffffff' };

  // ---------- DOM ----------
  var canvas = $('game');
  var ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
  var elScore = $('score'), elBestHud = $('bestHud'), elBestMenu = $('bestMenu');
  var elBestOver = $('bestOver'), elFinal = $('finalScore'), elNewBest = $('newBest');
  var elFinalTime = $('finalTime'), elBestTimeMenu = $('bestTimeMenu'), elBestTimeOver = $('bestTimeOver');
  var elBanner = $('banner'), elBannerTitle = $('bannerTitle'), elBannerSub = $('bannerSub'), elHudTime = $('hudTime');
  var elEarned = $('earnedCredits'), elCreditsOver = $('creditsOver'), elCreditsMenu = $('creditsMenu');
  var elTitleMenu = $('titleMenu');
  var elHudFps = $('hudFps'), elHudCoins = $('hudCoins'), elHudCredits = $('hudCredits'), elHudCoinsChip = $('hudCoinsChip');
  var elHudWeapon = $('hudWeapon'), elHudWeaponChip = $('hudWeaponChip');
  var bgCanvas = document.createElement('canvas');
  var canvasRect = { left: 0, top: 0 };

  // ---------- global state ----------
  var W = 0, H = 0, DPR = 1, SC = 1;
  var state = 'menu';                 // menu | playing | paused | over
  var uiScreen = 'menu';              // menu | store | settings | pause | over | null
  var clock = 0;                      // visual animation clock (stops while paused)
  var time = 0;                       // seconds survived this run
  var scoreFloat = 0, score = 0, shownScore = -1;
  var best = DATA.profile.best, bestTime = DATA.profile.bestTime;
  var finalScore = 0, newBestFlag = false, overAt = 0, overShown = false, lastEarned = 0;
  var runCores = 0, runKills = 0, runAwarded = false;

  // per-run modifiers (recomputed in resetRun from upgrades + armed boosts)
  var activeBoosts = {};
  var runUpgrades = {}, revivesUsed = 0, slowLeft = 0, runWeapon = 'pulse', weaponLeft = 0;
  var overdrive = false, overdriveAt = 60, bannerTimer = 0;
  var fireTimer = 0, hudFpsText = '', hudWeaponText = '', hudTimeText = '';
  var fpsAccum = 0, fpsFrames = 0, lastFps = 0, hudCoinsShown = -1, hudCreditsShown = -1;
  var nextUid = 1;
  var revivesLeft = 0, shieldCap = 1;
  var scoreMult = 1, creditMult = 1, coreCredit = 3;
  var comboWin = 2.4, comboCap = 6, comboStep = 5;
  var gemChance = 0, boostGem = false;
  var bgArenaId = '';

  var obstacles = [], coins = [], shieldItems = [], particles = [], floaters = [], stars = [];
  var bullets = [], upgradeItems = [], weaponItems = [];
  var player = { x: 0, y: 0, r: 18, targetX: 0, targetY: 0, vx: 0, invuln: 0, shield: 0, alive: true };
  var spawnObstacle = 0, spawnCoin = 0, spawnShield = 0, spawnUpgrade = 0, spawnWeapon = 0, trailAcc = 0;
  var combo = 0, comboTimer = 0;
  var shake = 0, flash = 0;
  var keys = { left: false, right: false, up: false, down: false };
  var playerTop = 46; // topmost y the ship can reach (keeps clear of the HUD chips)
  var pointerId = null;
  var lastT = 0;

  // ---------- quality / adaptive performance ----------
  var perfStep = 0;                    // Auto mode: 0 = full, 3 = lightest
  var Q = { cap: 2, dpr: 1, particles: 1, trail: 0.02, stars: 1 };
  var perfAccum = 0, perfFrames = 0;

  function computeQuality() {
    var mode = DATA.settings.quality;
    if (mode === 'low') {
      Q.cap = 1.25; Q.particles = 0.45; Q.trail = 0.036; Q.stars = 0.6;
    } else if (mode === 'high') {
      Q.cap = 3; Q.particles = 1; Q.trail = 0.02; Q.stars = 1;
    } else {
      var step = clamp(perfStep, 0, 3);
      Q.cap = [2, 1.75, 1.5, 1.25][step];
      Q.particles = [1, 0.85, 0.65, 0.45][step];
      Q.trail = [0.02, 0.024, 0.03, 0.036][step];
      Q.stars = [1, 1, 0.8, 0.6][step];
    }
    Q.dpr = Math.min(window.devicePixelRatio || 1, Q.cap);
  }

  function monitorPerf(rawDt) {
    if (DATA.settings.quality !== 'auto' || state !== 'playing') { perfAccum = 0; perfFrames = 0; return; }
    if (rawDt > 0.2) return; // ignore tab-switch spikes
    perfAccum += rawDt;
    perfFrames++;
    if (perfAccum >= 1.8) {
      var avg = perfAccum / perfFrames;
      perfAccum = 0; perfFrames = 0;
      if (avg > 0.0235 && perfStep < 3) {
        perfStep++;
        var oldDpr = DPR;
        computeQuality();
        if (Math.abs(Q.dpr - oldDpr) > 0.01) resize();
      }
    }
  }

  // ---------- sizing & background ----------
  function resize() {
    computeQuality();
    var rect = canvas.getBoundingClientRect();
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    canvasRect.left = rect.left;
    canvasRect.top = rect.top;
    DPR = Q.dpr;
    SC = clamp(W / 400, 0.75, 1.5);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    player.r = clamp(W * 0.052, 14, 24);
    playerTop = Math.max(player.r + 10, H * 0.055);
    player.y = H * 0.8;
    player.targetY = player.y;
    player.targetX = clamp(player.targetX || W / 2, player.r + 8, W - player.r - 8);
    if (state === 'menu') { player.x = W / 2; player.targetX = W / 2; }
    clearSprites();
    if (!stars.length) initStars(); else retuneStars();
    buildBackground();
  }

  function buildBackground() {
    var arena = DATA.currentArena();
    bgArenaId = arena.id;
    STAR_COLORS = arena.stars;
    bgCanvas.width = Math.max(1, Math.round(W * DPR));
    bgCanvas.height = Math.max(1, Math.round(H * DPR));
    var b = bgCanvas.getContext('2d');
    b.setTransform(DPR, 0, 0, DPR, 0, 0);
    var g = b.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, arena.bg[0]);
    g.addColorStop(0.45, arena.bg[1]);
    g.addColorStop(1, arena.bg[2]);
    b.fillStyle = g;
    b.fillRect(0, 0, W, H);

    function blob(x, y, r, color, alpha) {
      var rg = b.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      b.globalAlpha = alpha;
      b.fillStyle = rg;
      b.beginPath();
      b.arc(x, y, r, 0, TAU);
      b.fill();
      b.globalAlpha = 1;
    }
    blob(W * 0.12, H * 0.1, W * 0.95, arena.blobs[0][0], arena.blobs[0][1]);
    blob(W * 0.95, H * 0.5, W * 0.85, arena.blobs[1][0], arena.blobs[1][1]);
    blob(W * 0.4, H * 1.02, W * 1.0, arena.blobs[2][0], arena.blobs[2][1]);

    // faint grid
    b.strokeStyle = arena.grid;
    b.lineWidth = 1;
    var i;
    for (i = 0; i <= 8; i++) {
      var gx = (W / 8) * i + 0.5;
      b.beginPath(); b.moveTo(gx, 0); b.lineTo(gx, H); b.stroke();
    }
    for (i = 0; i <= 14; i++) {
      var gy = (H / 14) * i + 0.5;
      b.beginPath(); b.moveTo(0, gy); b.lineTo(W, gy); b.stroke();
    }

    // vignette
    var vg = b.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.25, W / 2, H * 0.55, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,' + arena.vignette + ')');
    b.fillStyle = vg;
    b.fillRect(0, 0, W, H);
  }

  var STAR_COLORS = ['#e6f2ff', '#9be8ff', '#ffc7e0'];
  function initStars() {
    stars = [];
    var count = Math.round(clamp((W * H) / 5200, 45, 150) * Q.stars);
    for (var i = 0; i < count; i++) stars.push(makeStar(true));
  }

  function retuneStars() {
    var count = Math.round(clamp((W * H) / 5200, 45, 150) * Q.stars);
    while (stars.length > count) stars.pop();
    while (stars.length < count) stars.push(makeStar(true));
    for (var i = 0; i < stars.length; i++) {
      stars[i].x = rand(0, W);
      stars[i].y = rand(0, H);
    }
  }

  function makeStar(anywhere) {
    var z = rand(0.15, 1);
    var ci = Math.floor(rand(0, 2.999));
    return { x: rand(0, W), y: anywhere ? rand(0, H) : -4, z: z, r: 0.5 + z * 1.4, c: ci };
  }

  function scrollStars(dt, speed) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.y += speed * (0.25 + s.z * 1.15) * dt;
      if (s.y > H + 6) {
        s.y = -6;
        s.x = rand(0, W);
      }
    }
  }

  // ---------- sprite cache (pre-rendered glows replace expensive per-frame blurs) ----------
  var sprites = {};
  var obstaclePool = null;

  function clearSprites() {
    sprites = {};
    obstaclePool = null;
  }

  function mkCanvas(cssW, cssH, ratio) {
    var k = ratio || DPR;
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(cssW * k));
    cv.height = Math.max(1, Math.ceil(cssH * k));
    var c = cv.getContext('2d');
    c.setTransform(k, 0, 0, k, 0, 0);
    return { canvas: cv, c: c, w: cssW, h: cssH };
  }

  function hexRgba(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  function glowSprite(color) {
    var key = 'glow:' + color;
    if (sprites[key]) return sprites[key];
    var sp = mkCanvas(48, 48, 1);
    var c = sp.c;
    var g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.22, color);
    g.addColorStop(0.58, hexRgba(color, 0.42));
    g.addColorStop(1, hexRgba(color, 0));
    c.fillStyle = g;
    c.fillRect(0, 0, 48, 48);
    return (sprites[key] = sp.canvas);
  }

  function coinSprite(r) {
    var key = 'coin:' + Math.round(r * DPR);
    if (sprites[key]) return sprites[key];
    var half = r * 2.05, size = half * 2;
    var sp = mkCanvas(size, size);
    var c = sp.c;
    c.translate(half, half);
    var halo = c.createRadialGradient(0, 0, r * 0.8, 0, 0, half);
    halo.addColorStop(0, 'rgba(255,211,77,0.5)');
    halo.addColorStop(1, 'rgba(255,211,77,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(0, 0, half, 0, TAU); c.fill();
    var g = c.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#fffbe0');
    g.addColorStop(0.45, COL.gold);
    g.addColorStop(1, '#ff9a1f');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,250,220,0.95)';
    c.lineWidth = Math.max(1.4, r * 0.13);
    c.stroke();
    c.save();
    c.rotate(Math.PI / 4);
    var d = r * 0.3;
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillRect(-d, -d, d * 2, d * 2);
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,0.4)';
    c.lineWidth = Math.max(1, r * 0.09);
    c.beginPath(); c.arc(0, 0, r * 0.62, 0, TAU); c.stroke();
    return (sprites[key] = { canvas: sp.canvas, half: half });
  }

  // Shot-style pods (collected like coins) - colour + glyph per style, cached.
  var WEAPON_COLORS = { pulse: COL.cyan, spread: COL.gold, twin: COL.pink, rail: '#eaf6ff', nova: COL.violet };

  function weaponPodSprite(style, r) {
    var key = 'wpod:' + style + ':' + Math.round(r * DPR);
    if (sprites[key]) return sprites[key];
    var col = WEAPON_COLORS[style] || COL.cyan;
    var half = r * 2.15, size = half * 2;
    var sp = mkCanvas(size, size);
    var c = sp.c;
    c.translate(half, half);
    var halo = c.createRadialGradient(0, 0, r * 0.7, 0, 0, half);
    halo.addColorStop(0, hexRgba(col, 0.55));
    halo.addColorStop(0.6, hexRgba(col, 0.16));
    halo.addColorStop(1, hexRgba(col, 0));
    c.fillStyle = halo;
    c.beginPath(); c.arc(0, 0, half, 0, TAU); c.fill();
    var g = c.createRadialGradient(-r * 0.32, -r * 0.38, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, col);
    g.addColorStop(1, '#140a2a');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.92)';
    c.lineWidth = Math.max(1.4, r * 0.12);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#ffffff';
    c.lineWidth = Math.max(1.4, r * 0.1);
    if (style === 'spread') {
      for (var i = -1; i <= 1; i++) {
        c.beginPath();
        c.arc(i * r * 0.4, -r * 0.3 + Math.abs(i) * r * 0.26, r * 0.15, 0, TAU);
        c.fill();
      }
      c.beginPath(); c.moveTo(0, r * 0.44); c.lineTo(0, -r * 0.02); c.stroke();
    } else if (style === 'twin') {
      c.fillRect(-r * 0.34, -r * 0.42, r * 0.2, r * 0.84);
      c.fillRect(r * 0.14, -r * 0.42, r * 0.2, r * 0.84);
    } else if (style === 'rail') {
      c.beginPath();
      c.moveTo(0, -r * 0.55); c.lineTo(r * 0.24, 0); c.lineTo(0, r * 0.55); c.lineTo(-r * 0.24, 0);
      c.closePath(); c.fill();
    } else if (style === 'nova') {
      c.beginPath();
      for (var k = 0; k < 5; k++) {
        var a = -Math.PI / 2 + k * TAU / 5;
        var px = Math.cos(a) * r * 0.48, py = Math.sin(a) * r * 0.48;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath(); c.fill();
    } else {
      c.beginPath();
      c.ellipse(0, -r * 0.02, r * 0.17, r * 0.46, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(0, -r * 0.62); c.lineTo(r * 0.3, -r * 0.26); c.lineTo(-r * 0.3, -r * 0.26);
      c.closePath(); c.fill();
    }
    return (sprites[key] = { canvas: sp.canvas, half: half });
  }

  // Prism cores (Gem Cutter upgrade / Treasure Hunt boost): faceted crystal, cached.
  function gemSprite(r) {
    var key = 'gem:' + Math.round(r * DPR);
    if (sprites[key]) return sprites[key];
    var half = r * 2.4, size = half * 2;
    var sp = mkCanvas(size, size);
    var c = sp.c;
    c.translate(half, half);
    var halo = c.createRadialGradient(0, 0, r * 0.5, 0, 0, half);
    halo.addColorStop(0, 'rgba(122,232,255,0.55)');
    halo.addColorStop(0.55, 'rgba(255,211,77,0.22)');
    halo.addColorStop(1, 'rgba(122,232,255,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(0, 0, half, 0, TAU); c.fill();
    var g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.38, '#7ae8ff');
    g.addColorStop(0.72, '#ffd34d');
    g.addColorStop(1, '#ff7ae0');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -r); c.lineTo(r * 0.78, 0); c.lineTo(0, r); c.lineTo(-r * 0.78, 0);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.92)';
    c.lineWidth = Math.max(1.3, r * 0.12);
    c.lineJoin = 'round';
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = Math.max(1, r * 0.075);
    c.beginPath();
    c.moveTo(0, -r); c.lineTo(0, r);
    c.moveTo(-r * 0.78, 0); c.lineTo(r * 0.78, 0);
    c.stroke();
    return (sprites[key] = { canvas: sp.canvas, half: half });
  }

  function shieldItemSprite(r) {
    var key = 'shieldItem:' + Math.round(r * DPR);
    if (sprites[key]) return sprites[key];
    var half = r * 2.05, size = half * 2;
    var sp = mkCanvas(size, size);
    var c = sp.c;
    c.translate(half, half);
    c.shadowColor = COL.green; c.shadowBlur = 18 * DPR;
    c.strokeStyle = COL.green; c.lineWidth = 3;
    c.beginPath();
    for (var j = 0; j < 6; j++) {
      var a = (j / 6) * TAU;
      var x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (j === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath(); c.stroke();
    c.shadowBlur = 0;
    c.strokeStyle = '#d8fff0'; c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(0, -r * 0.46); c.lineTo(r * 0.46, 0); c.lineTo(0, r * 0.46); c.lineTo(-r * 0.46, 0);
    c.closePath(); c.stroke();
    return (sprites[key] = { canvas: sp.canvas, half: half });
  }

  // Random in-run upgrade capsule: violet/cyan diamond with a double-chevron mark.
  function upgradeCapsuleSprite(r) {
    var key = 'upcapsule:' + Math.round(r * DPR);
    if (sprites[key]) return sprites[key];
    var half = r * 2.2, size = half * 2;
    var sp = mkCanvas(size, size);
    var c = sp.c;
    c.translate(half, half);
    var halo = c.createRadialGradient(0, 0, r * 0.2, 0, 0, half);
    halo.addColorStop(0, 'rgba(157,107,255,0.55)');
    halo.addColorStop(0.55, 'rgba(53,230,255,0.2)');
    halo.addColorStop(1, 'rgba(157,107,255,0)');
    c.fillStyle = halo;
    c.beginPath(); c.arc(0, 0, half, 0, TAU); c.fill();
    c.save();
    c.rotate(Math.PI / 4);
    var s = r * 0.95;
    var g = c.createLinearGradient(-s, -s, s, s);
    g.addColorStop(0, '#e9dcff');
    g.addColorStop(0.45, COL.violet);
    g.addColorStop(1, COL.cyan);
    c.fillStyle = g;
    c.shadowColor = COL.violet; c.shadowBlur = 14 * DPR;
    var rr = r * 0.28;
    c.beginPath();
    c.moveTo(-s + rr, -s); c.lineTo(s - rr, -s); c.quadraticCurveTo(s, -s, s, -s + rr);
    c.lineTo(s, s - rr); c.quadraticCurveTo(s, s, s - rr, s);
    c.lineTo(-s + rr, s); c.quadraticCurveTo(-s, s, -s, s - rr);
    c.lineTo(-s, -s + rr); c.quadraticCurveTo(-s, -s, -s + rr, -s);
    c.closePath(); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = Math.max(1.6, r * 0.11); c.stroke();
    c.restore();
    c.strokeStyle = '#ffffff';
    c.lineWidth = Math.max(2, r * 0.2);
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-r * 0.42, r * 0.06); c.lineTo(0, -r * 0.38); c.lineTo(r * 0.42, r * 0.06);
    c.moveTo(-r * 0.42, r * 0.52); c.lineTo(0, r * 0.08); c.lineTo(r * 0.42, r * 0.52);
    c.stroke();
    return (sprites[key] = { canvas: sp.canvas, half: half });
  }

  var POOL_N = 8, OB_BASE_R = 48, OB_CELL = 168, OB_OFF = 84;
  function getObstaclePool() {
    if (obstaclePool) return obstaclePool;
    obstaclePool = [];
    for (var k = 0; k < POOL_N; k++) {
      var sp = mkCanvas(OB_CELL, OB_CELL);
      var c = sp.c;
      var n = Math.floor(rand(7, 10));
      c.translate(OB_OFF, OB_OFF);
      c.beginPath();
      for (var j = 0; j < n; j++) {
        var ang = (j / n) * TAU + rand(-0.1, 0.1);
        var rad = OB_BASE_R * rand(0.78, 1.06);
        var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
        if (j === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = 'rgba(46, 10, 36, 0.95)';
      c.shadowColor = COL.pink; c.shadowBlur = 16 * DPR;
      c.fill();
      c.shadowBlur = 0;
      c.lineJoin = 'round';
      c.lineWidth = Math.max(2.2, OB_BASE_R * 0.085);
      c.strokeStyle = COL.pink;
      c.stroke();
      // crack detail
      c.strokeStyle = 'rgba(255, 61, 134, 0.4)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-OB_BASE_R * 0.32, -OB_BASE_R * 0.08);
      c.lineTo(-OB_BASE_R * 0.06, OB_BASE_R * 0.14);
      c.lineTo(OB_BASE_R * 0.24, OB_BASE_R * 0.04);
      c.stroke();
      // hot core
      c.beginPath(); c.arc(0, 0, OB_BASE_R * 0.24, 0, TAU);
      c.fillStyle = 'rgba(255, 95, 152, 0.9)';
      c.shadowColor = COL.pink; c.shadowBlur = 12 * DPR;
      c.fill();
      obstaclePool.push(sp.canvas);
    }
    return obstaclePool;
  }

  var HULL_SHAPES = {
    interceptor: [[0, -1.28], [0.72, 0.55], [0.3, 0.34], [0, 0.66], [-0.3, 0.34], [-0.72, 0.55]],
    dart: [[0, -1.42], [0.44, 0.1], [0.56, 0.72], [0.22, 0.46], [0, 0.74], [-0.22, 0.46], [-0.56, 0.72], [-0.44, 0.1]],
    manta: [[0, -1.16], [0.34, -0.28], [0.98, 0.36], [0.86, 0.62], [0.34, 0.38], [0, 0.72], [-0.34, 0.38], [-0.86, 0.62], [-0.98, 0.36], [-0.34, -0.28]],
    arrow: [[0, -1.38], [0.58, 0.06], [0.92, 0.76], [0.32, 0.44], [0, 0.7], [-0.32, 0.44], [-0.92, 0.76], [-0.58, 0.06]],
    beetle: [[0, -1.08], [0.72, -0.42], [0.9, 0.4], [0.46, 0.78], [0, 0.62], [-0.46, 0.78], [-0.9, 0.4], [-0.72, -0.42]],
    star: [[0, -1.32], [0.24, -0.34], [0.95, -0.08], [0.92, 0.32], [0.34, 0.36], [0.4, 0.76], [0, 0.58], [-0.4, 0.76], [-0.34, 0.36], [-0.92, 0.32], [-0.95, -0.08], [-0.24, -0.34]]
  };

  function traceHull(c, shape, r) {
    var pts = HULL_SHAPES[shape] || HULL_SHAPES.interceptor;
    c.beginPath();
    for (var i = 0; i < pts.length; i++) {
      var x = pts[i][0] * r, y = pts[i][1] * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  function buildShip(skin, r, res) {
    var top = r * 1.45, bottom = r * 0.85, side = r;
    var w = side * 2, h = top + bottom;
    var sp = mkCanvas(w, h, res);
    var c = sp.c;
    c.translate(side, top);
    c.shadowColor = skin.glow; c.shadowBlur = 20 * res;
    var bg = c.createLinearGradient(0, -r * 1.4, 0, r * 0.8);
    bg.addColorStop(0, skin.hull[0]);
    bg.addColorStop(0.42, skin.hull[1]);
    bg.addColorStop(1, skin.hull[2]);
    c.fillStyle = bg;
    traceHull(c, skin.shape, r);
    c.fill();
    c.shadowBlur = 0;
    c.lineJoin = 'round';
    c.lineWidth = Math.max(1.4, r * 0.09);
    c.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    c.stroke();
    // central spine + tail chevron
    c.strokeStyle = hexRgba(skin.glow, 0.9);
    c.lineWidth = Math.max(1.2, r * 0.07);
    c.beginPath();
    c.moveTo(0, -r * 0.82); c.lineTo(0, r * 0.5);
    c.moveTo(-r * 0.24, r * 0.28); c.lineTo(0, r * 0.1); c.lineTo(r * 0.24, r * 0.28);
    c.stroke();
    // cockpit
    c.beginPath();
    c.ellipse(0, -r * 0.34, r * 0.2, r * 0.38, 0, 0, TAU);
    c.fillStyle = skin.cockpit;
    c.fill();
    c.lineWidth = 1.4;
    c.strokeStyle = hexRgba(skin.stroke, 0.9);
    c.stroke();
    // canopy glint
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath();
    c.ellipse(-r * 0.07, -r * 0.48, r * 0.055, r * 0.13, 0.3, 0, TAU);
    c.fill();

    // engine flame (local x [-r, r], y [0, 3r]; origin top-center at (r, 0))
    var fl = mkCanvas(r * 2, r * 3, res);
    var fc = fl.c;
    fc.translate(r, 0);
    fc.globalCompositeOperation = 'lighter';
    var fg = fc.createLinearGradient(0, r * 0.35, 0, r * 2.3);
    fg.addColorStop(0, skin.flame[0]);
    fg.addColorStop(0.45, skin.flame[1]);
    fg.addColorStop(1, skin.flame[2]);
    fc.fillStyle = fg;
    fc.beginPath();
    fc.moveTo(-r * 0.44, r * 0.42);
    fc.quadraticCurveTo(-r * 0.3, r * 1.2, 0, r * 2.25);
    fc.quadraticCurveTo(r * 0.3, r * 1.2, r * 0.44, r * 0.42);
    fc.closePath();
    fc.fill();
    var fg2 = fc.createLinearGradient(0, r * 0.4, 0, r * 1.5);
    fg2.addColorStop(0, 'rgba(255,255,255,0.9)');
    fg2.addColorStop(1, 'rgba(255,255,255,0)');
    fc.fillStyle = fg2;
    fc.beginPath();
    fc.moveTo(-r * 0.2, r * 0.42);
    fc.quadraticCurveTo(-r * 0.12, r * 0.9, 0, r * 1.45);
    fc.quadraticCurveTo(r * 0.12, r * 0.9, r * 0.2, r * 0.42);
    fc.closePath();
    fc.fill();

    return { canvas: sp.canvas, w: w, h: h, ox: side, oy: top, flame: fl.canvas, flameW: r * 2, flameH: r * 3 };
  }

  function shipSprite(skin, r) {
    var key = 'ship:' + skin.id + ':' + Math.round(r * DPR) + ':' + DPR.toFixed(2);
    if (!sprites[key]) sprites[key] = buildShip(skin, r, DPR);
    return sprites[key];
  }

  function shieldBubbleSprite(r) {
    var key = 'bubble:' + Math.round(r * DPR);
    if (sprites[key]) return sprites[key];
    var rr = r * 2.05, half = rr + 22;
    var sp = mkCanvas(half * 2, half * 2);
    var c = sp.c;
    c.translate(half, half);
    c.strokeStyle = COL.green; c.shadowColor = COL.green; c.shadowBlur = 14 * DPR;
    c.lineWidth = 2.6;
    c.setLineDash([rr * 0.5, rr * 0.26]);
    c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke();
    c.setLineDash([]);
    return (sprites[key] = { canvas: sp.canvas, half: half, r: rr });
  }

  // Draws a large preview of a ship skin into a small canvas (used by the store).
  function previewShip(cv, skinId) {
    var skin = DATA.getSkin(skinId);
    var css = cv.clientWidth || 58;
    var ratio = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(css * ratio);
    cv.height = Math.round(css * ratio);
    var c = cv.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, css, css);
    var r = css * 0.2;
    var spr = buildShip(skin, r, ratio);
    c.save();
    c.translate(css / 2, css * 0.56);
    c.globalCompositeOperation = 'lighter';
    c.drawImage(spr.flame, -spr.flameW / 2, 0, spr.flameW, spr.flameH * 0.95);
    c.globalCompositeOperation = 'source-over';
    c.drawImage(spr.canvas, -spr.ox, -spr.oy, spr.w, spr.h);
    c.restore();
  }

  // ---------- game flow ----------
  var OVERLAYS = ['menu', 'pause', 'over', 'store', 'settings'];

  function syncBodyState() {
    var ds;
    if (state === 'playing') ds = 'playing';
    else if (state === 'over') ds = 'over';
    else if (state === 'paused') ds = uiScreen === 'settings' ? 'settings' : 'paused';
    else ds = (uiScreen === 'store' || uiScreen === 'settings') ? uiScreen : 'menu';
    document.body.dataset.state = ds;
  }

  function showOverlay(name) {
    uiScreen = name;
    for (var i = 0; i < OVERLAYS.length; i++) {
      var n = OVERLAYS[i];
      var el = $('screen-' + n);
      if (el) el.classList.toggle('active', n === name);
    }
    syncBodyState();
  }

  function setBodyState(s) {
    state = s;
    syncBodyState();
  }

  function fmtTime(sec) {
    var s = Math.max(0, Math.floor(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }

  function syncBestLabels() {
    best = DATA.profile.best;
    bestTime = DATA.profile.bestTime;
    elBestHud.textContent = best;
    elBestMenu.textContent = best;
    elBestOver.textContent = best;
    var bt = fmtTime(bestTime);
    if (elBestTimeMenu) elBestTimeMenu.textContent = bt;
    if (elBestTimeOver) elBestTimeOver.textContent = bt;
  }

  function syncCredits() {
    var c = DATA.profile.coins;
    if (elCreditsMenu) elCreditsMenu.textContent = c;
    if (elCreditsOver) elCreditsOver.textContent = c;
    var cs = $('creditsStore');
    if (cs) cs.textContent = c;
  }

  function syncTitle() {
    if (!elTitleMenu) return;
    var t = DATA.currentTitle();
    elTitleMenu.textContent = t.name;
    elTitleMenu.style.color = t.color;
  }

  function syncScore() {
    score = Math.floor(scoreFloat);
    if (score !== shownScore) {
      shownScore = score;
      elScore.textContent = score;
    }
  }

  function vibe(pattern) {
    if (!DATA.settings.haptics) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (e) {}
  }

  function up(id) { return DATA.hasUpgrade(id) || !!runUpgrades[id]; }
  function boosted(id) { return !!activeBoosts[id]; }
  // Overdrive (reached at 1:00, or 0:30 with Early Overdrive): all score gains x1.5.
  function odMult() { return overdrive ? 1.5 : 1; }

  function showBanner(title, sub) {
    if (!elBanner) return;
    elBannerTitle.textContent = title;
    elBannerSub.textContent = sub || '';
    elBanner.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { if (elBanner) elBanner.classList.remove('show'); }, 2800);
  }
  function hideBanner() {
    clearTimeout(bannerTimer);
    if (elBanner) elBanner.classList.remove('show');
  }

  // Recomputes every run modifier from legacy profile upgrades + random in-run upgrades + armed boosts.
  function applyMods() {
    scoreMult = (up('scoreAmp') ? 1.1 : 1) * (boosted('scoreSurge') ? 1.25 : 1);
    creditMult = (up('veteran') ? 1.15 : 1) * (boosted('creditSurge') ? 1.5 : 1);
    coreCredit = (3 + (up('coreValue') ? 1 : 0)) * (boosted('coreStorm') ? 3 : 1);
    comboWin = 2.4 + (up('combo') ? 1.2 : 0) + (boosted('comboSpark') ? 1.2 : 0);
    comboCap = up('overclock') ? 10 : 6;
    comboStep = up('overclock') ? 8 : 5;
    gemChance = up('gemCutter') ? 0.18 : 0;
    boostGem = boosted('treasureHunt');
    shieldCap = up('overshield') ? 2 : 1;
    revivesLeft = Math.max(0, (up('secondWind') ? 1 : 0) + (up('phoenix') ? 1 : 0) + (boosted('secondWindCharm') ? 1 : 0) - revivesUsed);
  }

  // Random upgrade capsule collected mid-run: its effect is live for the rest of this run.
  function pickUpgrade(id, x, y) {
    if (!id || runUpgrades[id] || DATA.hasUpgrade(id)) return;
    runUpgrades[id] = true;
    applyMods();
    if (id === 'shieldStart' || id === 'overshield') player.shield = Math.min(shieldCap, player.shield + 1);
    if (id === 'warmStart') { if (combo < 1) combo = 1; comboTimer = Math.max(comboTimer, comboWin); }
    if (id === 'slowStart') slowLeft = 10;
    var u = DATA.getUpgrade(id);
    addFloater(player.x, player.y - player.r * 3.2, 'UPGRADE: ' + (u ? u.name.toUpperCase() : id), COL.violet, 14 * SC);
    addFloater(x, y, 'ONLINE FOR THIS RUN', COL.cyan, 11 * SC);
    burst(x, y, 26, [COL.violet, COL.cyan, COL.white, COL.gold], 50, 300, 0.65, 3.6);
    vibe([15, 25, 20]);
    if (A) A.upgrade();
  }

  function awardRun() {
    if (runAwarded) return 0;
    runAwarded = true;
    var base = runCores * coreCredit + Math.floor(finalScore / 25);
    var earned = Math.floor(base * creditMult);
    lastEarned = earned;
    if (earned > 0) DATA.addCoins(earned);
    return earned;
  }

  function resetRun() {
    obstacles.length = 0;
    coins.length = 0;
    shieldItems.length = 0;
    bullets.length = 0;
    upgradeItems.length = 0;
    particles.length = 0;
    floaters.length = 0;
    time = 0;
    scoreFloat = 0;
    score = 0;
    shownScore = -1;
    combo = 0;
    comboTimer = 0;
    shake = 0;
    flash = 0;
    trailAcc = 0;
    pointerId = null;
    keys.left = keys.right = keys.up = keys.down = false;
    fireTimer = 0;
    weaponItems.length = 0;
    runWeapon = 'pulse';
    weaponLeft = 0;
    overdrive = false;
    overdriveAt = boosted('earlyOverdrive') ? 30 : 60;
    hideBanner();
    runCores = 0;
    runKills = 0;
    runAwarded = false;
    lastEarned = 0;

    // ---- run modifiers: legacy profile upgrades + random in-run upgrades + armed boosts ----
    runUpgrades = {};
    revivesUsed = 0;
    applyMods();
    slowLeft = up('slowStart') ? 10 : 0;

    var startShield = (up('shieldStart') ? 1 : 0) + (boosted('shieldCore') ? 1 : 0);
    player.shield = Math.min(shieldCap, startShield);
    player.invuln = 0;
    player.alive = true;
    player.vx = 0;
    player.x = W / 2;
    player.y = H * 0.8;
    player.targetX = W / 2;
    player.targetY = player.y;

    if (up('warmStart') || boosted('comboSpark')) {
      combo = boosted('comboSpark') ? 2 : 1;
      comboTimer = 3;
    }
    if (boosted('headStart')) scoreFloat = 500 * scoreMult;

    spawnObstacle = 0.75;
    spawnCoin = 1.15;
    spawnUpgrade = rand(5.5, 9);
    spawnWeapon = rand(4, 6);
    spawnShield = rand(11, 16) * (up('shieldFreq') ? 0.65 : 1);
    syncScore();
    updateHud(true);
    setWeaponLabel();
    setFpsLabel('-- FPS');
  }

  function startGame() {
    if (A) { A.unlock(); A.start(); }
    activeBoosts = DATA.consumeBoosts ? DATA.consumeBoosts() : {};
    resetRun();
    finalScore = 0;
    newBestFlag = false;
    overShown = false;
    perfAccum = 0; perfFrames = 0;
    setBodyState('playing');
    showOverlay(null);
    if (A) A.startMusic();
    elNewBest.classList.add('hidden');
    var bk = 0, k;
    for (k in activeBoosts) if (activeBoosts[k]) bk++;
    if (bk > 0) addFloater(player.x, player.y - player.r * 3.4, bk === 1 ? 'BOOST ACTIVE' : bk + ' BOOSTS ACTIVE', COL.gold, 13 * SC);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    lastT = performance.now();
  }

  function pauseGame() {
    if (state !== 'playing') return;
    finalScore = score;
    setBodyState('paused');
    showOverlay('pause');
    pointerId = null;
    keys.left = keys.right = keys.up = keys.down = false;
    if (A) { A.stopMusic(); A.ui(); }
  }

  function resumeGame() {
    if (state !== 'paused') return;
    perfAccum = 0; perfFrames = 0;
    setBodyState('playing');
    showOverlay(null);
    if (A) { A.unlock(); A.startMusic(); }
    lastT = performance.now();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function quitToMenu() {
    if (state === 'paused' && !runAwarded) {
      finalScore = score;
      awardRun();
    }
    if (A) { A.stopMusic(); A.ui(); }
    activeBoosts = {};
    resetRun();
    syncCredits();
    setBodyState('menu');
    showOverlay('menu');
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }

  function goOver() {
    finalScore = score;
    newBestFlag = finalScore > best;
    if (newBestFlag) DATA.setBest(finalScore);
    if (time > bestTime) DATA.setBestTime(Math.floor(time));
    awardRun();
    syncBestLabels();
    syncCredits();
    elFinal.textContent = finalScore;
    if (elFinalTime) elFinalTime.textContent = fmtTime(time);
    elEarned.textContent = '+' + lastEarned;
    elNewBest.classList.toggle('hidden', !newBestFlag);
    overShown = false;
    overAt = performance.now() + 520;
    setBodyState('over');
    showOverlay(null);
    pointerId = null;
    keys.left = keys.right = keys.up = keys.down = false;
    if (A) A.stopMusic();
  }

  function crash() {
    player.alive = false;
    player.shield = 0;
    burst(player.x, player.y, 46, [COL.cyan, COL.white, COL.pink, COL.violet], 70, 430, 0.95, 4.4);
    burst(player.x, player.y, 14, [COL.gold], 40, 200, 1.2, 3);
    shake = 22;
    flash = 1;
    vibe(70);
    if (A) A.crash();
    goOver();
  }

  // ---------- sub screens (store / settings) ----------
  function openStore() {
    if (state !== 'menu') return;
    if (A) { A.unlock(); A.ui(); }
    showOverlay('store');
    if (window.NeonUI) window.NeonUI.onOpenStore();
  }

  function openSettings() {
    if (state === 'playing' || state === 'over') return;
    if (A) { A.unlock(); A.ui(); }
    showOverlay('settings');
    if (window.NeonUI) window.NeonUI.onOpenSettings();
  }

  function closeSubScreen() {
    if (uiScreen === 'store') {
      if (A) A.ui();
      showOverlay('menu');
    } else if (uiScreen === 'settings') {
      if (A) A.ui();
      showOverlay(state === 'paused' ? 'pause' : 'menu');
    }
  }

  // ---------- settings application ----------
  function applyAudio() {
    var s = DATA.settings;
    document.body.dataset.muted = s.muted ? 'true' : 'false';
    if (A) {
      A.setMuted(s.muted);
      A.setVolumes(s.master, s.music, s.sfx);
    }
  }

  function applySettings() {
    perfStep = 0;
    applyAudio();
    applyHud();
    computeQuality();
    resize();
    if (window.NeonUI) window.NeonUI.syncSettings();
  }

  function toggleMute() {
    DATA.settings.muted = !DATA.settings.muted;
    DATA.saveSettings();
    applyAudio();
    if (window.NeonUI) window.NeonUI.syncSettings();
  }

  // ---------- spawning ----------
  // Difficulty: gentle opening minute, then a hard ramp - the game gets serious after 1:00.
  //  0:00 -> 0.36 screen-heights/s (~304 px/s on a portrait phone)
  //  1:00 -> 0.44 (end of the easy opening minute)
  //  2:00 -> 0.65, 3:00 -> 0.86, 5:00 -> 1.12
  //  6:35 -> ~1.55 (hard cap)
  // Spawn gaps shrink to match so rocks keep the same ~290 px spacing on screen.
  function diff() { return clamp(time / 150, 0, 2.2); }
  function baseSpeed() {
    if (time <= 60) return lerp(0.36, 0.44, time / 60);
    if (time <= 180) return lerp(0.44, 0.86, (time - 60) / 120);
    if (time <= 300) return lerp(0.86, 1.12, (time - 180) / 120);
    return 1.12 * (1 + Math.min(0.38, (time - 300) * 0.004));
  }
  function speedNow() {
    var s = H * baseSpeed();
    var f = 1;
    if (slowLeft > 0) f *= 0.82;
    if (boosted('slowField') && time < 15) f *= 0.75;
    if (boosted('timeDilation') && time < 25) f *= 0.70;
    return s * Math.max(0.5, f);
  }
  function gapNow() {
    // Constant ~290 px of space between rocks: as speed rises, the spawn interval shortens.
    var g = clamp(290 / (H * baseSpeed()), 0.20, 1.0);
    return g * (boosted('thinField') ? 1.33 : 1);
  }
  // Cores never fly toward the ship - these modifiers only slow how fast they fall.
  function coreFallNow() {
    var f = up('magnetPlus') ? 0.45 : up('magnet') ? 0.70 : 1;
    if (boosted('magnetized')) f = Math.min(f, 0.55);
    return f;
  }

  // Overdrive milestone: reached at 1:00 of survival (0:30 with Early Overdrive).
  // Blasts the current field and drops bonus cores; rocks gain extra lives while the pace keeps ramping, and all score gains are x1.5.
  function triggerOverdrive() {
    overdrive = true;
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      burst(o.x, o.y, 14, [COL.gold, COL.pink, COL.white], 60, 340, 0.55, 3.2);
      runKills++;
    }
    obstacles.length = 0;
    bullets.length = 0;
    player.invuln = Math.max(player.invuln, 1.4);
    for (var c = 0; c < 4; c++) {
      var cr = clamp(W * 0.032, 11, 18);
      coins.push({ x: W * (0.2 + c * 0.2), y: -cr - 20 - c * 46, r: cr, phase: rand(0, TAU), gem: boostGem || Math.random() < gemChance });
    }
    showBanner('OVERDRIVE', fmtTime(overdriveAt) + ' reached - tougher rocks ahead - score x1.5');
    addFloater(player.x, player.y - player.r * 3.4, 'OVERDRIVE!', COL.gold, 20 * SC);
    addFloater(player.x, player.y - player.r * 5.0, 'SCORE x1.5', COL.cyan, 13 * SC);
    flash = 1;
    shake = 16;
    vibe([20, 30, 20, 30]);
    if (A) A.overdrive();
  }

  // Every rock has a level (lives): 1 plain up to 6 armoured.
  // Bigger rocks start at level 1-3 and an armour roll can add 1-3 levels,
  // so rocks of every level 2-6 show up; late runs and Overdrive add more.
  function spawnObstacleNow() {
    var r = clamp(rand(W * 0.044, W * 0.088), 14, 46);
    var lives = r > W * 0.072 ? 3 : r > W * 0.058 ? 2 : 1;
    var roll = Math.random();
    if (lives === 3) { if (roll < 0.22) lives += 1; else if (roll < 0.36) lives += 2; else if (roll < 0.46) lives += 3; }
    else if (lives === 2) { if (roll < 0.28) lives += 1; else if (roll < 0.42) lives += 2; else if (roll < 0.50) lives += 3; }
    else { if (roll < 0.20) lives += 1; else if (roll < 0.30) lives += 2; else if (roll < 0.35) lives += 3; }
    if (overdrive && Math.random() < 0.35) lives++;          // Overdrive armour (from 1:00, or 0:30 with Early Overdrive)
    if (time >= 60 && Math.random() < 0.30) lives++;         // hard mode: extra rock armour from 1:00
    if (boosted('fragileField')) lives--;                    // Fragile Field boost
    lives = clamp(lives, 1, 6);
    obstacles.push({
      x: rand(r + 10, W - r - 10), y: -r * 1.16 - 14, r: r, hit: r * 0.8,
      rot: rand(0, TAU), spin: rand(-1.4, 1.4), kind: Math.floor(rand(0, POOL_N)),
      hp: lives, maxHp: lives, uid: nextUid++, flash: 0
    });
  }

  function spawnCoinNow() {
    var gem = boostGem || Math.random() < gemChance;
    var r = clamp(W * 0.032, 11, 18) * (gem ? 1.28 : 1);
    coins.push({ x: rand(r + 18, W - r - 18), y: -r - 14, r: r, phase: rand(0, TAU), gem: gem });
  }

  function spawnShieldNow() {
    var r = clamp(W * 0.036, 13, 20);
    shieldItems.push({ x: rand(r + 24, W - r - 24), y: -r - 14, r: r, phase: rand(0, TAU) });
  }

  // ---------- shooting, rock lives & random upgrade capsules ----------
  var WEAPON_SPEC = {
    // cd = seconds between volleys. Pulse fires exactly 4 shots per second (0.25 s).
    pulse:  { cd: 0.25, speed: 980,  dmg: 1, radius: 4.2, color: '#35e6ff' },
    spread: { cd: 0.38, speed: 860,  dmg: 1, radius: 3.4, color: '#ffd34d' },
    twin:   { cd: 0.21, speed: 1000, dmg: 1, radius: 3.3, color: '#ff3d86' },
    rail:   { cd: 0.70, speed: 1280, dmg: 3, radius: 6.0, color: '#eaf6ff', pierce: true },
    nova:   { cd: 0.52, speed: 900,  dmg: 2, radius: 4.0, color: '#b58cff' }
  };
  var WEAPON_IDS = ['spread', 'twin', 'rail', 'nova'];

  function weaponSpec() { return WEAPON_SPEC[runWeapon] || WEAPON_SPEC.pulse; }

  function pushBullet(x, y, angle, spec, extra) {
    var sp = spec.speed * SC;
    var b = {
      x: x, y: y, vx: Math.cos(angle) * sp, vy: Math.sin(angle) * sp,
      r: spec.radius * SC, dmg: spec.dmg, kind: runWeapon, color: spec.color,
      life: 2.4, pierce: !!spec.pierce, hitSet: null, phase: 0
    };
    if (extra) for (var k in extra) b[k] = extra[k];
    bullets.push(b);
    if (bullets.length > 80) bullets.splice(0, bullets.length - 80);
    return b;
  }

  // Auto-fire: every volley goes straight up (or in a fixed upward fan).
  // Bullets never steer toward rocks - the player lines the ship up under a rock to break it.
  function fireVolley() {
    var style = runWeapon;
    var spec = weaponSpec();
    var r = player.r;
    var nx = player.x, ny = player.y - r * 1.1;
    var up = -Math.PI / 2;
    var k;
    if (style === 'spread') {
      for (k = -1; k <= 1; k++) pushBullet(nx, ny, up + k * 0.22, spec);
    } else if (style === 'twin') {
      var ox = r * 0.62;
      pushBullet(nx - ox, ny + r * 0.12, up, spec, { color: COL.cyan });
      pushBullet(nx + ox, ny + r * 0.12, up, spec, { color: COL.pink });
    } else if (style === 'nova') {
      for (k = -2; k <= 2; k++) pushBullet(nx, ny, up + k * 0.2, spec, { color: k % 2 ? '#d4bcff' : COL.violet });
    } else {
      pushBullet(nx, ny, up, spec);
    }
    if (style === 'rail') burst(nx, ny, 5, [COL.gold, COL.white, COL.cyan], 30, 150, 0.25, 2.6);
    if (A) A.shoot(style);
  }

  function maybeFire() {
    if (state !== 'playing' || fireTimer > 0) return false;
    fireVolley();
    fireTimer = weaponSpec().cd;
    return true;
  }

  // Breaking a rock awards no points and no coins - points/credits come from cores and survival time.
  function rockDestroyed(e) {
    runKills++;
    burst(e.x, e.y, 22, [COL.pink, '#ff9db8', COL.white, COL.gold], 70, 380, 0.6, 3.8);
    if (A) A.rockBreak();
    vibe(14);
  }

  function updateBullets(dt) {
    for (var i = bullets.length - 1; i >= 0; i--) {
      var b = bullets[i];
      b.life -= dt;
      b.phase += dt;
      if (b.life <= 0) { bullets.splice(i, 1); continue; }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.x < -50 || b.x > W + 50 || b.y < -80 || b.y > H + 80) { bullets.splice(i, 1); continue; }

      var hit = false;
      for (var j = obstacles.length - 1; j >= 0; j--) {
        var e = obstacles[j];
        var rr = e.hit * 0.94 + b.r;
        var dx = e.x - b.x, dy = e.y - b.y;
        if (dx * dx + dy * dy > rr * rr) continue;
        if (b.hitSet && b.hitSet[e.uid]) continue;
        e.hp -= b.dmg;
        e.flash = 0.14;
        if (e.hp <= 0) {
          obstacles.splice(j, 1);
          rockDestroyed(e);
        } else {
          burst(b.x, b.y, 6, [COL.white, COL.pink, COL.gold], 40, 200, 0.3, 2.6);
          if (b.dmg > 1 || Math.random() < 0.45) addFloater(e.x, e.y - e.r * 0.2, '-' + b.dmg, COL.white, 11 * SC);
          if (A) A.rockHit();
        }
        if (b.pierce) {
          if (!b.hitSet) b.hitSet = {};
          b.hitSet[e.uid] = true;
        } else {
          bullets.splice(i, 1);
          hit = true;
        }
        break;
      }
      if (hit) continue;
    }
  }

  // Weapon-style pods float down like coins; collecting one changes the auto-fire style.
  function spawnWeaponNow() {
    var taken = {};
    for (var i = 0; i < weaponItems.length; i++) taken[weaponItems[i].style] = true;
    var pool = [];
    for (var j = 0; j < WEAPON_IDS.length; j++) {
      var id = WEAPON_IDS[j];
      if (id !== runWeapon && !taken[id]) pool.push(id);
    }
    if (!pool.length) return false;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    var r = clamp(W * 0.036, 13, 19);
    weaponItems.push({ x: rand(r + 20, W - r - 20), y: -r - 14, r: r, phase: rand(0, TAU), style: pick });
    return true;
  }

  function pickWeapon(id, x, y) {
    if (!id) return;
    runWeapon = id;
    weaponLeft = rand(5, 7);
    fireTimer = 0;
    var w = DATA.getWeapon(id);
    var label = w ? w.name.toUpperCase() : String(id).toUpperCase();
    setWeaponLabel();
    addFloater(player.x, player.y - player.r * 3.2, label + ' SHOT ' + weaponLeft.toFixed(1) + 's', COL.cyan, 15 * SC);
    addFloater(x, y, 'STYLE ACTIVE', COL.white, 11 * SC);
    burst(x, y, 22, [COL.cyan, COL.white, COL.violet, COL.gold], 50, 300, 0.6, 3.4);
    vibe([12, 20]);
    if (A) A.weapon();
  }

  function spawnUpgradeNow() {
    var taken = {};
    for (var i = 0; i < upgradeItems.length; i++) taken[upgradeItems[i].upId] = true;
    var pool = [];
    for (var j = 0; j < DATA.UPGRADES.length; j++) {
      var u = DATA.UPGRADES[j];
      if (!up(u.id) && !taken[u.id]) pool.push(u);
    }
    if (!pool.length) return false;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    var r = clamp(W * 0.046, 17, 24);
    upgradeItems.push({ x: rand(r + 18, W - r - 18), y: -r - 14, r: r, phase: rand(0, TAU), upId: pick.id });
    return true;
  }

  // ---------- in-run HUD (FPS + coins collected) ----------
  function setFpsLabel(t) {
    if (!elHudFps || hudFpsText === t) return;
    hudFpsText = t;
    elHudFps.textContent = t;
  }

  function updateHud(force) {
    if (force) { hudCoinsShown = -1; hudCreditsShown = -1; hudTimeText = ''; }
    var tt = fmtTime(time);
    if (elHudTime && tt !== hudTimeText) {
      hudTimeText = tt;
      elHudTime.textContent = tt;
    }
    if (elHudCoins && runCores !== hudCoinsShown) {
      hudCoinsShown = runCores;
      elHudCoins.textContent = runCores;
    }
    var est = Math.floor((runCores * coreCredit + Math.floor(score / 25)) * creditMult);
    if (elHudCredits && est !== hudCreditsShown) {
      hudCreditsShown = est;
      elHudCredits.textContent = '+' + est + ' CR';
    }
  }

  function setWeaponLabel() {
    var w = DATA.getWeapon(runWeapon);
    var label = w ? w.name.toUpperCase() : 'PULSE';
    if (runWeapon !== 'pulse' && weaponLeft > 0) label += ' ' + weaponLeft.toFixed(1) + 's';
    if (elHudWeapon && hudWeaponText !== label) {
      hudWeaponText = label;
      elHudWeapon.textContent = label;
    }
    if (elHudWeaponChip) elHudWeaponChip.dataset.weapon = runWeapon;
  }

  function applyHud() {
    var s = DATA.settings;
    if (elHudFps) elHudFps.style.visibility = s.showFps ? 'visible' : 'hidden';
    if (elHudCoinsChip) elHudCoinsChip.style.visibility = s.showCoins ? 'visible' : 'hidden';
    setWeaponLabel();
  }

  // ---------- particles & floaters ----------
  function burst(x, y, count, colors, sMin, sMax, life, size) {
    count = Math.max(3, Math.round(count * Q.particles));
    for (var i = 0; i < count; i++) {
      var a = rand(0, TAU), sp = rand(sMin, sMax) * SC;
      var l = rand(0.45, 1) * life;
      particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: l, maxLife: l, size: rand(0.55, 1.15) * size * SC,
        color: colors[Math.floor(Math.random() * colors.length)], drag: 2.2, grav: 80
      });
    }
    var cap = Q.particles < 0.7 ? 150 : 250;
    if (particles.length > cap) particles.splice(0, particles.length - cap);
  }

  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      var d = Math.exp(-(p.drag || 1.2) * dt);
      p.vx *= d;
      p.vy = p.vy * d + (p.grav || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function updateFloaters(dt) {
    for (var i = floaters.length - 1; i >= 0; i--) {
      var f = floaters[i];
      f.life -= dt;
      if (f.life <= 0) { floaters.splice(i, 1); continue; }
      f.y -= 46 * dt;
      f.x -= player.vx * dt * 0.15;
    }
  }

  function addFloater(x, y, text, color, size) {
    floaters.push({ x: clamp(x, 40, W - 40), y: y, text: text, color: color, size: size || 17 * SC, life: 0.85, maxLife: 0.85 });
  }

  // ---------- engine trail effects (equipped trail item) ----------
  var PRISM_COLORS = ['#ff3d86', '#35e6ff', '#ffd34d', '#55ffa9', '#9d6bff', '#ffffff'];
  function emitTrail(skin, pr, speed) {
    var tr = DATA.currentTrail();
    var style = tr && tr.style ? tr.style : 'sparks';
    var cols = tr && tr.colors ? tr.colors : skin.trail;
    var c1, c2, col;
    if (style === 'prism') {
      c1 = PRISM_COLORS[Math.floor(Math.random() * PRISM_COLORS.length)];
      c2 = PRISM_COLORS[Math.floor(Math.random() * PRISM_COLORS.length)];
      col = Math.random() < 0.5 ? c1 : c2;
    } else {
      c1 = cols[0]; c2 = cols[1];
      col = Math.random() < 0.55 ? c1 : c2;
    }
    var px = player.x, py = player.y + pr * 0.8;
    var x, y, vx, vy, life, size, drag, grav;

    if (style === 'twin') {
      var ox = pr * 0.5;
      particles.push({ x: px - ox + rand(-0.1, 0.1) * pr, y: py - pr * 0.1, vx: rand(-14, -2), vy: speed * 0.42 + rand(40, 110), life: 0.4, maxLife: 0.4, size: rand(1.7, 3.3) * SC, color: c1, drag: 1.3, grav: 0 });
      particles.push({ x: px + ox + rand(-0.1, 0.1) * pr, y: py - pr * 0.1, vx: rand(2, 14), vy: speed * 0.42 + rand(40, 110), life: 0.4, maxLife: 0.4, size: rand(1.7, 3.3) * SC, color: c2, drag: 1.3, grav: 0 });
    } else {
      if (style === 'bubbles') {
        x = px + rand(-0.45, 0.45) * pr; y = py; vx = rand(-38, 38); vy = speed * 0.2 + rand(5, 55);
        life = 0.62; size = rand(2.2, 4.8) * SC; drag = 1.9; grav = -18;
      } else if (style === 'comets') {
        x = px + rand(-0.2, 0.2) * pr; y = py + rand(0, pr * 0.3); vx = rand(-10, 10); vy = speed * 0.5 + rand(60, 150);
        life = 0.46; size = rand(2.4, 4.6) * SC; drag = 1.1; grav = 0;
      } else if (style === 'embers') {
        x = px + rand(-0.5, 0.5) * pr; y = py; vx = rand(-42, 42); vy = speed * 0.16 - rand(10, 70);
        life = 0.58; size = rand(1.4, 3.2) * SC; drag = 1.4; grav = -25;
      } else if (style === 'stars') {
        x = px + rand(-0.38, 0.38) * pr; y = py; vx = rand(-22, 22); vy = speed * 0.3 + rand(30, 110);
        life = 0.55; size = rand(2.0, 4.2) * SC; drag = 1.6; grav = 0;
      } else { // sparks / prism
        x = px + rand(-0.35, 0.35) * pr; y = py; vx = rand(-24, 24); vy = speed * 0.35 + rand(40, 120);
        life = 0.34; size = rand(1.6, 3.4) * SC; drag = 1.3; grav = 0;
      }
      particles.push({ x: x, y: y, vx: vx, vy: vy, life: life, maxLife: life, size: size, color: col, drag: drag, grav: grav });
    }
    // hard cap protects the frame budget on busy trails
    if (particles.length > 320) particles.splice(0, particles.length - 320);
  }

  // ---------- update ----------
  function update(dt, now) {
    if (state === 'paused') return;
    clock += dt;
    if (A) A.tick();

    if (state === 'menu') {
      scrollStars(dt, 30);
      updateParticles(dt);
      updateFloaters(dt);
      player.x += (W / 2 - player.x) * Math.min(1, dt * 4);
      player.y += (H * 0.8 - player.y) * Math.min(1, dt * 4);
      return;
    }

    if (state === 'over') {
      scrollStars(dt, 16);
      updateParticles(dt);
      updateFloaters(dt);
      shake *= Math.exp(-dt * 7);
      flash *= Math.exp(-dt * 6);
      if (!overShown && now >= overAt) {
        overShown = true;
        showOverlay('over');
        if (newBestFlag && A) { A.unlock(); A.newBest(); }
      }
      return;
    }

    // ---- playing ----
    time += dt;
    if (!overdrive && time >= overdriveAt) triggerOverdrive();
    if (slowLeft > 0) slowLeft = Math.max(0, slowLeft - dt);
    if (weaponLeft > 0) {
      weaponLeft -= dt;
      if (weaponLeft <= 0) {
        weaponLeft = 0;
        runWeapon = 'pulse';
        fireTimer = Math.max(fireTimer, 0.1);
        addFloater(player.x, player.y - player.r * 3.2, 'STYLE OVER', COL.cyan, 13 * SC);
        if (A) A.ui();
      }
    }
    setWeaponLabel();
    var speed = speedNow();
    scoreFloat += speed * dt * 0.018 * scoreMult * odMult();
    syncScore();
    updateHud();

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    // player steering: free 2D movement (drag anywhere, or arrow keys / WASD)
    var pr = player.r;
    if (keys.left) player.targetX -= W * 2.6 * dt;
    if (keys.right) player.targetX += W * 2.6 * dt;
    if (keys.up) player.targetY -= H * 2.6 * dt;
    if (keys.down) player.targetY += H * 2.6 * dt;
    player.targetX = clamp(player.targetX, pr + 8, W - pr - 8);
    player.targetY = clamp(player.targetY, playerTop, H - pr - 10);
    var oldX = player.x, oldY = player.y;
    var ease = 1 - Math.exp(-dt * 18);
    player.x += (player.targetX - player.x) * ease;
    player.y += (player.targetY - player.y) * ease;
    var maxStepX = W * 4.6 * dt, maxStepY = H * 4.6 * dt;
    if (player.x - oldX > maxStepX) player.x = oldX + maxStepX;
    else if (oldX - player.x > maxStepX) player.x = oldX - maxStepX;
    if (player.y - oldY > maxStepY) player.y = oldY + maxStepY;
    else if (oldY - player.y > maxStepY) player.y = oldY - maxStepY;
    player.x = clamp(player.x, pr + 8, W - pr - 8);
    player.y = clamp(player.y, playerTop, H - pr - 10);
    player.vx = lerp(player.vx, (player.x - oldX) / Math.max(dt, 0.001), 0.35);
    if (player.invuln > 0) player.invuln -= dt;

    // auto-fire: always straight up, never aimed at rocks
    if (fireTimer > 0) fireTimer -= dt;
    maybeFire();

    if (player.shield > 0 && Math.random() < 22 * Q.particles * dt) {
      var sa = rand(0, TAU);
      particles.push({
        x: player.x + Math.cos(sa) * pr * 2, y: player.y + Math.sin(sa) * pr * 2,
        vx: Math.cos(sa) * 26, vy: Math.sin(sa) * 26 + 40, life: 0.4, maxLife: 0.4,
        size: rand(1.2, 2.6) * SC, color: COL.green, drag: 1.5, grav: 0
      });
    }

    // engine trail (equipped trail effect, or the ship's own colours)
    trailAcc += dt;
    var trailStep = Q.trail, trailGuard = 0;
    var skin = DATA.currentSkin();
    while (trailAcc >= trailStep && trailGuard++ < 8) {
      trailAcc -= trailStep;
      emitTrail(skin, pr, speed);
    }
    if (trailAcc > trailStep * 3) trailAcc = 0;

    // obstacle spawning
    spawnObstacle -= dt;
    if (spawnObstacle <= 0) {
      spawnObstacle = gapNow() * rand(0.94, 1.06);
      spawnObstacleNow();
    }

    // coin spawning
    spawnCoin -= dt;
    if (spawnCoin <= 0) {
      spawnCoin = (rand(0.85, 1.45) - diff() * 0.22) * (up('coreRain') ? 0.76 : 1);
      spawnCoinNow();
    }

    // shield spawning
    spawnShield -= dt;
    if (spawnShield <= 0) {
      if (player.shield <= 0) {
        spawnShieldNow();
        spawnShield = rand(17, 26) * (up('shieldFreq') ? 0.65 : 1);
      } else {
        spawnShield = rand(4, 7);
      }
    }

    // random upgrade capsules (legacy store upgrades now drop in play)
    spawnUpgrade -= dt;
    if (spawnUpgrade <= 0) {
      spawnUpgrade = rand(9, 14);
      spawnUpgradeNow();
    }

    // shot-style pods (each pod lasts 5-7 s once collected)
    spawnWeapon -= dt;
    if (spawnWeapon <= 0) {
      spawnWeapon = rand(7, 11);
      spawnWeaponNow();
    }

    var i, e, dx, dy, dist;
    // Cores never fly to the ship: they only fall slower with Core Brake / Stasis Coil / Stasis Hull.
    var coreFall = coreFallNow();

    // bullets move first so a rock shot down this frame cannot hit the ship
    updateBullets(dt);

    // obstacles
    for (i = obstacles.length - 1; i >= 0; i--) {
      e = obstacles[i];
      if (e.flash > 0) e.flash -= dt;
      e.y += speed * dt;
      e.rot += e.spin * dt;
      if (e.y > H + e.r * 1.5 + 24) { obstacles.splice(i, 1); continue; }
      if (player.invuln > 0) continue;
      dx = player.x - e.x;
      dy = player.y - e.y;
      var rr = e.hit + pr * 0.62;
      if (dx * dx + dy * dy < rr * rr) {
        if (player.shield > 0) {
          player.shield--;
          player.invuln = up('quickShield') ? 2.0 : 1.15;
          obstacles.splice(i, 1);
          burst(e.x, e.y, 26, [COL.green, COL.cyan, COL.white], 60, 360, 0.6, 3.6);
          if (up('shockwave')) {
            var cleared = 0;
            for (var s = obstacles.length - 1; s >= 0; s--) {
              var o2 = obstacles[s];
              var ddx = o2.x - player.x, ddy = o2.y - e.y;
              var sr = pr * 5.8 + o2.r;
              if (ddx * ddx + ddy * ddy < sr * sr) {
                obstacles.splice(s, 1);
                burst(o2.x, o2.y, 14, [COL.green, COL.cyan, COL.white], 50, 280, 0.55, 3.2);
                cleared++;
              }
            }
            if (cleared > 0) addFloater(player.x, player.y - pr * 3.7, 'SHOCKWAVE', COL.green, 14 * SC);
          }
          addFloater(player.x, player.y - pr * 2.6, player.shield > 0 ? 'SHIELD ' + player.shield + '/' + shieldCap : 'SHIELD DOWN', COL.green, 15 * SC);
          shake = 10;
          flash = 0.35;
          vibe(45);
          if (A) A.shieldBreak();
        } else if (revivesLeft > 0) {
          // Second Wind / Phoenix Protocol / Second Wind Charm: survive a crash and clear the screen.
          revivesLeft--;
          revivesUsed++;
          player.invuln = 1.8;
          obstacles.length = 0;
          burst(player.x, player.y, 44, [COL.violet, COL.cyan, COL.white, COL.pink], 70, 430, 0.9, 4.4);
          addFloater(player.x, player.y - pr * 2.8, up('phoenix') ? 'PHOENIX REBIRTH' : 'SECOND WIND', COL.violet, 16 * SC);
          shake = 18;
          flash = 0.6;
          vibe([25, 40, 50]);
          if (A) A.shieldBreak();
          return;
        } else {
          crash();
          return;
        }
      }
    }

    // coins: drift straight down and are collected only when the ship actually touches them
    // (no auto-attract / magnet pull - Core Brake, Stasis Coil and Stasis Hull just slow the fall)
    for (i = coins.length - 1; i >= 0; i--) {
      e = coins[i];
      e.y += speed * coreFall * dt;
      e.phase += dt * 4.2;
      if (e.y > H + e.r + 24) { coins.splice(i, 1); continue; }
      dx = player.x - e.x;
      dy = player.y - e.y;
      dist = Math.sqrt(dx * dx + dy * dy) || 1;
      if (dist < e.r + pr * 0.88) {
        coins.splice(i, 1);
        var gem = !!e.gem;
        runCores += gem ? 3 : 1;
        combo = comboTimer > 0 ? Math.min(comboCap, combo + 1) : 1;
        comboTimer = comboWin;
        var basePts = gem ? 75 : 25 + (combo - 1) * comboStep;
        var pts = Math.round(basePts * scoreMult * odMult());
        scoreFloat += pts;
        syncScore();
        addFloater(e.x, e.y, '+' + pts + (combo > 1 ? '  x' + combo : ''), gem ? '#7ae8ff' : COL.gold, (gem ? 18 : 17) * SC);
        burst(e.x, e.y, gem ? 18 : 12, gem ? ['#7ae8ff', COL.gold, COL.white, COL.violet] : [COL.gold, '#fff3b0', COL.white], 40, 240, 0.45, gem ? 3.2 : 2.8);
        if (A) A.pickup(combo - 1);
      }
    }

    // shield pickups
    for (i = shieldItems.length - 1; i >= 0; i--) {
      e = shieldItems[i];
      e.y += speed * dt;
      e.phase += dt * 2.6;
      if (e.y > H + e.r + 24) { shieldItems.splice(i, 1); continue; }
      dx = player.x - e.x;
      dy = player.y - e.y;
      if (dx * dx + dy * dy < (e.r + pr) * (e.r + pr)) {
        shieldItems.splice(i, 1);
        player.shield = shieldCap;
        addFloater(e.x, e.y, shieldCap > 1 ? 'SHIELD x' + shieldCap : 'SHIELD UP', COL.green, 17 * SC);
        burst(e.x, e.y, 20, [COL.green, COL.cyan, COL.white], 50, 280, 0.6, 3.2);
        vibe(25);
        if (A) A.shield();
      }
    }

    // random upgrade capsules
    for (i = upgradeItems.length - 1; i >= 0; i--) {
      e = upgradeItems[i];
      e.y += speed * dt;
      e.phase += dt * 2.2;
      if (e.y > H + e.r + 24) { upgradeItems.splice(i, 1); continue; }
      dx = player.x - e.x;
      dy = player.y - e.y;
      if (dx * dx + dy * dy < (e.r + pr) * (e.r + pr)) {
        upgradeItems.splice(i, 1);
        pickUpgrade(e.upId, e.x, e.y);
      }
    }

    // shot-style pods
    for (i = weaponItems.length - 1; i >= 0; i--) {
      e = weaponItems[i];
      e.y += speed * dt;
      e.phase += dt * 2.6;
      if (e.y > H + e.r + 24) { weaponItems.splice(i, 1); continue; }
      dx = player.x - e.x;
      dy = player.y - e.y;
      if (dx * dx + dy * dy < (e.r + pr) * (e.r + pr)) {
        weaponItems.splice(i, 1);
        pickWeapon(e.style, e.x, e.y);
      }
    }

    updateHud();
    updateParticles(dt);
    updateFloaters(dt);
    shake *= Math.exp(-dt * 8);
    flash *= Math.exp(-dt * 7);
  }

  // ---------- render ----------
  function drawStars() {
    var streak = state === 'playing' ? clamp(speedNow() / 520, 0, 1.4) : 0;
    if (streak > 0.05) {
      // streaking mode: one batched stroke per star colour
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.4 + streak * 0.5;
      for (var c = 0; c < STAR_COLORS.length; c++) {
        ctx.strokeStyle = STAR_COLORS[c];
        ctx.beginPath();
        for (var i = 0; i < stars.length; i++) {
          var s = stars[i];
          if (s.c !== c) continue;
          var len = 2 + s.z * 22 * streak;
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(s.x, s.y - len);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return;
    }
    for (var j = 0; j < stars.length; j++) {
      var st = stars[j];
      ctx.globalAlpha = 0.3 + st.z * 0.65;
      ctx.fillStyle = STAR_COLORS[st.c];
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Tier ring colours: 1 white, 2 pink, 3 gold, 4 violet, 5 cyan, 6 ember red.
  function rockTierColor(hp) {
    if (hp >= 6) return '#ff6a3d';
    if (hp === 5) return COL.cyan;
    if (hp === 4) return COL.violet;
    if (hp === 3) return COL.gold;
    if (hp === 2) return COL.pink;
    return '#ffffff';
  }

  function drawObstacles() {
    var pool = getObstaclePool();
    for (var i = 0; i < obstacles.length; i++) {
      var o = obstacles[i];
      var k = o.r / OB_BASE_R;
      var half = OB_OFF * k;
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      ctx.drawImage(pool[o.kind], -half, -half, half * 2, half * 2);
      ctx.restore();
      if (o.flash > 0) {
        var gs = o.r * 2.1;
        ctx.save();
        ctx.globalAlpha = clamp(o.flash / 0.14, 0, 1) * 0.55;
        ctx.drawImage(glowSprite('#ffffff'), o.x - gs, o.y - gs, gs * 2, gs * 2);
        ctx.restore();
      }
      // lives badge on every rock; ring colour shows the rock type/toughness
      var tier = rockTierColor(o.hp);
      if (o.hp >= 3) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = tier;
        ctx.lineWidth = o.hp >= 6 ? 3.4 : 2.4;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r * 0.98, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }
      var br = clamp(o.r * 0.42, 9.5, 15);
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.beginPath();
      ctx.arc(0, 0, br, 0, TAU);
      ctx.fillStyle = 'rgba(8, 4, 20, 0.88)';
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = tier;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 ' + Math.round(br * 1.3) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(o.hp), 0, 1);
      ctx.restore();
    }
  }

  function drawCoins() {
    for (var i = 0; i < coins.length; i++) {
      var c = coins[i];
      var sx = 0.55 + 0.45 * Math.abs(Math.cos(c.phase));
      var k = 1 + Math.sin(c.phase * 2) * 0.06;
      var spr = c.gem ? gemSprite(c.r) : coinSprite(c.r);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(sx * k, k);
      if (c.gem) ctx.rotate(Math.sin(c.phase) * 0.25);
      ctx.drawImage(spr.canvas, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
      ctx.restore();
    }
  }

  function drawShieldItems() {
    for (var i = 0; i < shieldItems.length; i++) {
      var s = shieldItems[i];
      var k = 1 + Math.sin(s.phase * 2) * 0.07;
      var spr = shieldItemSprite(s.r);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.phase);
      ctx.scale(k, k);
      ctx.drawImage(spr.canvas, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
      ctx.restore();
    }
  }

  function drawUpgradeItems() {
    for (var i = 0; i < upgradeItems.length; i++) {
      var u = upgradeItems[i];
      var k = 1 + Math.sin(u.phase * 2.4) * 0.08;
      var spr = upgradeCapsuleSprite(u.r);
      ctx.save();
      ctx.translate(u.x, u.y);
      ctx.rotate(Math.sin(u.phase) * 0.25);
      ctx.scale(k, k);
      ctx.drawImage(spr.canvas, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
      ctx.restore();
    }
  }

  function drawWeaponItems() {
    for (var i = 0; i < weaponItems.length; i++) {
      var it = weaponItems[i];
      var k = 1 + Math.sin(it.phase * 2.4) * 0.08;
      var spr = weaponPodSprite(it.style, it.r);
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(Math.sin(it.phase) * 0.22);
      ctx.scale(k, k);
      ctx.drawImage(spr.canvas, -spr.half, -spr.half, spr.half * 2, spr.half * 2);
      ctx.restore();
    }
  }

  function drawBullets() {
    if (!bullets.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < bullets.length; i++) {
      var b = bullets[i];
      var ang = Math.atan2(b.vy, b.vx) + Math.PI / 2; // local -y points along velocity
      var r = b.r;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(ang);
      var gs = r * 4.2;
      ctx.globalAlpha = 0.9;
      ctx.drawImage(glowSprite(b.color), -gs, -gs, gs * 2, gs * 2);
      ctx.globalAlpha = 1;
      if (b.kind === 'rail') {
        var grd = ctx.createLinearGradient(0, r * 4.4, 0, -r * 2.6);
        grd.addColorStop(0, 'rgba(255,211,77,0)');
        grd.addColorStop(0.45, b.color);
        grd.addColorStop(1, '#fff3c2');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.ellipse(0, r * 0.6, r * 0.62, r * 4.4, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -r * 0.4, r * 0.55, 0, TAU);
        ctx.fill();
      } else if (b.kind === 'spread') {
        ctx.fillStyle = '#fff6cc';
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.78, r * 1.45, 0, 0, TAU);
        ctx.fill();
      } else {
        // pulse + twin bolts
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.3, r * 0.56, r * 1.8, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = b.color;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.95, r * 2.3, 0, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function drawPlayer() {
    var p = player, r = p.r;
    var isMenu = state === 'menu';
    var bob = isMenu ? Math.sin(clock * 2.2) * 5 : 0;
    var px = p.x, py = (isMenu ? H * 0.91 : p.y) + bob;
    var skin = DATA.currentSkin();
    var spr = shipSprite(skin, r);
    var flick = 0.86 + 0.14 * Math.sin(clock * 34) + Math.random() * 0.06;

    ctx.save();
    ctx.translate(px, py);
    // engine flame (pre-rendered, additive)
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(spr.flame, -spr.flameW / 2, 0, spr.flameW, spr.flameH * flick);
    ctx.globalCompositeOperation = 'source-over';
    // hull
    ctx.rotate(clamp(p.vx / 2600, -0.45, 0.45));
    if (p.invuln > 0) ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(clock * 28));
    ctx.drawImage(spr.canvas, -spr.ox, -spr.oy, spr.w, spr.h);
    ctx.restore();

    // shield bubbles (one pre-rendered ring per shield charge; stacked rings for Aegis Core)
    for (var si = 0; si < p.shield; si++) {
      var bub = shieldBubbleSprite(r);
      var pulse = 1 + Math.sin(clock * 5 + si * 1.7) * 0.035 + si * 0.17;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(clock * (si ? -0.8 : 1.1) + si * 0.6);
      ctx.scale(pulse, pulse);
      ctx.drawImage(bub.canvas, -bub.half, -bub.half, bub.half * 2, bub.half * 2);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = si ? COL.cyan : COL.green;
      ctx.beginPath();
      ctx.arc(px, py, bub.r * pulse, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawParticles() {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = clamp(p.life / p.maxLife, 0, 1);
      var s = p.size * (1.5 + 2.1 * a);
      ctx.globalAlpha = a * 0.85;
      ctx.drawImage(glowSprite(p.color), p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.restore();
  }

  function drawFloaters() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(5, 8, 20, 0.85)';
    for (var i = 0; i < floaters.length; i++) {
      var f = floaters[i];
      var a = clamp(f.life / f.maxLife, 0, 1);
      ctx.globalAlpha = Math.min(1, a * 1.8);
      ctx.font = '900 ' + Math.round(f.size) + 'px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
      var half = ctx.measureText(f.text).width / 2 + 8;
      var x = half * 2 >= W ? W / 2 : clamp(f.x, half, W - half);
      ctx.strokeText(f.text, x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, x, f.y);
    }
    ctx.restore();
  }

  function render() {
    if (bgArenaId !== DATA.profile.arena) buildBackground();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    if (bgCanvas.width > 1) ctx.drawImage(bgCanvas, 0, 0, W, H);
    else { ctx.fillStyle = '#070b1a'; ctx.fillRect(0, 0, W, H); }

    ctx.save();
    if (DATA.settings.shake && shake > 0.3) {
      ctx.translate((Math.random() * 2 - 1) * shake, (Math.random() * 2 - 1) * shake);
    }
    drawStars();
    drawShieldItems();
    drawUpgradeItems();
    drawWeaponItems();
    drawCoins();
    drawObstacles();
    if (player.alive) drawPlayer();
    drawBullets();
    drawParticles();
    drawFloaters();
    ctx.restore();

    if (flash > 0.01) {
      var fAmt = DATA.settings.reducedFlash ? flash * 0.28 : flash;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + (fAmt * 0.32).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
  }

  // ---------- main loop ----------
  function frame(now) {
    var rawDt = (now - lastT) / 1000;
    lastT = now;
    if (!(rawDt > 0)) rawDt = 1 / 60;
    if (state === 'playing') monitorPerf(rawDt);
    else { perfAccum = 0; perfFrames = 0; }
    if (state === 'playing') {
      if (rawDt < 0.25) { fpsAccum += rawDt; fpsFrames++; }
      if (fpsAccum >= 0.4) {
        lastFps = Math.round(fpsFrames / fpsAccum);
        fpsAccum = 0; fpsFrames = 0;
        setFpsLabel(lastFps + ' FPS');
      }
    } else { fpsAccum = 0; fpsFrames = 0; }
    var dt = rawDt > 1 / 30 ? 1 / 30 : rawDt;
    update(dt, now);
    render();
    requestAnimationFrame(frame);
  }

  // ---------- input ----------
  function pointerX(e) {
    return e.clientX - canvasRect.left;
  }

  function pointerY(e) {
    return e.clientY - canvasRect.top;
  }

  // Drag anywhere on the play field: the ship flies to the finger in both axes.
  function steerTo(e) {
    player.targetX = clamp(pointerX(e), player.r + 8, W - player.r - 8);
    player.targetY = clamp(pointerY(e), playerTop, H - player.r - 10);
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (state !== 'playing') return;
    if (pointerId !== null && pointerId !== e.pointerId) return;
    pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    steerTo(e);
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', function (e) {
    if (state !== 'playing' || e.pointerId !== pointerId) return;
    steerTo(e);
    e.preventDefault();
  });

  function releasePointer(e) {
    if (pointerId !== null && e.pointerId === pointerId) pointerId = null;
  }
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('lostpointercapture', releasePointer);

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      keys.left = true;
      if (state === 'playing') e.preventDefault();
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      keys.right = true;
      if (state === 'playing') e.preventDefault();
    } else if (k === 'ArrowUp' || k === 'w' || k === 'W') {
      keys.up = true;
      if (state === 'playing') e.preventDefault();
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      keys.down = true;
      if (state === 'playing') e.preventDefault();
    } else if (k === ' ' || k === 'Enter') {
      if (state === 'menu' && uiScreen === 'menu') { startGame(); e.preventDefault(); }
      else if (state === 'over' && overShown && uiScreen === 'over') { startGame(); e.preventDefault(); }
      else if (state === 'paused' && uiScreen === 'pause') { resumeGame(); e.preventDefault(); }
    } else if (k === 'p' || k === 'P' || k === 'Escape') {
      if (state === 'playing') { pauseGame(); e.preventDefault(); }
      else if (state === 'paused') {
        if (uiScreen === 'settings') closeSubScreen(); else resumeGame();
        e.preventDefault();
      } else if (state === 'menu' && (uiScreen === 'store' || uiScreen === 'settings')) {
        closeSubScreen(); e.preventDefault();
      }
    }
  });

  window.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') keys.left = false;
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') keys.right = false;
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') keys.up = false;
    else if (k === 'ArrowDown' || k === 's' || k === 'S') keys.down = false;
  });

  function bind(id, fn) {
    var el = $(id);
    if (!el) return;
    el.addEventListener('click', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      fn();
    });
  }

  bind('btnPlay', startGame);
  bind('btnPause', pauseGame);
  bind('btnResume', resumeGame);
  bind('btnRestart', startGame);
  bind('btnQuit', quitToMenu);
  bind('btnAgain', startGame);
  bind('btnHome', quitToMenu);
  bind('btnMute', toggleMute);
  bind('btnStore', openStore);
  bind('btnSettings', openSettings);
  bind('btnSettingsPause', openSettings);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing' && DATA.settings.autoPause) pauseGame();
  });
  window.addEventListener('blur', function () {
    if (state === 'playing' && DATA.settings.autoPause) pauseGame();
  });
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  // ---------- public hooks for ui.js (store / settings) ----------
  window.NeonGame = {
    applyAudio: applyAudio,
    applySettings: applySettings,
    applyHud: applyHud,
    applyQuality: function () { perfStep = 0; computeQuality(); resize(); },
    refreshProfile: function () {
      syncBestLabels();
      syncCredits();
      syncTitle();
      if (bgArenaId !== DATA.profile.arena) buildBackground();
    },
    previewShip: previewShip,
    closeSub: closeSubScreen,
    playUiSound: function () { if (A) { A.unlock(); A.ui(); } },
    _state: function () {
      return {
        state: state, ui: uiScreen, shield: player.shield, shieldCap: shieldCap, invuln: player.invuln,
        revives: revivesLeft, score: score, cores: runCores, dpr: DPR, quality: DATA.settings.quality,
        best: best, credits: DATA.profile.coins, skin: DATA.profile.skin, trail: DATA.profile.trail,
        arena: DATA.profile.arena, title: DATA.profile.title, combo: combo, comboWin: comboWin,
        comboCap: comboCap, comboStep: comboStep, scoreMult: scoreMult, creditMult: creditMult,
        coreCredit: coreCredit, gemChance: gemChance, boostGem: boostGem, activeBoosts: Object.keys(activeBoosts),
        armed: Object.keys(DATA.profile.armed), owned: DATA.ownedCount(), total: DATA.totalItems(),
        particles: particles.length, obstacles: obstacles.length, time: time,
        fps: lastFps, fpsText: hudFpsText, coins: runCores, hudCoins: elHudCoins ? elHudCoins.textContent : '',
        hudCredits: elHudCredits ? elHudCredits.textContent : '', bullets: bullets.length, capsules: upgradeItems.length,
        runUpgrades: Object.keys(runUpgrades), rockLives: obstacles.map(function (o) { return o.hp; }), kills: runKills,
        rockInfo: obstacles.map(function (o) { return { x: Math.round(o.x), y: Math.round(o.y), r: Math.round(o.r), hp: o.hp, maxHp: o.maxHp }; }),
        coinInfo: coins.map(function (c) { return { x: Math.round(c.x), y: Math.round(c.y), r: Math.round(c.r), gem: !!c.gem }; }),
        baseSpeed: Math.round(baseSpeed() * 1000) / 1000, speedPx: Math.round(speedNow()), coreFall: coreFallNow(),
        capsuleInfo: upgradeItems.map(function (u) { return { x: Math.round(u.x), y: Math.round(u.y), r: Math.round(u.r), id: u.upId }; }),
        weaponPods: weaponItems.length, weaponInfo: weaponItems.map(function (w) { return { x: Math.round(w.x), y: Math.round(w.y), r: Math.round(w.r), style: w.style }; }),
        hudWeapon: elHudWeapon ? elHudWeapon.textContent : '', weapon: runWeapon, weaponLeft: Math.round(weaponLeft * 100) / 100, slowLeft: slowLeft,
        overdrive: overdrive, overdriveAt: overdriveAt, bestTime: bestTime, hudTime: elHudTime ? elHudTime.textContent : '',
        playerX: Math.round(player.x), playerY: Math.round(player.y), targetY: Math.round(player.targetY), playerTop: Math.round(playerTop),
        bulletKinds: bullets.map(function (b) { return b.kind; }),
        bulletInfo: bullets.map(function (b) { return { kind: b.kind, x: Math.round(b.x), y: Math.round(b.y), vx: Math.round(b.vx), vy: Math.round(b.vy) }; }),
        showFps: DATA.settings.showFps, showCoins: DATA.settings.showCoins, reducedFlash: DATA.settings.reducedFlash, autoPause: DATA.settings.autoPause
      };
    }
  };

  // ---------- boot ----------
  (function boot() {
    best = DATA.profile.best;
    if (A) A.muted = DATA.settings.muted;
    applyAudio();
    applyHud();
    computeQuality();
    resize();
    syncTitle();
    player.x = W / 2;
    player.targetX = W / 2;
    syncBestLabels();
    syncCredits();
    setBodyState('menu');
    showOverlay('menu');
    lastT = performance.now();
    requestAnimationFrame(frame);
  })();
})();
