(function () {
  'use strict';

  var AR = '٠١٢٣٤٥٦٧٨٩';
  var TABS = ['morning', 'evening'];
  var STORE = 'adhkar-state-v1';

  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function arDigits(text) {
    return String(text).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function cleanNote(note) {
    return String(note || '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  var els = {
    list: document.getElementById('list'),
    lead: document.getElementById('panel-lead'),
    progress: document.querySelector('.progress'),
    bar: document.querySelector('.progress .bar'),
    progressText: document.getElementById('progress-text'),
    resetTab: document.getElementById('reset-tab'),
    tabs: Array.prototype.slice.call(document.querySelectorAll('.tabs button'))
  };

  function freshState() {
    var s = { date: todayKey(), data: {} };
    TABS.forEach(function (t) {
      s.data[t] = ADHKAR[t].items.map(function (it) { return it.count; });
    });
    return s;
  }

  function loadState() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { s = null; }
    var ok = s && s.date === todayKey() && s.data;
    if (ok) {
      TABS.forEach(function (t) {
        var items = ADHKAR[t].items;
        var arr = s.data[t];
        if (!Array.isArray(arr) || arr.length !== items.length) ok = false;
      });
    }
    if (!ok) return freshState();
    TABS.forEach(function (t) {
      var items = ADHKAR[t].items;
      s.data[t] = s.data[t].map(function (v, i) {
        v = parseInt(v, 10);
        if (isNaN(v) || v < 0) v = items[i].count;
        return Math.min(v, items[i].count);
      });
    });
    return s;
  }

  var state = loadState();
  var hashTab = (location.hash || '').replace('#', '');
  var current = TABS.indexOf(hashTab) > -1 ? hashTab : defaultTab();

  function defaultTab() {
    var h = new Date().getHours();
    return (h >= 4 && h < 15) ? 'morning' : 'evening';
  }

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  function haptic(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
  }

  var CHECK_SVG = '<svg class="c-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5 11-11"/></svg>';
  var DONE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5 11-11"/></svg>';

  function cardHTML(item, i, remaining) {
    var done = remaining === 0;
    var hint = done ? 'تمّ' : (item.count > 1 ? 'اضغط للعدّ' : 'اضغط عند الانتهاء');
    var note = cleanNote(item.note);
    var label = done
      ? 'الذكر ' + arNum(i + 1) + ': تم'
      : 'عدّاد الذكر ' + arNum(i + 1) + ': باقي ' + arNum(remaining) + ' من ' + arNum(item.count);

    return '<article class="dhikr' + (done ? ' is-done' : '') + (remaining < item.count && !done ? ' has-progress' : '') +
      '" data-i="' + i + '" style="--d:' + Math.min(i * 28, 260) + 'ms">' +
        '<div class="dhikr-top">' +
          '<span class="idx">' + arNum(i + 1) + '</span>' +
          (note ? '<span class="rep">' + esc(note) + '</span>' : '') +
          '<span class="done-chip">' + DONE_SVG + 'تمّ</span>' +
        '</div>' +
        '<p class="text">' + item.text + '</p>' +
        (item.fadl ? '<details class="fadl"><summary>الفضل والتخريج</summary><p>' + esc(item.fadl) + '</p></details>' : '') +
        '<div class="foot">' +
          '<button class="counter" type="button" aria-label="' + label + '">' +
            '<span class="c-num">' + arNum(remaining) + '</span>' + CHECK_SVG +
          '</button>' +
          '<span class="c-hint">' + hint + '</span>' +
          '<button class="undo" type="button" aria-label="إعادة هذا الذكر">إعادة</button>' +
        '</div>' +
      '</article>';
  }

  function paintCard(card, i) {
    var item = ADHKAR[current].items[i];
    var remaining = state.data[current][i];
    var done = remaining === 0;
    card.classList.toggle('is-done', done);
    card.classList.toggle('has-progress', remaining < item.count && !done);
    card.querySelector('.c-num').textContent = arNum(remaining);
    card.querySelector('.c-hint').textContent = done ? 'تمّ' : (item.count > 1 ? 'اضغط للعدّ' : 'اضغط عند الانتهاء');
    card.querySelector('.counter').setAttribute('aria-label',
      done ? 'الذكر ' + arNum(i + 1) + ': تم'
           : 'عدّاد الذكر ' + arNum(i + 1) + ': باقي ' + arNum(remaining) + ' من ' + arNum(item.count));
  }

  function updateProgress() {
    var items = ADHKAR[current].items;
    var doneCount = 0;
    state.data[current].forEach(function (v) { if (v === 0) doneCount++; });
    var total = items.length;
    var pct = total ? (doneCount / total) * 100 : 0;
    els.bar.style.width = pct + '%';
    els.progress.setAttribute('aria-valuemax', String(total));
    els.progress.setAttribute('aria-valuenow', String(doneCount));
    if (doneCount === total) {
      els.progressText.innerHTML = 'تمّ بحمد الله';
      els.progressText.classList.add('is-complete');
    } else {
      els.progressText.innerHTML = 'أتممت <span class="done-count">' + arNum(doneCount) + '</span> من <span class="total-count">' + arNum(total) + '</span>';
      els.progressText.classList.remove('is-complete');
    }
  }

  function render() {
    var data = ADHKAR[current];
    document.body.setAttribute('data-tab', current);
    els.lead.textContent = arDigits(data.lead);
    els.list.innerHTML = data.items.map(function (item, i) {
      return cardHTML(item, i, state.data[current][i]);
    }).join('');
    els.tabs.forEach(function (b) {
      var on = b.dataset.tab === current;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    document.getElementById('panel').setAttribute('aria-labelledby', 'tab-' + current);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', current === 'morning' ? '#f7f3ea' : '#f0f3f7');
    updateProgress();
  }

  function setTab(tab, focus) {
    if (TABS.indexOf(tab) === -1 || tab === current) return;
    current = tab;
    render();
    if (focus) document.getElementById('tab-' + tab).focus();
    try { history.replaceState(null, '', '#' + tab); } catch (e) {}
    window.scrollTo(0, 0);
  }

  function dec(i, card, steps) {
    var item = ADHKAR[current].items[i];
    var remaining = state.data[current][i];
    if (remaining <= 0) return;
    remaining = Math.max(0, remaining - (steps || 1));
    state.data[current][i] = remaining;
    paintCard(card, i);
    updateProgress();
    save();
    haptic(remaining === 0 ? 18 : 8);
  }

  function resetItem(i, card) {
    state.data[current][i] = ADHKAR[current].items[i].count;
    paintCard(card, i);
    updateProgress();
    save();
    haptic(12);
  }

  /* ---- taps, with press-and-hold to count quickly on long adhkar ---- */
  var holdDelay = null, holdRepeat = null, suppressClick = false;

  function stopHold() {
    if (holdDelay) { clearTimeout(holdDelay); holdDelay = null; }
    if (holdRepeat) { clearInterval(holdRepeat); holdRepeat = null; }
  }

  els.list.addEventListener('pointerdown', function (e) {
    var btn = e.target.closest ? e.target.closest('.counter') : null;
    if (!btn) return;
    var card = btn.closest('.dhikr');
    if (!card || card.classList.contains('is-done')) return;
    var i = +card.dataset.i;
    suppressClick = true;
    dec(i, card, 1);
    stopHold();
    holdDelay = setTimeout(function () {
      holdRepeat = setInterval(function () {
        if (state.data[current][i] <= 0) { stopHold(); return; }
        dec(i, card, 1);
      }, 120);
    }, 450);
  });

  ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach(function (ev) {
    els.list.addEventListener(ev, stopHold, true);
    window.addEventListener(ev, stopHold, true);
  });

  els.list.addEventListener('click', function (e) {
    var undo = e.target.closest ? e.target.closest('.undo') : null;
    if (undo) {
      var c1 = undo.closest('.dhikr');
      resetItem(+c1.dataset.i, c1);
      return;
    }
    var btn = e.target.closest ? e.target.closest('.counter') : null;
    if (!btn) return;
    if (suppressClick) { suppressClick = false; return; }
    var card = btn.closest('.dhikr');
    if (!card || card.classList.contains('is-done')) return;
    dec(+card.dataset.i, card, 1);
  });

  els.tabs.forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.dataset.tab); });
    b.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        var idx = TABS.indexOf(b.dataset.tab);
        var next = TABS[(idx + (e.key === 'ArrowLeft' ? 1 : TABS.length - 1)) % TABS.length];
        setTab(next, true);
      }
    });
  });

  /* ---- reset the whole tab, two taps to confirm ---- */
  var confirmTimer = null;
  els.resetTab.addEventListener('click', function () {
    if (els.resetTab.dataset.confirm === '1') {
      state.data[current] = ADHKAR[current].items.map(function (it) { return it.count; });
      save();
      render();
      els.resetTab.textContent = 'إعادة ضبط العدّادات';
      els.resetTab.dataset.confirm = '0';
      if (confirmTimer) { clearTimeout(confirmTimer); confirmTimer = null; }
      haptic(14);
      return;
    }
    els.resetTab.dataset.confirm = '1';
    els.resetTab.textContent = 'متأكد؟ اضغط تاني';
    confirmTimer = setTimeout(function () {
      els.resetTab.textContent = 'إعادة ضبط العدّادات';
      els.resetTab.dataset.confirm = '0';
    }, 4000);
  });

  /* ---- new day: start clean ---- */
  function checkDay() {
    if (state.date !== todayKey()) {
      state = freshState();
      save();
      render();
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) checkDay();
  });
  setInterval(checkDay, 60 * 1000);

  render();
  save();

  /* ---- offline ---- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
