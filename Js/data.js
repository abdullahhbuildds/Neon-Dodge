/* Neon Dodge - persistent profile, store catalog (80 items + legacy upgrades/titles) and settings. No dependencies. */
(function () {
  'use strict';

  var PREFIX = 'neondodge.';

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(val)); } catch (e) {}
  }
  function legacy(key) {
    try { return localStorage.getItem(PREFIX + key); } catch (e) { return null; }
  }
  function vol(n, d) {
    n = Number(n);
    return isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : d;
  }

  /* ---------- catalog helpers ---------- */
  function skin(id, name, desc, price, shape, hull, stroke, glow, flame, trail, cockpit) {
    return { id: id, name: name, desc: desc, price: price, shape: shape, hull: hull, stroke: stroke, glow: glow, flame: flame, trail: trail, cockpit: cockpit };
  }
  function trail(id, name, desc, price, style, colors) {
    return { id: id, name: name, desc: desc, price: price, style: style, colors: colors };
  }
  function arena(id, name, desc, price, bg, blobs, grid, vignette, stars) {
    return { id: id, name: name, desc: desc, price: price, bg: bg, blobs: blobs, grid: grid, vignette: vignette, stars: stars };
  }
  function upgrade(id, name, desc, price, icon, cls) {
    return { id: id, name: name, desc: desc, price: price, icon: icon, cls: cls };
  }
  function boost(id, name, desc, price, icon, cls) {
    return { id: id, name: name, desc: desc, price: price, icon: icon, cls: cls };
  }
  function title(id, name, desc, price, color) {
    return { id: id, name: name, desc: desc, price: price, color: color };
  }
  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function fl(c1, c2, c3) {
    return ['rgba(' + c1 + ',' + c2 + ',' + c3 + ',0.96)', 'rgba(' + c1 + ',' + c2 + ',' + c3 + ',0.6)', 'rgba(' + c1 + ',' + c2 + ',' + c3 + ',0)'];
  }

  /* =====================================================================
     SHIPS - 28 hulls across 6 silhouettes (interceptor, dart, manta,
     arrow, beetle, star). Purely cosmetic; buying one auto-equips it.
     ===================================================================== */
  var SKINS = [
    skin('striker', 'Striker', 'The original cyan interceptor.', 0, 'interceptor',
      ['#f4ffff', '#74ebff', '#3b62ff'], '#ffffff', '#35e6ff',
      ['rgba(190,250,255,0.95)', 'rgba(53,230,255,0.6)', 'rgba(157,107,255,0)'], ['#35e6ff', '#ffffff'], '#07173d'),
    skin('ember', 'Ember', 'Forged in a dying star.', 1000, 'dart',
      ['#fff1e6', '#ff9a6b', '#ff2d7a'], '#ffe9dd', '#ff6b81',
      ['rgba(255,236,205,0.95)', 'rgba(255,120,90,0.62)', 'rgba(255,45,122,0)'], ['#ff8a5c', '#ffe9dd'], '#2a0816'),
    skin('venom', 'Venom', 'Acid-green speed demon.', 1500, 'manta',
      ['#f2fff4', '#7dffa8', '#14b87a'], '#f2fff4', '#55ffa9',
      ['rgba(230,255,235,0.95)', 'rgba(85,255,169,0.58)', 'rgba(20,160,110,0)'], ['#55ffa9', '#eafff0'], '#06251a'),
    skin('solar', 'Solar', 'A sliver of pure sunlight.', 2000, 'star',
      ['#fffbe6', '#ffd34d', '#ff8a1f'], '#fffbe6', '#ffd34d',
      ['rgba(255,250,220,0.95)', 'rgba(255,200,70,0.62)', 'rgba(255,110,30,0)'], ['#ffd34d', '#fff6cc'], '#2b1a05'),
    skin('phantom', 'Phantom', 'Violet stealth prototype.', 2500, 'arrow',
      ['#f6f0ff', '#c4a3ff', '#7b3dff'], '#f6f0ff', '#b18cff',
      ['rgba(240,235,255,0.95)', 'rgba(177,140,255,0.62)', 'rgba(255,61,134,0)'], ['#b18cff', '#ffd6f0'], '#12062e'),
    skin('glacier', 'Glacier', 'Carved from ancient ice.', 3000, 'interceptor',
      ['#f4fbff', '#9be8ff', '#2b6bff'], '#f4fbff', '#8be9ff',
      ['rgba(225,248,255,0.95)', 'rgba(139,233,255,0.6)', 'rgba(43,107,255,0)'], ['#8be9ff', '#ffffff'], '#061a33'),
    skin('wasp', 'Wasp', 'Stings first, never asks.', 3500, 'dart',
      ['#fffbe0', '#ffe14d', '#ff9f1a'], '#2a1f00', '#ffe14d',
      ['rgba(255,250,210,0.95)', 'rgba(255,225,77,0.6)', 'rgba(255,120,0,0)'], ['#ffe14d', '#fff6b0'], '#140f00'),
    skin('bubblegum', 'Bubblegum', 'Sweet, sticky and absurdly fast.', 4000, 'beetle',
      ['#fff0f8', '#ff9ed2', '#ff4fa3'], '#fff0f8', '#ff7ebf',
      ['rgba(255,240,248,0.95)', 'rgba(255,126,191,0.6)', 'rgba(255,79,163,0)'], ['#ff7ebf', '#ffe1f1'], '#3a0a24'),
    skin('toxic', 'Toxic', 'Hazard-striped and radioactive.', 4500, 'manta',
      ['#f6ffe0', '#c8ff4d', '#2bd64d'], '#f6ffe0', '#a6ff3b',
      ['rgba(245,255,220,0.95)', 'rgba(166,255,59,0.6)', 'rgba(43,214,77,0)'], ['#a6ff3b', '#f6ffe0'], '#102400'),
    skin('cobalt', 'Cobalt', 'Deep-blue ion cutter.', 5000, 'arrow',
      ['#eef4ff', '#6f9bff', '#1f3dff'], '#eef4ff', '#5c8dff',
      ['rgba(230,240,255,0.95)', 'rgba(92,141,255,0.62)', 'rgba(31,61,255,0)'], ['#5c8dff', '#cfe0ff'], '#050d33'),
    skin('magenta', 'Magenta', 'Loud, proud and impossible to miss.', 5500, 'star',
      ['#fff0f6', '#ff6bb5', '#c41fff'], '#fff0f6', '#ff3dc8',
      ['rgba(255,235,248,0.95)', 'rgba(255,61,200,0.6)', 'rgba(196,31,255,0)'], ['#ff3dc8', '#ffd6f2'], '#2a0426'),
    skin('magma', 'Magma', 'Cooled lava over a molten core.', 6000, 'interceptor',
      ['#fff0e0', '#ff7a3b', '#b3121f'], '#fff0e0', '#ff5a2b',
      ['rgba(255,240,220,0.95)', 'rgba(255,110,50,0.65)', 'rgba(179,18,31,0)'], ['#ff7a3b', '#ffe0c2'], '#240406'),
    skin('frostbite', 'Frostbite', 'Zero-kelvin interceptor.', 6500, 'dart',
      ['#ffffff', '#b3f0ff', '#3d7dff'], '#ffffff', '#7ddcff',
      ['rgba(235,250,255,0.95)', 'rgba(125,220,255,0.6)', 'rgba(61,125,255,0)'], ['#7ddcff', '#ffffff'], '#06152e'),
    skin('wraith', 'Wraith', 'A ghost that leaves a violet wake.', 7000, 'manta',
      ['#f2f0ff', '#a8a0d6', '#4a3d8a'], '#f2f0ff', '#9d8cff',
      ['rgba(235,232,255,0.9)', 'rgba(157,140,255,0.55)', 'rgba(74,61,138,0)'], ['#9d8cff', '#e6e0ff'], '#0c0a20'),
    skin('zephyr', 'Zephyr', 'A silver gust with a cyan edge.', 7500, 'dart',
      ['#ffffff', '#cfefff', '#4da3ff'], '#ffffff', '#9fdcff',
      ['rgba(240,252,255,0.95)', 'rgba(159,220,255,0.62)', 'rgba(77,163,255,0)'], ['#9fdcff', '#ffffff'], '#0a1a2e'),
    skin('prism', 'Prism', 'Bends light into every colour at once.', 8000, 'star',
      ['#eaffff', '#ffb3f0', '#6b5cff'], '#ffffff', '#ff7ae0',
      ['rgba(230,250,255,0.95)', 'rgba(255,122,224,0.6)', 'rgba(107,92,255,0)'], ['#ff7ae0', '#7ae8ff'], '#120a33'),
    skin('voidwalker', 'Voidwalker', 'Steps between shadows.', 8500, 'arrow',
      ['#b9a8ff', '#4d2bd6', '#160a3d'], '#d8ccff', '#8a5cff',
      ['rgba(220,210,255,0.95)', 'rgba(138,92,255,0.62)', 'rgba(22,10,61,0)'], ['#8a5cff', '#c8b3ff'], '#05020f'),
    skin('chrono', 'Chrono', 'Arrives slightly before it leaves.', 9000, 'beetle',
      ['#f2fffb', '#4de8d0', '#0b8a9e'], '#fff3c2', '#4de8d0',
      ['rgba(225,255,248,0.95)', 'rgba(77,232,208,0.6)', 'rgba(255,211,77,0)'], ['#4de8d0', '#fff3c2'], '#03211f'),
    skin('rosequartz', 'Rose Quartz', 'Soft crystal armour, sharp reflexes.', 9500, 'beetle',
      ['#fff5fa', '#ffa8cf', '#b86bff'], '#fff5fa', '#ff8fc4',
      ['rgba(255,244,250,0.95)', 'rgba(255,143,196,0.62)', 'rgba(184,107,255,0)'], ['#ff8fc4', '#e0c8ff'], '#2b0a2a'),
    skin('supernova', 'Supernova', 'The last bright thing you see.', 10000, 'interceptor',
      ['#ffffff', '#ffd86b', '#ff4f8b'], '#ffffff', '#ffb84d',
      ['rgba(255,250,230,0.95)', 'rgba(255,184,77,0.64)', 'rgba(255,79,139,0)'], ['#ffd86b', '#ff7aa8'], '#2a0a1a'),
    skin('bloodmoon', 'Bloodmoon', 'Rises only when the run gets deadly.', 11000, 'manta',
      ['#ffd6d6', '#ff3b4e', '#6b0012'], '#ffe6e6', '#ff2d4d',
      ['rgba(255,225,225,0.95)', 'rgba(255,45,77,0.64)', 'rgba(107,0,18,0)'], ['#ff2d4d', '#ff9daa'], '#1a0005'),
    skin('seraph', 'Neon Angel', 'Wings of light, halo of static.', 12000, 'star',
      ['#ffffff', '#d6f6ff', '#7ac8ff'], '#ffffff', '#d6f6ff',
      ['rgba(255,255,255,0.95)', 'rgba(214,246,255,0.62)', 'rgba(255,211,77,0)'], ['#d6f6ff', '#ffd34d'], '#0a2033'),
    skin('quasar', 'Quasar', 'A jet of electric blue plasma.', 13000, 'arrow',
      ['#e8f0ff', '#6b8cff', '#7b2dff'], '#e8f0ff', '#6b8cff',
      ['rgba(230,240,255,0.95)', 'rgba(107,140,255,0.62)', 'rgba(123,45,255,0)'], ['#6b8cff', '#c8a8ff'], '#080a33'),
    skin('abyss', 'Abyss', 'Something luminous from the deep dark.', 14000, 'arrow',
      ['#dffcff', '#35d6c8', '#0a3d6b'], '#dffcff', '#35d6c8',
      ['rgba(224,252,255,0.95)', 'rgba(53,214,200,0.62)', 'rgba(10,61,107,0)'], ['#35d6c8', '#dffcff'], '#031a26'),
    skin('dragonfire', 'Dragonfire', 'Breathes gold and green flame.', 15000, 'interceptor',
      ['#fff3d6', '#ffb347', '#1fbf6b'], '#fff3d6', '#ffb347',
      ['rgba(255,245,215,0.95)', 'rgba(255,170,50,0.65)', 'rgba(31,191,107,0)'], ['#ffb347', '#5fffa0'], '#10240f'),
    skin('celestial', 'Celestial', 'Stitched together from starlight.', 16000, 'manta',
      ['#ffffff', '#ffe9a8', '#b17cff'], '#ffffff', '#ffe9a8',
      ['rgba(255,252,235,0.95)', 'rgba(255,233,168,0.64)', 'rgba(177,124,255,0)'], ['#ffe9a8', '#d6b3ff'], '#1f1233'),
    skin('eventhorizon', 'Event Horizon', 'Nothing escapes its pull.', 18000, 'beetle',
      ['#ffcf6b', '#3a1f6b', '#05030d'], '#ffd98a', '#ff9d3b',
      ['rgba(255,225,170,0.95)', 'rgba(255,157,59,0.64)', 'rgba(58,31,107,0)'], ['#ff9d3b', '#b17cff'], '#020108'),
    skin('zenith', 'Zenith', 'The highest point of the sky, weaponised.', 20000, 'interceptor',
      ['#ffffff', '#ffe58a', '#ff5a3c'], '#ffffff', '#ffb347',
      ['rgba(255,252,235,0.95)', 'rgba(255,179,71,0.64)', 'rgba(255,90,60,0)'], ['#ffb347', '#ffe58a'], '#2a0e08')
  ];
  /* =====================================================================
     TRAILS - 24 engine effects. Equip one to override the ship's wake.
     styles: sparks | bubbles | comets | embers | twin | stars | prism
     ===================================================================== */
  var TRAILS = [
    trail('standard', 'Standard Wake', "Your ship's own engine glow.", 0, 'sparks', null),
    trail('ember', 'Ember Wake', 'Warm sparks that drift and fade.', 1000, 'embers', ['#ff8a5c', '#ffd34d']),
    trail('frost', 'Frost Wake', 'Crisp sub-zero sparkle.', 1250, 'sparks', ['#8be9ff', '#ffffff']),
    trail('toxic', 'Acid Wake', 'Slow green bubbles that cling to the hull.', 1500, 'bubbles', ['#55ffa9', '#c8ff6b']),
    trail('violet', 'Violet Wake', 'Classic neon-violet sparks.', 1750, 'sparks', ['#b18cff', '#ff9de2']),
    trail('bubblegum', 'Bubble Trail', 'A stream of pink candy bubbles.', 2000, 'bubbles', ['#ff7eb6', '#ffd1e8']),
    trail('solar', 'Solar Flare', 'Long golden comet tails.', 2250, 'comets', ['#ffd34d', '#ff7a1f']),
    trail('comet', 'Comet Tail', 'A clean ice-blue comet streak.', 2500, 'comets', ['#7cc8ff', '#ffffff']),
    trail('aqua', 'Aqua Bubbles', 'Rising cyan droplets.', 2750, 'bubbles', ['#35e6ff', '#7dffea']),
    trail('twin', 'Twin Ion', 'Two ion streams, one for each engine.', 3000, 'twin', ['#35e6ff', '#9d6bff']),
    trail('prism', 'Prism Dust', 'Every particle a different colour.', 3250, 'prism', ['#ff3d86', '#35e6ff']),
    trail('stardust', 'Stardust', 'Glittering motes of gold.', 3500, 'stars', ['#fff3b0', '#ffd34d']),
    trail('rose', 'Rose Comet', 'A soft pink comet trail.', 3750, 'comets', ['#ff3d86', '#ff9ec4']),
    trail('matrix', 'Circuit Wake', 'Green code-sparks trailing the ship.', 4000, 'sparks', ['#55ffa9', '#0bffb0']),
    trail('goldtwin', 'Golden Twin', 'Two streams of molten gold.', 4250, 'twin', ['#ffd34d', '#fff3b0']),
    trail('cryo', 'Cryo Bubbles', 'Frozen vapour in every colour of ice.', 4500, 'bubbles', ['#9be8ff', '#e6f2ff']),
    trail('inferno', 'Inferno', 'Rising embers from a burning engine.', 4750, 'embers', ['#ff3d2e', '#ffb03b']),
    trail('aurora', 'Aurora Veil', 'Green and violet light braided together.', 5000, 'twin', ['#55ffa9', '#9d6bff']),
    trail('starfall', 'Starfall', 'A meteor shower follows you down.', 5250, 'stars', ['#ff9de2', '#8be9ff']),
    trail('nebulawake', 'Nebula Wake', 'Violet and cyan stardust in your wake.', 5500, 'prism', ['#9d6bff', '#35e6ff']),
    trail('sakura', 'Sakura Storm', 'Drifting petals of pink starlight.', 5750, 'stars', ['#ff9ec4', '#ffffff']),
    trail('emerald', 'Emerald Comets', 'Bright green comet tails.', 6000, 'comets', ['#55ffa9', '#d6ffe6']),
    trail('singularity', 'Singularity', 'Light itself bends behind you.', 6500, 'prism', ['#ff3d86', '#9d6bff']),
    trail('trailoverdrive', 'Overdrive Wake', 'Twin engines burning pink and gold.', 7000, 'twin', ['#ff3d86', '#ffd34d'])
  ];

  /* =====================================================================
     ARENAS - 14 background themes (pre-rendered once per resize).
     ===================================================================== */
  var ARENAS = [
    arena('void', 'Void Sector', 'The original deep-space backdrop.', 0,
      ['#050916', '#0a1230', '#160d33'],
      [['#5b2bd6', 0.3], ['#0b7fa8', 0.2], ['#a0246b', 0.2]],
      'rgba(120,170,255,0.055)', 0.55, ['#e6f2ff', '#9be8ff', '#ffc7e0']),
    arena('emberfall', 'Emberfall', 'A sky raining rust and fire.', 1000,
      ['#160707', '#2b0a0c', '#421008'],
      [['#ff5a1f', 0.28], ['#ffb03b', 0.16], ['#8a1200', 0.32]],
      'rgba(255,150,110,0.055)', 0.55, ['#fff1d6', '#ffc38a', '#ff8d6b']),
    arena('toxic', 'Toxic Zone', 'Warm acid fog over a dead world.', 1250,
      ['#04120d', '#072018', '#0b2e1c'],
      [['#12d67a', 0.26], ['#a6ff3b', 0.16], ['#065f46', 0.34]],
      'rgba(120,255,180,0.05)', 0.55, ['#eafff0', '#9dffc8', '#d8ff7a']),
    arena('solaris', 'Solaris', 'Too close to a golden giant.', 1500,
      ['#1a0f03', '#2e1a05', '#3d2206'],
      [['#ffb300', 0.3], ['#ff6a00', 0.2], ['#ffd34d', 0.16]],
      'rgba(255,210,130,0.05)', 0.58, ['#fff6d8', '#ffd34d', '#ffb37a']),
    arena('orchid', 'Orchid Nebula', 'A violet bloom of ionised gas.', 1750,
      ['#12051c', '#220a37', '#35104d'],
      [['#c44dff', 0.28], ['#ff3d86', 0.2], ['#5b2bd6', 0.26]],
      'rgba(230,170,255,0.05)', 0.55, ['#ffe6ff', '#ffb3e6', '#c8b3ff']),
    arena('glacier', 'Glacier Drift', 'Blue ice fields and frozen starlight.', 2000,
      ['#04101c', '#071c33', '#0c2f4d'],
      [['#35b8ff', 0.26], ['#9bf0ff', 0.18], ['#2b5bd6', 0.26]],
      'rgba(150,220,255,0.06)', 0.52, ['#f2fbff', '#b3e8ff', '#d6f0ff']),
    arena('midnight', 'Midnight Grid', 'Hard neon lines on absolute black.', 2250,
      ['#03040a', '#070b1a', '#0d1230'],
      [['#1b2a8a', 0.3], ['#0b7fa8', 0.14], ['#4a1f9e', 0.24]],
      'rgba(120,150,255,0.075)', 0.62, ['#ffffff', '#bcd4ff', '#8fb8ff']),
    arena('crimson', 'Crimson Belt', 'Asteroid dust lit by a red dwarf.', 2500,
      ['#150307', '#2b050c', '#430812'],
      [['#e6103c', 0.3], ['#ff5a7a', 0.16], ['#7a0018', 0.34]],
      'rgba(255,120,150,0.05)', 0.58, ['#ffe6ea', '#ff9db0', '#ff6b86']),
    arena('aurora', 'Aurora', 'Ribbons of light over a polar sky.', 2750,
      ['#03101a', '#062026', '#0b1638'],
      [['#20e3a2', 0.26], ['#35e6ff', 0.2], ['#8a5cff', 0.26]],
      'rgba(130,255,220,0.05)', 0.5, ['#eaffff', '#9dffdc', '#c8b3ff']),
    arena('sunset', 'Sunset Drive', 'Synthwave skyline at golden hour.', 3000,
      ['#1b0626', '#3d0b3d', '#6b1435'],
      [['#ff5a7a', 0.3], ['#ffb03b', 0.22], ['#7b2bd6', 0.28]],
      'rgba(255,170,200,0.055)', 0.52, ['#fff0d6', '#ffb3c7', '#ffd34d']),
    arena('monochrome', 'Monochrome', 'No colour, no mercy.', 3500,
      ['#0a0a0c', '#17171c', '#24242c'],
      [['#9aa0b5', 0.18], ['#ffffff', 0.08], ['#50566b', 0.26]],
      'rgba(255,255,255,0.055)', 0.6, ['#ffffff', '#d8dbe6', '#a8adc0']),
    arena('neonjungle', 'Neon Jungle', 'Bioluminescent canopy over a black river.', 4000,
      ['#03110c', '#062018', '#0a0f2e'],
      [['#20e37a', 0.28], ['#35e6ff', 0.18], ['#7b3dff', 0.26]],
      'rgba(110,255,170,0.05)', 0.55, ['#eafff4', '#9dffc8', '#a8d8ff']),
    arena('nebula', 'Nebula Prime', 'The brightest storm in the galaxy.', 4500,
      ['#08031c', '#150a3d', '#1f0a4d'],
      [['#7b3dff', 0.32], ['#35e6ff', 0.22], ['#ff3d86', 0.26]],
      'rgba(180,150,255,0.055)', 0.52, ['#ffffff', '#c8b3ff', '#8be9ff']),
    arena('eclipse', 'Total Eclipse', 'A black sun ringed in gold and violet.', 5000,
      ['#060408', '#120a1c', '#1f0f14'],
      [['#ffb03b', 0.26], ['#ffffff', 0.1], ['#7b3dff', 0.28]],
      'rgba(255,220,160,0.055)', 0.62, ['#fff6e0', '#ffd34d', '#d8c8ff'])
  ];
  /* =====================================================================
     UPGRADES - 18 permanent gameplay upgrades.
     ===================================================================== */
  var UPGRADES = [
    upgrade('shieldStart', 'Shield Start', 'Begin every run with a shield already online.', 100, 'shield', 'up-green'),
    upgrade('magnet', 'Core Brake', 'Cores fall 30% slower, giving you more time to fly into them.', 80, 'slow', 'up-gold'),
    upgrade('combo', 'Combo Chip', 'Combo window lasts 50% longer (3.6 s instead of 2.4 s).', 90, 'bolt', 'up-violet'),
    upgrade('secondWind', 'Second Wind', 'Survive one crash per run: clears the screen and grants 1.8 s of invulnerability.', 300, 'heart', 'up-green'),
    upgrade('coreValue', 'Core Refinery', 'Each core is worth +1 credit when the run ends.', 160, 'gem', 'up-gold'),
    upgrade('scoreAmp', 'Nav Computer', 'All score gains are increased by 10%.', 150, 'chip', 'up-cyan'),
    upgrade('warmStart', 'Warm Start', 'Begin each run with a 3-second combo window already running.', 120, 'clock', 'up-violet'),
    upgrade('quickShield', 'Reactive Plating', 'After a shield absorbs a hit you stay invulnerable for 2.0 s instead of 1.15 s.', 140, 'shield', 'up-cyan'),
    upgrade('coreRain', 'Core Rain', 'Energy cores spawn about 25% more often.', 200, 'rain', 'up-gold'),
    upgrade('shieldFreq', 'Shield Beacon', 'Shield pickups appear about 35% sooner.', 110, 'freq', 'up-green'),
    upgrade('slowStart', 'Soft Launch', 'Obstacles move 18% slower during the first 10 seconds of a run.', 100, 'slow', 'up-cyan'),
    upgrade('overshield', 'Aegis Core', 'Your shield holds two charges instead of one.', 420, 'aegis', 'up-green'),
    upgrade('phoenix', 'Phoenix Protocol', 'Survive one extra crash per run (stacks with Second Wind).', 600, 'phoenix', 'up-pink'),
    upgrade('veteran', 'Veteran License', 'Earn 15% more credits from every run.', 180, 'medal', 'up-gold'),
    upgrade('magnetPlus', 'Stasis Coil', 'Cores fall 55% slower for the rest of the run.', 240, 'coil', 'up-violet'),
    upgrade('overclock', 'Overclock', 'Combo cap rises to x10 and every combo step adds +8 points instead of +5.', 260, 'overclock', 'up-pink'),
    upgrade('gemCutter', 'Gem Cutter', '18% of cores become prism cores worth 3 cores and +75 points.', 280, 'cutter', 'up-cyan'),
    upgrade('shockwave', 'Shockwave', 'Breaking a shield blasts nearby asteroids out of the sky.', 300, 'wave', 'up-green')
  ];

  /* =====================================================================
     BOOSTS - 14 single-run consumables. Arming one spends the credits and
     applies it to your next run; disarm before playing for a full refund.
     ===================================================================== */
  var BOOSTS = [
    boost('headStart', 'Head Start', 'Start your next run with +500 score.', 1000, 'flag', 'up-gold'),
    boost('magnetized', 'Stasis Hull', 'Cores fall 45% slower during your next run.', 1000, 'slow', 'up-violet'),
    boost('comboSpark', 'Combo Spark', 'Next run begins at x2 combo with a longer combo window.', 1250, 'bolt', 'up-gold'),
    boost('slowField', 'Slow Field', 'Obstacles move 25% slower for the first 15 s of your next run.', 1250, 'slow', 'up-cyan'),
    boost('scoreSurge', 'Score Surge', '+25% score from everything during your next run.', 1500, 'amp', 'up-violet'),
    boost('shieldCore', 'Shield Cell', 'Start your next run with a shield charge.', 1500, 'shield', 'up-green'),
    boost('thinField', 'Thin Field', '25% fewer asteroids spawn during your next run.', 1500, 'thin', 'up-green'),
    boost('treasureHunt', 'Treasure Hunt', 'Every core in your next run becomes a prism core (3 cores + 75 points).', 1750, 'prism', 'up-cyan'),
    boost('fragileField', 'Fragile Field', 'Rocks have 1 fewer life (minimum 1) during your next run.', 1750, 'fragile', 'up-cyan'),
    boost('creditSurge', 'Credit Surge', 'Earn +50% credits from your next run.', 2000, 'credit', 'up-cyan'),
    boost('coreStorm', 'Core Storm', 'Core pickups count 3x toward credits on your next run.', 2000, 'storm', 'up-gold'),
    boost('secondWindCharm', 'Second Wind Charm', 'Survive one crash during your next run.', 2250, 'heart', 'up-pink'),
    boost('timeDilation', 'Time Dilation', 'Obstacles move 30% slower for the first 25 s of your next run.', 2500, 'clock', 'up-violet'),
    boost('earlyOverdrive', 'Early Overdrive', 'Overdrive starts at 0:30 instead of 1:00 on your next run.', 2750, 'rush', 'up-gold')
  ];

  /* =====================================================================
     TITLES - 14 cosmetic pilot callsigns shown on the main menu.
     ===================================================================== */
  var TITLES = [
    title('rookie', 'Rookie', 'Everyone starts somewhere.', 0, '#cfe0ff'),
    title('cadet', 'Cadet', 'First stripes on the wing.', 40, '#9be8ff'),
    title('pilot', 'Pilot', 'Cleared for solo flight.', 60, '#35e6ff'),
    title('ace', 'Ace', 'Five kills, zero scratches.', 90, '#7dffea'),
    title('vet', 'Veteran Pilot', 'You have seen rocks come and go.', 120, '#55ffa9'),
    title('runner', 'Neon Runner', 'The night is your runway.', 140, '#ffd34d'),
    title('hunter', 'Core Hunter', 'If it glows, it is yours.', 160, '#ffb03b'),
    title('drifter', 'Star Drifter', 'No fixed orbit, no fixed home.', 190, '#b18cff'),
    title('voidpilot', 'Void Pilot', 'Something stares back from the dark.', 220, '#c8b3ff'),
    title('cometrider', 'Comet Rider', 'You ride what others fear.', 250, '#ff9de2'),
    title('warden', 'Shield Warden', 'Nothing gets through twice.', 290, '#55ffa9'),
    title('synthwave', 'Synthwave Legend', 'The soundtrack follows you.', 360, '#ff3d86'),
    title('icon', 'Galactic Icon', 'Every pilot knows your silhouette.', 460, '#ffd34d'),
    title('mythic', 'Mythic Ascendant', 'They tell stories about this ship.', 650, '#ff5a5a')
  ];
  /* =====================================================================
     WEAPONS - shot styles. They appear as pickups during a run (like coins);
     collecting one switches your auto-fire style for 5-7 seconds (then back to Pulse).
     ===================================================================== */
  var WEAPONS = [
    { id: 'pulse', name: 'Pulse', desc: 'Single fast bolt straight ahead.' },
    { id: 'spread', name: 'Spread', desc: 'Three-way fan of golden pellets.' },
    { id: 'twin', name: 'Twin', desc: 'Two parallel bolts from the wings.' },
    { id: 'rail', name: 'Rail', desc: 'Heavy slug that punches through rocks.' },
    { id: 'nova', name: 'Nova', desc: 'Wide five-bolt burst of violet plasma.' }
  ];

  /* ---------- lookups ---------- */
  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function idMap(list) {
    var m = {};
    for (var i = 0; i < list.length; i++) m[list[i].id] = true;
    return m;
  }
  var SKIN_IDS = idMap(SKINS), TRAIL_IDS = idMap(TRAILS), ARENA_IDS = idMap(ARENAS);
  var UPGRADE_IDS = idMap(UPGRADES), BOOST_IDS = idMap(BOOSTS), TITLE_IDS = idMap(TITLES);

  function getSkin(id) { return byId(SKINS, id) || SKINS[0]; }
  function getTrail(id) { return byId(TRAILS, id); }
  function getArena(id) { return byId(ARENAS, id) || ARENAS[0]; }
  function getUpgrade(id) { return byId(UPGRADES, id); }
  function getBoost(id) { return byId(BOOSTS, id); }
  function getTitle(id) { return byId(TITLES, id) || TITLES[0]; }

  /* ---------- profile ---------- */
  function cleanList(arr, ids, fallback) {
    var out = [];
    if (Array.isArray(arr)) {
      for (var i = 0; i < arr.length; i++) {
        var id = arr[i];
        if (ids[id] && out.indexOf(id) === -1) out.push(id);
      }
    }
    if (fallback && out.indexOf(fallback) === -1) out.unshift(fallback);
    return out;
  }
  function cleanMap(obj, ids) {
    var out = {};
    if (obj && typeof obj === 'object') {
      for (var k in obj) if (obj[k] && ids[k]) out[k] = true;
    }
    return out;
  }
  function equipped(ids, owned, val, fallback) {
    return ids[val] && owned.indexOf(val) !== -1 ? val : fallback;
  }

  var profile = readJSON('profile', null);
  if (!profile || typeof profile !== 'object') {
    var oldBest = parseInt(legacy('best') || '0', 10) || 0;
    profile = { coins: 0, best: oldBest, ownedSkins: ['striker'], skin: 'striker', upgrades: {} };
  }
  profile.coins = Math.max(0, Math.floor(Number(profile.coins) || 0));
  profile.best = Math.max(0, Math.floor(Number(profile.best) || 0));
  profile.bestTime = Math.max(0, Math.floor(Number(profile.bestTime) || 0));
  profile.ownedSkins = cleanList(profile.ownedSkins, SKIN_IDS, 'striker');
  profile.skin = equipped(SKIN_IDS, profile.ownedSkins, profile.skin, 'striker');
  profile.ownedTrails = cleanList(profile.ownedTrails, TRAIL_IDS, 'standard');
  profile.trail = equipped(TRAIL_IDS, profile.ownedTrails, profile.trail, 'standard');
  profile.ownedArenas = cleanList(profile.ownedArenas, ARENA_IDS, 'void');
  profile.arena = equipped(ARENA_IDS, profile.ownedArenas, profile.arena, 'void');
  profile.ownedTitles = cleanList(profile.ownedTitles, TITLE_IDS, 'rookie');
  profile.title = equipped(TITLE_IDS, profile.ownedTitles, profile.title, 'rookie');
  profile.upgrades = cleanMap(profile.upgrades, UPGRADE_IDS);
  profile.armed = cleanMap(profile.armed, BOOST_IDS);

  function saveProfile() { writeJSON('profile', profile); }

  /* ---------- settings ---------- */
  var settings = readJSON('settings', null);
  if (!settings || typeof settings !== 'object') {
    settings = {
      master: 80, music: 70, sfx: 85,
      muted: legacy('muted') === '1',
      haptics: true, shake: true, quality: 'auto', autoPause: true,
      showFps: true, showCoins: true, reducedFlash: false
    };
  }
  settings.master = vol(settings.master, 80);
  settings.music = vol(settings.music, 70);
  settings.sfx = vol(settings.sfx, 85);
  settings.muted = !!settings.muted;
  settings.haptics = settings.haptics !== false;
  settings.shake = settings.shake !== false;
  if (['auto', 'low', 'high'].indexOf(settings.quality) === -1) settings.quality = 'auto';
  settings.showFps = settings.showFps !== false;
  settings.showCoins = settings.showCoins !== false;
  settings.reducedFlash = !!settings.reducedFlash;
  settings.autoPause = settings.autoPause !== false;
  delete settings.fireMode;
  delete settings.weapon;

  function saveSettings() { writeJSON('settings', settings); }

  /* ---------- purchases ---------- */
  function ownsSkin(id) { return profile.ownedSkins.indexOf(id) !== -1; }
  function ownsTrail(id) { return profile.ownedTrails.indexOf(id) !== -1; }
  function ownsArena(id) { return profile.ownedArenas.indexOf(id) !== -1; }
  function ownsTitle(id) { return profile.ownedTitles.indexOf(id) !== -1; }

  function cosmetic(kind) {
    if (kind === 'skin') return { list: SKINS, owned: profile.ownedSkins, key: 'skin' };
    if (kind === 'trail') return { list: TRAILS, owned: profile.ownedTrails, key: 'trail' };
    if (kind === 'arena') return { list: ARENAS, owned: profile.ownedArenas, key: 'arena' };
    if (kind === 'title') return { list: TITLES, owned: profile.ownedTitles, key: 'title' };
    return null;
  }

  /* Returns 'bought' | 'equipped' | 'broke' | 'invalid'. */
  function buyOrEquip(kind, id) {
    var cfg = cosmetic(kind);
    if (!cfg) return 'invalid';
    var item = byId(cfg.list, id);
    if (!item) return 'invalid';
    if (cfg.owned.indexOf(id) !== -1) {
      profile[cfg.key] = id;
      saveProfile();
      return 'equipped';
    }
    if (profile.coins < item.price) return 'broke';
    profile.coins -= item.price;
    cfg.owned.push(id);
    profile[cfg.key] = id;
    saveProfile();
    return 'bought';
  }

  /* Returns 'bought' | 'owned' | 'broke' | 'invalid'. */
  function buyUpgrade(id) {
    var u = getUpgrade(id);
    if (!u) return 'invalid';
    if (profile.upgrades[id]) return 'owned';
    if (profile.coins < u.price) return 'broke';
    profile.coins -= u.price;
    profile.upgrades[id] = true;
    saveProfile();
    return 'bought';
  }

  /* Boost arming. Returns 'armed' | 'disarmed' | 'broke' | 'invalid'. */
  function armBoost(id) {
    var b = getBoost(id);
    if (!b) return 'invalid';
    if (profile.armed[id]) {
      delete profile.armed[id];
      profile.coins += b.price;
      saveProfile();
      return 'disarmed';
    }
    if (profile.coins < b.price) return 'broke';
    profile.coins -= b.price;
    profile.armed[id] = true;
    saveProfile();
    return 'armed';
  }

  function consumeBoosts() {
    var out = {};
    for (var k in profile.armed) if (profile.armed[k]) out[k] = true;
    profile.armed = {};
    saveProfile();
    return out;
  }

  /* Store progress counts the 4 remaining store tabs: ships, trails, arenas, boosts. */
  function ownedCount() {
    var n = profile.ownedSkins.length + profile.ownedTrails.length + profile.ownedArenas.length;
    for (var b in profile.armed) if (profile.armed[b]) n++;
    return n;
  }
  function totalItems() {
    return SKINS.length + TRAILS.length + ARENAS.length + BOOSTS.length;
  }

  /* ---------- public API ---------- */
  window.NeonData = {
    SKINS: SKINS,
    TRAILS: TRAILS,
    ARENAS: ARENAS,
    UPGRADES: UPGRADES,
    BOOSTS: BOOSTS,
    TITLES: TITLES,
    WEAPONS: WEAPONS,
    profile: profile,
    settings: settings,
    getSkin: getSkin,
    getTrail: getTrail,
    getArena: getArena,
    getUpgrade: getUpgrade,
    getWeapon: function (id) { var w = byId(WEAPONS, id); return w || WEAPONS[0]; },
    getBoost: getBoost,
    getTitle: getTitle,
    saveProfile: saveProfile,
    saveSettings: saveSettings,
    hexA: hexA,

    currentSkin: function () { return getSkin(profile.skin); },
    currentTrail: function () { return getTrail(profile.trail) || TRAILS[0]; },
    currentArena: function () { return getArena(profile.arena); },
    currentTitle: function () { return getTitle(profile.title); },
    ownsSkin: ownsSkin,
    ownsTrail: ownsTrail,
    ownsArena: ownsArena,
    ownsTitle: ownsTitle,
    hasUpgrade: function (id) { return !!profile.upgrades[id]; },
    isBoostArmed: function (id) { return !!profile.armed[id]; },

    addCoins: function (n) {
      n = Math.max(0, Math.floor(Number(n) || 0));
      profile.coins += n;
      if (n > 0) saveProfile();
      return profile.coins;
    },

    buyOrEquip: buyOrEquip,
    buyOrEquipSkin: function (id) { return buyOrEquip('skin', id); },
    buyUpgrade: buyUpgrade,
    armBoost: armBoost,
    consumeBoosts: consumeBoosts,
    ownedCount: ownedCount,
    totalItems: totalItems,

    setBest: function (n) {
      n = Math.max(0, Math.floor(Number(n) || 0));
      profile.best = n;
      saveProfile();
    },
    setBestTime: function (n) {
      n = Math.max(0, Math.floor(Number(n) || 0));
      profile.bestTime = n;
      saveProfile();
    },

    /* Wipes save data and restores factory defaults. */
    resetAll: function () {
      try {
        localStorage.removeItem(PREFIX + 'profile');
        localStorage.removeItem(PREFIX + 'settings');
        localStorage.removeItem(PREFIX + 'best');
        localStorage.removeItem(PREFIX + 'muted');
      } catch (e) {}
      profile.coins = 0;
      profile.best = 0;
      profile.bestTime = 0;
      profile.ownedSkins = ['striker'];
      profile.skin = 'striker';
      profile.ownedTrails = ['standard'];
      profile.trail = 'standard';
      profile.ownedArenas = ['void'];
      profile.arena = 'void';
      profile.ownedTitles = ['rookie'];
      profile.title = 'rookie';
      profile.upgrades = {};
      profile.armed = {};
      settings.master = 80;
      settings.music = 70;
      settings.sfx = 85;
      settings.muted = false;
      settings.haptics = true;
      settings.shake = true;
      settings.quality = 'auto';
      settings.showFps = true;
      settings.showCoins = true;
      settings.reducedFlash = false;
      settings.autoPause = true;
      saveProfile();
      saveSettings();
    }
  };
})();
