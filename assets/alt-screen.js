/* 알트 생존자 스크리닝 보드 (antinfo.io/buyback) — data/v1/alt_screen.json */
(function () {
  'use strict';
  var DATA_URL = '/data/v1/alt_screen.json';
  var LOGIC_KEY = 'as_logic_seen';
  var GRADE_ORD = { A: 0, B: 1, C: 2 };
  var CAP_ORD = { '소각': 0, '분배': 1, '없음': 2 };
  var BEAR_ORD = { Y: 0, '부분': 1, N: 2 };

  var state = { rows: [], tab: 'all', grade: '', key: null, dir: -1 };

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  var NA = '<span class="as-na">–</span>';

  function fmtUsd(v) {
    if (!isNum(v)) return NA;
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(v >= 1e8 ? 0 : 1) + 'M';
    if (v >= 1e3) return '$' + (v / 1e3).toFixed(0) + 'K';
    return '$' + v.toFixed(0);
  }
  function fmtRev(v) {
    if (!isNum(v)) return NA;
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
    return '$' + (v / 1e3).toFixed(0) + 'K';
  }
  function fmtPct(v) {
    if (!isNum(v)) return NA;
    var p = v * 100;
    return p.toFixed(p >= 10 ? 1 : p >= 1 ? 1 : 2) + '%';
  }
  function stripWarn(s) { return String(s || '').replace(/\s*⚠\uFE0F?/g, '').trim(); }

  function kstStamp(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    var k = new Date(d.getTime() + 9 * 3600e3);
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return k.getUTCFullYear() + '.' + p(k.getUTCMonth() + 1) + '.' + p(k.getUTCDate()) + ' ' +
      p(k.getUTCHours()) + ':' + p(k.getUTCMinutes()) + ' KST';
  }

  function logoHtml(t) {
    var fb = '<span class="as-logo as-logo-fb">' + esc((t.sym || '?').charAt(0)) + '</span>';
    if (t.image && /^https:\/\//.test(t.image)) {
      return '<img class="as-logo" src="' + esc(t.image) + '" alt="" loading="lazy" decoding="async" data-fb="' +
        esc((t.sym || '?').charAt(0)) + '">';
    }
    return fb;
  }

  function trendHtml(t) {
    if (!isNum(t.rev30) || !isNum(t.rev_prev30) || t.rev_prev30 <= 0) return '';
    var ch = (t.rev30 / t.rev_prev30 - 1) * 100;
    var cls = t.trend === 'up' ? 'up' : t.trend === 'down' ? 'down' : 'as-na';
    var ar = t.trend === 'up' ? '▲' : t.trend === 'down' ? '▼' : '–';
    return '<span class="as-tr ' + cls + '" title="직전 30일 대비">' + ar + ' ' +
      (ch > 0 ? '+' : '') + ch.toFixed(0) + '%</span>';
  }

  function capHtml(t) {
    var c = t.capture || '없음';
    var cls = c === '소각' ? 'burn' : c === '분배' ? 'dist' : 'none';
    var label = c === '없음' ? '현재 없음' : c + '형';
    var nt = String(t.capture_note || '').replace(/^(소각|분배)\s*\((.*)\)$/, '$2');
    var note = nt ? '<span class="as-note">' + esc(nt) + '</span>' : '';
    return '<span class="as-cap ' + cls + '">' + esc(label) + '</span>' + note;
  }

  function rowHtml(t) {
    var g = GRADE_ORD.hasOwnProperty(t.grade) ? t.grade : 'C';
    var grade = '<span class="as-g ' + g + '"' + (t.warn ? ' title="해당 조건에서 핏이 약함"' : '') + '>' +
      g + (t.warn ? '⚠' : '') + '</span>';
    var link = t.cg_id ? 'https://www.coingecko.com/en/coins/' + encodeURIComponent(t.cg_id) : null;
    var symInner = logoHtml(t) + '<b>' + esc(t.sym) + '</b><span>' + esc(t.name) + '</span>';
    var sym = '<div class="as-sym">' + (link
      ? '<a href="' + esc(link) + '" target="_blank" rel="noopener noreferrer">' + symInner + '</a>'
      : symInner) + '</div>';
    var mcap = fmtUsd(t.mcap) + (t.mcap_src === 'coingecko(llama이상)' && isNum(t.mcap)
      ? '<span class="as-na" title="DefiLlama 시총 이상치로 CoinGecko 사용">*</span>' : '');
    var rev = fmtRev(t.rev30) + trendHtml(t);
    var bear = t.bear_buyback ? esc(t.bear_buyback) : NA;
    if (t.bear_note) bear = '<span class="as-wrap" style="display:block">' + esc(t.bear_note) + '</span>';
    var unlockTxt = stripWarn(t.unlock_12m);
    var unlock = unlockTxt
      ? '<div class="as-wrap' + (t.unlock_warn ? ' as-warn' : '') + '">' + (t.unlock_warn ? '⚠ ' : '') + esc(unlockTxt) + '</div>'
      : NA;
    if (t.supply_12m) unlock += '<span class="as-note">유통량 ' + esc(stripWarn(t.supply_12m)) + '</span>';
    var memoTxt = t.memo || '';
    var memo = (t.theme ? '<span class="as-theme">' + esc(t.theme) + '</span>' : '') +
      (memoTxt ? '<span class="as-memo" title="' + esc(memoTxt) + '">' + esc(memoTxt) + '</span>' : '');
    return '<tr>' +
      '<td>' + grade + '</td>' +
      '<td>' + sym + '</td>' +
      '<td class="n">' + mcap + '</td>' +
      '<td class="n">' + rev + '</td>' +
      '<td class="n">' + fmtPct(t.yield) + '</td>' +
      '<td class="c-hide"><div class="as-wrap">' + (t.nature ? esc(t.nature) : NA) + '</div></td>' +
      '<td>' + capHtml(t) + '</td>' +
      '<td>' + bear + '</td>' +
      '<td>' + unlock + '</td>' +
      '<td class="c-hide">' + (memo || NA) + '</td>' +
      '</tr>';
  }

  function sortVal(t, k) {
    if (k === 'grade') return GRADE_ORD[t.grade] != null ? GRADE_ORD[t.grade] : 9;
    if (k === 'capture') return CAP_ORD[t.capture] != null ? CAP_ORD[t.capture] : 9;
    if (k === 'bear_buyback') return BEAR_ORD[t.bear_buyback] != null ? BEAR_ORD[t.bear_buyback] : 9;
    if (k === 'sym') return String(t.sym || '');
    return isNum(t[k]) ? t[k] : null;
  }

  function sorted(rows) {
    var k = state.key, dir = state.dir;
    return rows.slice().sort(function (a, b) {
      if (!k) {
        var g = sortVal(a, 'grade') - sortVal(b, 'grade');
        if (g) return g;
        return (isNum(b.rev30) ? b.rev30 : -1) - (isNum(a.rev30) ? a.rev30 : -1);
      }
      var va = sortVal(a, k), vb = sortVal(b, k);
      if (va === null && vb === null) return 0;
      if (va === null) return 1;   // null은 항상 뒤로
      if (vb === null) return -1;
      if (typeof va === 'string') return va.localeCompare(vb) * dir;
      return (va - vb) * dir;
    });
  }

  function render() {
    var rows = state.rows.filter(function (t) {
      if (state.tab === 'small' && !t.small) return false;
      if (state.grade && t.grade !== state.grade) return false;
      return true;
    });
    var body = $('asBody');
    body.innerHTML = rows.length
      ? sorted(rows).map(rowHtml).join('')
      : '<tr><td colspan="10" class="as-msg">조건에 맞는 토큰이 없습니다</td></tr>';
    $('asCount').textContent = rows.length + '개 표시';
    var btns = document.querySelectorAll('#asTable th button');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-k') === state.key;
      btns[i].classList.toggle('on', on);
      btns[i].querySelector('.ar').textContent = on ? (state.dir > 0 ? '▲' : '▼') : '';
    }
  }

  function setTab(tab, push) {
    state.tab = tab === 'small' ? 'small' : 'all';
    var tabs = document.querySelectorAll('.as-tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-tab') === state.tab;
      tabs[i].classList.toggle('on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    if (push) {
      try {
        var u = new URL(location.href);
        if (state.tab === 'small') u.searchParams.set('tab', 'small'); else u.searchParams.delete('tab');
        history.replaceState(history.state, '', u.pathname + u.search + u.hash);
      } catch (e) { /* noop */ }
    }
    render();
  }

  function bind() {
    $('asBody').addEventListener('error', function (e) {
      var img = e.target;
      if (!img || img.tagName !== 'IMG' || !img.hasAttribute('data-fb')) return;
      var sp = document.createElement('span');
      sp.className = 'as-logo as-logo-fb';
      sp.textContent = img.getAttribute('data-fb');
      img.replaceWith(sp);
    }, true);
    var tabs = document.querySelectorAll('.as-tab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].addEventListener('click', function () { setTab(this.getAttribute('data-tab'), true); });
    }
    var chips = document.querySelectorAll('.as-chip');
    for (var j = 0; j < chips.length; j++) {
      chips[j].addEventListener('click', function () {
        state.grade = this.getAttribute('data-g') || '';
        for (var x = 0; x < chips.length; x++) chips[x].classList.toggle('on', chips[x] === this);
        render();
      });
    }
    var heads = document.querySelectorAll('#asTable th button');
    for (var h = 0; h < heads.length; h++) {
      heads[h].addEventListener('click', function () {
        var k = this.getAttribute('data-k');
        if (state.key === k) state.dir = -state.dir;
        else { state.key = k; state.dir = (k === 'sym' || k === 'grade' || k === 'capture' || k === 'bear_buyback') ? 1 : -1; }
        render();
      });
    }
    // 논리 섹션: 첫 방문만 펼침
    var det = $('asLogic'), tg = $('asLogicTg');
    try {
      if (localStorage.getItem(LOGIC_KEY)) det.open = false;
      localStorage.setItem(LOGIC_KEY, '1');
    } catch (e) { /* noop */ }
    function syncTg() { tg.textContent = det.open ? '접기' : '펼치기'; }
    det.addEventListener('toggle', syncTg);
    syncTg();
  }

  function load() {
    fetch(DATA_URL + '?t=' + Math.floor(Date.now() / 300000), { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        state.rows = Array.isArray(d.tokens) ? d.tokens : [];
        $('asAsOf').textContent = d.generated_at ? kstStamp(d.generated_at) : '—';
        if (d.map_checked) {
          $('asMap').textContent = '수기 매핑 ' + d.map_checked;
          $('asChecked').textContent = d.map_checked;
        }
        $('asLag').hidden = !(d.failures && d.failures.length);
        $('asNAll').textContent = state.rows.length;
        $('asNSmall').textContent = state.rows.filter(function (t) { return t.small; }).length;
        var q = null;
        try { q = new URL(location.href).searchParams.get('tab'); } catch (e) { /* noop */ }
        setTab(q, false);
      })
      .catch(function () {
        $('asBody').innerHTML = '<tr><td colspan="10" class="as-msg">데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</td></tr>';
      });
  }

  function init() { bind(); load(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
