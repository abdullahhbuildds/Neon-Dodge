/* Neon Dodge - Store & Settings screens. Renders cards, wires controls, persists through NeonData. */
(function () {
  'use strict';

  var DATA = window.NeonData, A = window.NeonAudio, G = window.NeonGame;
  function $(id) { return document.getElementById(id); }

  function click() { if (A) { A.unlock(); A.ui(); } }
  function buzz(p) {
    if (!DATA.settings.haptics) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {}
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function gem() { return '<i class="gem"></i>'; }

  // ---------- store ----------
  var TABS = ['skins', 'trails', 'arenas', 'boosts'];
  var KIND = { skins: 'skin', trails: 'trail', arenas: 'arena' };
  var storeTab = 'skins';
  var toastTimer = 0;
  var storeList = $('storeList'), storeToast = $('storeToast');

  var ICONS = {
    shield: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M8.6 12l2.3 2.3 4.5-4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    magnet: '<path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4H6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M6 8h4M14 8h4" stroke="currentColor" stroke-width="2"/>',
    bolt: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" fill="currentColor"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v4M10 11h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
    gem: '<path d="M6 4h12l3 5-9 11L3 9l3-5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 9h18M9 4l3 16M15 4l-3 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    chip: '<rect x="7" y="7" width="10" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    clock: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7.5V12l3.2 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    rain: '<path d="M8 3l-2 6M13 3l-2 6M18 3l-2 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M7 13l-1.6 5.5M12.6 13l-1.6 5.5M18.2 13l-1.6 5.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    freq: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 12l6.5-6.5M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    slow: '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    aegis: '<path d="M12 2.5l8 3.2v5.6c0 5-3.4 8.8-8 10.9-4.6-2.1-8-5.9-8-10.9V5.7l8-3.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 6.5l4.4 1.8v3.4c0 3-1.9 5.4-4.4 6.8-2.5-1.4-4.4-3.8-4.4-6.8V8.3L12 6.5z" fill="currentColor" opacity=".45"/>',
    phoenix: '<path d="M12 2c1 3 5 4.5 6 8.5 1 4-1.5 8-6 10.5-4.5-2.5-7-6.5-6-10.5C7 6.5 11 5 12 2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10c1.2 1.6 2 2.8 2 4.2a2 2 0 0 1-4 0c0-1.4.8-2.6 2-4.2z" fill="currentColor"/>',
    medal: '<circle cx="12" cy="14.5" r="5.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 9.5L5 3h4.5L12 8M15.5 9.5L19 3h-4.5L12 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 12.2l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8z" fill="currentColor"/>',
    coil: '<path d="M12 21c-4 0-6-3.5-5.5-9C7 7.5 9.5 4 14 4c3.5 0 6 2.5 6 5.5S17.5 15 15 15c-2 0-3.5-1.5-3.5-3.3 0-1.5 1-2.7 2.5-2.7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    overclock: '<path d="M4 17a8 8 0 1 1 16 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 14l4-5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="14" r="1.8" fill="currentColor"/>',
    cutter: '<path d="M7 4h10l4 5-9 11L3 9l4-5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M3 9h18M12 4v17" stroke="currentColor" stroke-width="1.8"/><path d="M12 4l-4 5 4 11 4-11-4-5z" fill="currentColor" opacity=".4"/>',
    wave: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.4 4.4a10.8 10.8 0 0 0 0 15.2M19.6 4.4a10.8 10.8 0 0 1 0 15.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    flag: '<path d="M6 21V4M6 4h11l-2.5 4L17 12H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    amp: '<path d="M4 17l5-5 3.5 3.5L20 8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 8h5v5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    credit: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.6 9.2a3.6 3.6 0 1 0 0 5.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    storm: '<path d="M7 14.5a4 4 0 0 1 .4-8 5.6 5.6 0 0 1 10.6 1.5A3.6 3.6 0 0 1 17.5 15H7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12.5 12l-2 3.6h3l-2 3.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    prism: '<path d="M12 3l9 16H3l9-16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 3v16" stroke="currentColor" stroke-width="1.8"/><path d="M12 3l-4.5 16" stroke="currentColor" stroke-width="1.4" opacity=".7"/>',
    thin: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    fragile: '<path d="M12 2.5l8 3.2v5.6c0 5-3.4 8.8-8 10.9-4.6-2.1-8-5.9-8-10.9V5.7l8-3.2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 3.5v4.6l-2.8 2.4 3.2 2.2-1.4 3.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    rush: '<path d="M4 6l6 6-6 6M12 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 6l2 6-2 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>'
  };

  function svgIcon(name) {
    return '<svg viewBox="0 0 24 24">' + (ICONS[name] || ICONS.bolt) + '</svg>';
  }

  function toast(text, bad) {
    storeToast.textContent = text;
    storeToast.classList.toggle('bad', !!bad);
    storeToast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { storeToast.classList.remove('show'); }, 2200);
  }

  function moneyBtn(coins, price, act, id, extra) {
    return '<button class="card-btn' + (extra || '') + (coins >= price ? '' : ' cant') + '" type="button" data-act="' + act + '" data-id="' + id + '">' + gem() + price + '</button>';
  }

  function cosmeticThumb(kind, s) {
    if (kind === 'skin') return '<canvas class="card-preview" width="58" height="58" aria-hidden="true"></canvas>';
    if (kind === 'trail') {
      var c1 = s.colors ? s.colors[0] : '#35e6ff', c2 = s.colors ? s.colors[1] : '#ffffff';
      return '<span class="card-thumb swatch-trail" aria-hidden="true" style="--c1:' + c1 + ';--c2:' + c2 + '"><i></i><i></i><i></i></span>';
    }
    if (kind === 'arena') {
      var b0 = s.blobs[0], b1 = s.blobs[1], b2 = s.blobs[2];
      var bg = 'radial-gradient(circle at 22% 18%,' + DATA.hexA(b0[0], b0[1]) + ',transparent 62%),' +
        'radial-gradient(circle at 86% 52%,' + DATA.hexA(b1[0], b1[1]) + ',transparent 60%),' +
        'radial-gradient(circle at 40% 104%,' + DATA.hexA(b2[0], b2[1]) + ',transparent 66%),' +
        'linear-gradient(180deg,' + s.bg[0] + ',' + s.bg[1] + ' 48%,' + s.bg[2] + ')';
      return '<span class="card-thumb swatch-arena" aria-hidden="true" style="background:' + bg + '"></span>';
    }
    return '';
  }

  function renderStore() {
    var coins = DATA.profile.coins;
    var cs = $('creditsStore');
    if (cs) cs.textContent = coins;
    var prog = $('storeProgress');
    if (prog) prog.textContent = DATA.ownedCount() + ' / ' + DATA.totalItems();
    var keep = storeList.scrollTop;
    var html = '';
    var i, s, owned, equipped, cls, btn;

    if (KIND[storeTab]) {
      var kind = KIND[storeTab];
      var list = storeTab === 'skins' ? DATA.SKINS : storeTab === 'trails' ? DATA.TRAILS : DATA.ARENAS;
      var equippedId = storeTab === 'skins' ? DATA.profile.skin : storeTab === 'trails' ? DATA.profile.trail : DATA.profile.arena;
      var ownFn = storeTab === 'skins' ? DATA.ownsSkin : storeTab === 'trails' ? DATA.ownsTrail : DATA.ownsArena;
      for (i = 0; i < list.length; i++) {
        s = list[i];
        owned = ownFn(s.id);
        equipped = equippedId === s.id;
        cls = 'card' + (equipped ? ' equipped' : '');
        if (equipped) btn = '<button class="card-btn equipped" type="button" disabled>EQUIPPED</button>';
        else if (owned) btn = '<button class="card-btn equip" type="button" data-act="' + kind + '" data-id="' + s.id + '">EQUIP</button>';
        else btn = moneyBtn(coins, s.price, kind, s.id);
        html += '<article class="' + cls + '" data-item="' + s.id + '">' + cosmeticThumb(kind, s) +
          '<div class="card-info"><h4 class="card-name">' + esc(s.name) + '</h4><p class="card-desc">' + esc(s.desc) + '</p></div>' + btn + '</article>';
      }
    } else {
      DATA.BOOSTS.forEach(function (b) {
        var armed = DATA.isBoostArmed(b.id);
        cls = 'card' + (armed ? ' armed' : '');
        if (armed) btn = '<button class="card-btn arm armed" type="button" data-act="boost" data-id="' + b.id + '">ARMED</button>';
        else btn = moneyBtn(coins, b.price, 'boost', b.id, ' arm');
        html += '<article class="' + cls + '" data-boost="' + b.id + '">' +
          '<span class="card-thumb ' + b.cls + '" aria-hidden="true">' + svgIcon(b.icon) + '</span>' +
          '<div class="card-info"><h4 class="card-name">' + esc(b.name) + '</h4><p class="card-desc">' + esc(b.desc) + '</p></div>' + btn + '</article>';
      });
    }

    storeList.innerHTML = html;

    if (storeTab === 'skins') {
      var cvs = storeList.querySelectorAll('canvas.card-preview');
      for (var c = 0; c < cvs.length; c++) {
        var id = cvs[c].parentNode.getAttribute('data-item');
        try { G.previewShip(cvs[c], id); } catch (e) {}
      }
    }
    storeList.scrollTop = keep;
  }

  function setTab(tab) {
    storeTab = TABS.indexOf(tab) === -1 ? 'skins' : tab;
    var tabs = document.querySelectorAll('#screen-store .tab');
    var picked = null;
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-tab') === storeTab;
      tabs[i].classList.toggle('active', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      if (on) picked = tabs[i];
    }
    var strip = document.querySelector('#screen-store .tabs');
    if (strip && picked && tabs.length) {
      strip.scrollLeft = Math.max(0, picked.offsetLeft - tabs[0].offsetLeft - 12);
    }
    storeList.scrollTop = 0;
    renderStore();
  }

  function findThing(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  storeList.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
    if (!btn || btn.disabled) return;
    var act = btn.getAttribute('data-act'), id = btn.getAttribute('data-id');
    var item, res;

    if (act === 'boost') {
      item = DATA.getBoost(id);
      res = DATA.armBoost(id);
      if (!item || res === 'invalid') return;
      if (res === 'armed') {
        if (A) { A.unlock(); A.buy(); }
        buzz(20);
        toast(item.name + ' armed for your next run');
      } else if (res === 'disarmed') {
        click();
        toast(item.name + ' disarmed - ' + item.price + ' credits refunded');
      } else {
        if (A) { A.unlock(); A.deny(); }
        buzz(12);
        toast('Need ' + (item.price - DATA.profile.coins) + ' more credits - collect cores to earn them', true);
        return;
      }
    } else {
      var list = act === 'skin' ? DATA.SKINS : act === 'trail' ? DATA.TRAILS : act === 'arena' ? DATA.ARENAS : null;
      item = list ? findThing(list, id) : null;
      if (!item) return;
      res = DATA.buyOrEquip(act, id);
      if (res === 'bought') {
        if (A) { A.unlock(); A.buy(); }
        buzz(20);
        toast('Unlocked ' + item.name + ' - equipped!');
      } else if (res === 'equipped') {
        click();
        toast(item.name + ' equipped');
      } else if (res === 'broke') {
        if (A) { A.unlock(); A.deny(); }
        buzz(12);
        toast('Need ' + (item.price - DATA.profile.coins) + ' more credits - collect cores to earn them', true);
        return;
      } else return;
    }
    G.refreshProfile();
    renderStore();
  });

  var tabBtns = document.querySelectorAll('#screen-store .tab');
  for (var t = 0; t < tabBtns.length; t++) {
    tabBtns[t].addEventListener('click', function () {
      var tab = this.getAttribute('data-tab');
      if (tab === storeTab) return;
      click();
      setTab(tab);
    });
  }
  $('btnStoreBack').addEventListener('click', function () { click(); G.closeSub(); });

  // ---------- settings ----------
  var SLIDERS = [
    { el: 'setMaster', out: 'valMaster', key: 'master' },
    { el: 'setMusic', out: 'valMusic', key: 'music' },
    { el: 'setSfx', out: 'valSfx', key: 'sfx' }
  ];
  var Q_HINT = {
    auto: 'Auto lowers resolution automatically if the frame rate drops.',
    low: 'Smooth: best for older phones - lower render resolution and fewer effects.',
    high: 'Ultra: crisp full-resolution glow for powerful devices.'
  };

  var resetArmed = false, resetTimer = 0, resetLabelTimer = 0;

  function setSwitch(el, on) { el.setAttribute('aria-checked', on ? 'true' : 'false'); }
  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0];
  }

  function updateQualityUI() {
    var q = DATA.settings.quality;
    var btns = document.querySelectorAll('#screen-settings .seg-btn[data-q]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-q') === q;
      btns[i].classList.toggle('active', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    $('qualityHint').textContent = Q_HINT[q] || Q_HINT.auto;
  }

  function syncSettings() {
    var s = DATA.settings;
    for (var i = 0; i < SLIDERS.length; i++) {
      var sl = SLIDERS[i];
      var v = s[sl.key];
      var input = $(sl.el);
      input.value = v;
      input.style.setProperty('--v', v + '%');
      $(sl.out).textContent = v + '%';
    }
    setSwitch($('setMuted'), s.muted);
    setSwitch($('setShake'), s.shake);
    setSwitch($('setHaptics'), s.haptics);
    setSwitch($('setShowFps'), s.showFps);
    setSwitch($('setShowCoins'), s.showCoins);
    setSwitch($('setFlash'), s.reducedFlash);
    setSwitch($('setAutoPause'), s.autoPause);
    updateQualityUI();
    document.body.dataset.muted = s.muted ? 'true' : 'false';
  }

  function disarmReset() {
    resetArmed = false;
    clearTimeout(resetTimer);
    clearTimeout(resetLabelTimer);
    var b = $('btnReset');
    b.classList.remove('armed');
    b.textContent = 'RESET';
  }

  SLIDERS.forEach(function (sl) {
    var input = $(sl.el);
    input.addEventListener('input', function () {
      var v = Math.max(0, Math.min(100, Math.round(Number(input.value) || 0)));
      DATA.settings[sl.key] = v;
      DATA.saveSettings();
      $(sl.out).textContent = v + '%';
      input.style.setProperty('--v', v + '%');
      if (G && G.applyAudio) G.applyAudio();
    });
    input.addEventListener('change', function () {
      DATA.saveSettings();
      if (A) { A.unlock(); A.ui(); }
    });
  });

  $('setMuted').addEventListener('click', function () {
    DATA.settings.muted = !DATA.settings.muted;
    DATA.saveSettings();
    if (G && G.applyAudio) G.applyAudio();
    syncSettings();
    if (A) { A.unlock(); A.ui(); }
  });

  $('setShake').addEventListener('click', function () {
    DATA.settings.shake = !DATA.settings.shake;
    DATA.saveSettings();
    setSwitch($('setShake'), DATA.settings.shake);
    click();
  });

  $('setHaptics').addEventListener('click', function () {
    DATA.settings.haptics = !DATA.settings.haptics;
    DATA.saveSettings();
    setSwitch($('setHaptics'), DATA.settings.haptics);
    if (DATA.settings.haptics) buzz(25);
    click();
  });

  function bindHudSwitch(id, key) {
    $(id).addEventListener('click', function () {
      DATA.settings[key] = !DATA.settings[key];
      DATA.saveSettings();
      setSwitch($(id), DATA.settings[key]);
      if (G && G.applyHud) G.applyHud();
      click();
      buzz(18);
    });
  }
  bindHudSwitch('setShowFps', 'showFps');
  bindHudSwitch('setShowCoins', 'showCoins');
  bindHudSwitch('setFlash', 'reducedFlash');
  bindHudSwitch('setAutoPause', 'autoPause');

  $('btnTestSfx').addEventListener('click', function () {
    if (!A) return;
    A.unlock();
    setTimeout(function () { A.pickup(2); }, 40);
    setTimeout(function () { A.shield(); }, 230);
  });

  var segBtns = document.querySelectorAll('#screen-settings .seg-btn[data-q]');
  for (var q = 0; q < segBtns.length; q++) {
    segBtns[q].addEventListener('click', function () {
      var quality = this.getAttribute('data-q');
      if (quality === DATA.settings.quality) return;
      DATA.settings.quality = quality;
      DATA.saveSettings();
      click();
      if (G && G.applyQuality) G.applyQuality();
      updateQualityUI();
    });
  }

  $('btnReset').addEventListener('click', function () {
    var b = $('btnReset');
    if (!resetArmed) {
      resetArmed = true;
      b.classList.add('armed');
      b.textContent = 'CONFIRM?';
      if (A) { A.unlock(); A.ui(); }
      clearTimeout(resetTimer);
      resetTimer = setTimeout(disarmReset, 3500);
      return;
    }
    disarmReset();
    DATA.resetAll();
    if (G) { G.refreshProfile(); G.applySettings(); }
    syncSettings();
    if (A) { A.unlock(); A.deny(); }
    buzz(30);
    b.textContent = 'CLEARED';
    resetLabelTimer = setTimeout(function () { b.textContent = 'RESET'; }, 1400);
  });

  $('btnSettingsBack').addEventListener('click', function () { click(); disarmReset(); G.closeSub(); });

  // ---------- hooks called by game.js ----------
  window.NeonUI = {
    onOpenStore: function () { setTab(storeTab); },
    onOpenSettings: function () { disarmReset(); syncSettings(); },
    syncSettings: syncSettings
  };

  // keep initial UI in sync as soon as everything is loaded
  syncSettings();
})();
