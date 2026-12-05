/* 보드게임 백서 거르기, 전국 보드게임 공간 찾기 */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var norm = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); };

  // ---------- 백서: 난도와 룰 보기 거르기 ----------
  var wf = $('[data-wpfilter]');
  if (wf) {
    var lv = '', rule = false;
    var apply = function () {
      $$('.wp-card').forEach(function (c) {
        c.hidden = (lv && c.dataset.lv !== lv) || (rule && c.dataset.rule !== '1');
      });
    };
    $$('[data-lv]', wf).forEach(function (b) {
      b.addEventListener('click', function () {
        lv = b.dataset.lv;
        $$('[data-lv]', wf).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
        apply();
      });
    });
    var rb = $('[data-rulef]', wf);
    rb.addEventListener('click', function () { rule = !rule; rb.setAttribute('aria-pressed', String(rule)); apply(); });
  }

  // ---------- 지역 페이지: 페이지 안에서 찾기 ----------
  var page = $('[data-plpage]');
  if (page) {
    var inp = $('[data-plq]', page);
    inp.addEventListener('input', function () {
      var v = norm(inp.value), shown = 0;
      $$('.pl-item', page).forEach(function (li) { var on = !v || norm(li.dataset.n).indexOf(v) > -1; li.hidden = !on; if (on) shown++; });
      $$('.pl-city', page).forEach(function (h) { var ul = h.nextElementSibling; h.hidden = ul && !$$('.pl-item', ul).some(function (li) { return !li.hidden; }); if (ul) ul.hidden = h.hidden; });
      $('[data-plempty]', page).hidden = shown > 0;
    });
  }

  // ---------- 전국 찾기 ----------
  var hub = $('[data-plhub]');
  if (hub) {
    var data = null, group = '';
    var q = function (s) { return encodeURIComponent(s); };
    var li = function (x) {
      var nv = x.nv || 'https://map.naver.com/p/search/' + q(x.n + ' ' + x.a);
      var kk = x.kk || 'https://map.kakao.com/link/search/' + q(x.n + ' ' + x.a);
      var gg = x.gg || 'https://www.google.com/maps/search/?api=1&query=' + q(x.n + ' ' + x.a);
      return '<li class="pl-item"><div class="pl-top"><b class="pl-n">' + esc(x.n) + '</b><span class="pl-k pl-k-' + x.g + '">' + esc(x.k) + '</span></div>' +
        '<p class="pl-a"><svg class="ico" aria-hidden="true"><use href="#i-pin"/></svg>' + esc(x.a) + '</p>' + (x.m ? '<p class="pl-m">' + esc(x.m) + '</p>' : '') +
        '<p class="pl-links">' + (x.t ? '<a href="tel:' + esc(x.t.replace(/[^0-9]/g, '')) + '">' + esc(x.t) + '</a>' : '') +
        '<a href="' + esc(nv) + '" target="_blank" rel="noopener nofollow">네이버지도</a><a href="' + esc(kk) + '" target="_blank" rel="noopener nofollow">카카오맵</a><a href="' + esc(gg) + '" target="_blank" rel="noopener nofollow">구글지도</a>' +
        (x.src ? '<a class="pl-src" href="' + esc(x.src) + '" target="_blank" rel="noopener nofollow">근거: ' + esc(x.basis) + '</a>' : '') + '</p></li>';
    };
    var input = $('[data-plq]', hub), res = $('[data-plres]', hub), regs = $('[data-plregions]', hub);
    var run = function () {
      var v = norm(input.value);
      if (!v && !group) { res.hidden = true; regs.hidden = false; return; }
      var go = function () {
        var list = data.places.filter(function (x) {
          return (!group || x.g === group) && (!v || norm(x.r + x.c + x.n + x.a + x.b).indexOf(v) > -1);
        });
        res.hidden = false; regs.hidden = true;
        $('[data-plcount]', hub).textContent = list.length ? list.length + '곳을 찾았어요' + (list.length > 80 ? '. 앞의 80곳만 보여요. 지역이나 동네 이름을 더 넣어 보세요.' : '.') : '찾는 곳이 없어요. 시·군·구나 역 이름으로 찾아보세요.';
        $('[data-pllist]', hub).innerHTML = list.slice(0, 80).map(li).join('');
      };
      if (data) go();
      else fetch('/data/places.json').then(function (r) { return r.json(); }).then(function (j) { data = j; go(); });
    };
    var t = null;
    input.addEventListener('input', function () { clearTimeout(t); t = setTimeout(run, 150); });
    $$('[data-plg]', hub).forEach(function (b) {
      b.addEventListener('click', function () {
        group = b.dataset.plg;
        $$('[data-plg]', hub).forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
        run();
      });
    });
    var pre = new URLSearchParams(location.search).get('q');
    if (pre) { input.value = pre; run(); }
  }
})();
