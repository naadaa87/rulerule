/* 룰룰 재미 기능: 오늘의 미션·퀴즈·빙고, 배지 도감, 플레이 기록, 매장, 게임 페이지 함께하기, 사이트 공지 */
(function () {
  'use strict';
  var RS = window.RS;
  if (!RS) return;
  var $ = RS.$, $$ = RS.$$, esc = RS.esc;
  var G = window.RRG;
  var params = new URLSearchParams(location.search);
  var ico = function (id) { return '<svg class="ico" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  function api(path, opt) {
    opt = opt || {};
    var init = { method: opt.method || 'GET', credentials: 'same-origin', headers: {} };
    if (opt.body !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    return fetch('/api/' + path, init).then(function (r) {
      return r.json().catch(function () { return { ok: false, message: '서버 응답을 읽지 못했어요.' }; }).then(function (j) { j._status = r.status; return j; });
    }, function () { return { ok: false, _status: 0, message: '인터넷 연결을 확인해 주세요.' }; });
  }
  var RRS = function () { return window.RRS || null; };
  var gain = function (g) { var r = RRS(); if (r && g) r.gain(g); };
  var me = function (force) { var r = RRS(); return r ? r.me(force) : api('me').then(function (j) { return j.ok ? j.user : null; }); };
  var who = function (o) { var r = RRS(); return r ? r.who(o) : esc(o.nick || ''); };
  var loginHref = function () { return '/account/?next=' + encodeURIComponent(location.pathname + location.search + location.hash); };
  function msg(el, text, bad) { if (!el) return; el.textContent = text || ''; el.className = 'form-msg' + (bad ? ' err' : text ? ' ok' : ''); }
  var gameMap = null;
  function games() {
    if (gameMap) return Promise.resolve(gameMap);
    return RS.loadGames().then(function (d) { gameMap = { _list: d.games }; d.games.forEach(function (g) { gameMap[g.s] = g; }); return gameMap; }).catch(function () { gameMap = { _list: [] }; return gameMap; });
  }
  function md(day) { return Number(day.slice(5, 7)) + '월 ' + Number(day.slice(8, 10)) + '일'; }
  function kstToday() { return new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); }
  var RES = { win: '이겼어요', lose: '졌어요', draw: '비겼어요', coop_win: '다 같이 성공', coop_lose: '다 같이 실패', fun: '승패 없이 즐겼어요' };
  var KINDS = { cafe: '보드게임카페', unmanned: '무인·24시 보드게임카페', partyroom: '파티룸·게임파티룸', etc: '그 밖의 공간' };
  var REGIONS = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  var regionOpts = function (sel, empty) { return (empty ? '<option value="">' + empty + '</option>' : '') + REGIONS.map(function (r) { return '<option' + (r === sel ? ' selected' : '') + '>' + r + '</option>'; }).join(''); };
  function bar(n, goal) { var p = Math.min(100, Math.round((n / goal) * 100)); return '<span class="qbar" role="progressbar" aria-valuemin="0" aria-valuemax="' + goal + '" aria-valuenow="' + n + '"><i style="width:' + p + '%"></i></span>'; }

  // 게임 이름을 적으면 골라 주는 작은 입력 칸 (여러 개 고르기)
  function gamePick(box, initial, max, gm) {
    var chosen = String(initial || '').split(',').filter(function (s) { return gm[s]; });
    var id = 'gp' + Math.random().toString(36).slice(2, 7);
    box.innerHTML = '<div class="gpick"><div class="gpick-chips" data-chips></div><input class="gpick-in" list="' + id + '" placeholder="게임 이름을 적고 골라요' + (max > 1 ? ' (최대 ' + max + '개)' : '') + '" aria-label="게임 고르기" data-gin><datalist id="' + id + '">' + gm._list.map(function (g) { return '<option value="' + esc(g.n) + '">'; }).join('') + '</datalist></div>';
    var chips = $('[data-chips]', box), input = $('[data-gin]', box);
    function paint() {
      chips.innerHTML = chosen.map(function (s) { return '<button type="button" class="pill pill-sm" data-rm="' + s + '">' + esc(gm[s].n) + ' ×</button>'; }).join('');
      $$('[data-rm]', chips).forEach(function (b) { b.addEventListener('click', function () { chosen = chosen.filter(function (x) { return x !== b.dataset.rm; }); paint(); }); });
      input.disabled = chosen.length >= max;
    }
    function add() {
      var v = input.value.trim();
      var g = gm._list.filter(function (x) { return x.n === v || (x.a || []).indexOf(v) >= 0; })[0];
      if (g && chosen.indexOf(g.s) < 0 && chosen.length < max) { chosen.push(g.s); input.value = ''; paint(); }
    }
    input.addEventListener('change', add);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    paint();
    return { get: function () { return chosen.slice(); } };
  }

  // ---------- 사이트 공지 띠 ----------
  (function banner() {
    if (document.body.classList.contains('admin-page')) return;
    var KEY = 'rr-site', now = Date.now(), cached = null;
    try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { cached = null; }
    var get = cached && now - cached.t < 10 * 60e3 ? Promise.resolve(cached.d) : api('site').then(function (j) { try { sessionStorage.setItem(KEY, JSON.stringify({ t: now, d: j })); } catch (e) { /* 넘어감 */ } return j; });
    get.then(function (j) {
      if (!j || !j.ok || !j.banner || !j.banner.text) return;
      var bn = j.banner, sig = 'rr-bn-' + (bn.at || bn.text).slice(0, 24);
      try { if (localStorage.getItem(sig)) return; } catch (e) { /* 넘어감 */ }
      var el = document.createElement('div');
      el.className = 'site-banner tone-' + (bn.tone || 'info');
      el.innerHTML = '<div class="wrap"><p>' + (bn.link ? '<a href="' + esc(bn.link) + '">' + esc(bn.text) + '</a>' : esc(bn.text)) + '</p><button type="button" class="icon-btn" aria-label="공지 닫기">' + ico('i-close') + '</button></div>';
      var main = document.getElementById('main');
      if (!main) return;
      main.parentNode.insertBefore(el, main);
      $('button', el).addEventListener('click', function () { el.remove(); try { localStorage.setItem(sig, '1'); } catch (e) { /* 넘어감 */ } });
    });
  })();

  var root = $('[data-cm]');
  var kind = root ? root.dataset.cm : '';
  var body = function () { return $('[data-cm-body]'); };

  // ---------- 오늘의 미션·퀴즈·빙고 ----------
  function quizBox(box, u) {
    api('quiz').then(function (q) {
      if (!q.ok) { box.innerHTML = '<p class="muted">' + esc(q.message || '퀴즈를 불러오지 못했어요.') + '</p>'; return; }
      var head = '<h2 class="h2" id="quiz">' + ico('i-book') + '오늘의 룰 퀴즈</h2><p class="muted small">' + md(q.day) + ' 문제예요. 모두에게 같은 세 문제가 나오고 자정에 바뀌어요.' + (u ? (q.done ? ' 오늘은 이미 풀었어요. 다시 풀어도 점수는 그대로예요.' : ' 풀면 +' + G.RULES.quiz_day[0] + '점, 다 맞히면 +' + G.RULES.quiz_perfect[0] + '점을 더 받아요.') : ' <a href="' + loginHref() + '">로그인</a>하면 점수도 받아요.') + '</p>';
      box.innerHTML = head + '<form data-qform>' + q.questions.map(function (x, i) {
        return '<fieldset class="dq"><legend><span class="dq-n">' + (i + 1) + '</span>' + esc(x.q) + ' <a class="dq-g" href="/stories/' + x.s + '/">' + esc(x.n) + '</a></legend>' +
          x.o.map(function (o, k) { return '<label class="dq-o"><input type="radio" name="q' + i + '" value="' + k + '" required><span>' + esc(o) + '</span></label>'; }).join('') + '<p class="dq-why" hidden></p></fieldset>';
      }).join('') + '<p class="form-msg" role="status"></p><button class="btn btn-main" type="submit">채점하기</button></form>';
      var f = $('[data-qform]', box);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var ans = [0, 1, 2].map(function (i) { var c = f.querySelector('input[name=q' + i + ']:checked'); return c ? Number(c.value) : -1; });
        if (ans.indexOf(-1) > -1) { msg($('.form-msg', f), '세 문제에 모두 답해 주세요.', true); return; }
        var btn = $('button[type=submit]', f); btn.disabled = true;
        api('quiz', { method: 'POST', body: { answers: ans } }).then(function (r) {
          if (!r.ok) { btn.disabled = false; msg($('.form-msg', f), r.message, true); return; }
          $$('.dq', f).forEach(function (fs, i) {
            var res = r.results[i];
            fs.classList.add(res.ok ? 'is-ok' : 'is-bad');
            $$('.dq-o', fs).forEach(function (l, k) { if (k === res.a) l.classList.add('right'); $('input', l).disabled = true; });
            var w = $('.dq-why', fs); w.hidden = false; w.textContent = (res.ok ? '맞았어요. ' : '아쉬워요. ') + res.why;
          });
          var total = r.dist ? Object.keys(r.dist).reduce(function (a, k) { return a + r.dist[k]; }, 0) : 0;
          var same = r.dist && r.dist[String(r.score)] ? Math.round((r.dist[String(r.score)] / total) * 100) : 0;
          btn.remove();
          msg($('.form-msg', f), r.score + '문제 맞혔어요.' + (total > 4 ? ' 지금까지 푼 사람 가운데 ' + same + '%가 같은 점수예요.' : '') + (r.already ? ' 오늘 점수는 이미 받았어요.' : ''));
          if (r.gain) gain(r.gain);
          if (r.gain && kind === 'missions') setTimeout(loadMissions, 600);
        });
      });
    });
  }
  var loadMissions = function () {};
  function pageMissions() {
    var b = body();
    b.innerHTML = '<div data-ms><p class="muted cm-loading">불러오는 중이에요</p></div><section class="quest-card quiz-card" data-quiz></section>';
    loadMissions = function () {
      Promise.all([api('missions'), me()]).then(function (r) {
        var m = r[0], u = r[1], box = $('[data-ms]', b);
        if (!m.ok) { box.innerHTML = '<p class="notice">' + esc(m.message) + '</p>'; return; }
        if (m.gain) gain(m.gain);
        var todayDone = m.today.filter(function (x) { return x.done; }).length;
        var weekDone = m.weekly.filter(function (x) { return x.done; }).length;
        var lineSet = {};
        (m.lines || []).forEach(function (ln) { ln.forEach(function (c) { lineSet[c] = 1; }); });
        var item = function (x) { return '<li class="ms-item' + (x.done ? ' done' : '') + '"><span class="ms-dot" aria-hidden="true">' + (x.done ? ico('i-check') : '') + '</span><span class="ms-t"><a href="' + x.link + '">' + esc(x.label) + '</a>' + (x.goal > 1 ? bar(x.n, x.goal) : '') + '</span><span class="ms-n">' + x.n + ' / ' + x.goal + '</span></li>'; };
        var mon = Number(m.month.slice(5));
        box.innerHTML = (u ? '' : '<div class="cm-login-card"><p>미션은 누구나 볼 수 있지만, 진행 상황과 보너스 점수는 로그인해야 기록돼요.</p><div class="row-btns"><a class="btn btn-main" href="' + loginHref() + '">로그인</a><a class="btn btn-sub" href="/account/?mode=signup&next=/community/missions/">회원가입</a></div></div>') +
          (u && !u.checked ? '<div class="quest-checkin"><p><b>오늘 출석부터 할까요?</b> 출석도 오늘의 미션 가운데 하나예요.</p><button type="button" class="btn btn-coral" data-ck>출석 체크 +' + G.RULES.checkin[0] + '점</button></div>' : '') +
          '<div class="quest-grid"><section class="quest-card"><h2 class="h2">' + ico('i-target') + '오늘의 미션 <span class="q-count">' + todayDone + ' / 3</span></h2><p class="muted small">' + md(m.day) + ' 미션이에요. 세 개를 모두 하면 +' + G.RULES.mission_day[0] + '점 보너스' + (m.bonus.day ? '를 받았어요.' : '를 받아요.') + '</p><ul class="ms-list">' + m.today.map(item).join('') + '</ul>' + (m.bonus.day ? '<p class="status status-ok">' + ico('i-check') + '<span>오늘의 미션 완료! 내일 새 미션이 열려요.</span></p>' : '') + '</section>' +
          '<section class="quest-card"><h2 class="h2">' + ico('i-trophy') + '이번 주 도전 <span class="q-count">' + weekDone + ' / 3</span></h2><p class="muted small">' + md(m.week.from) + '(월)부터 ' + md(m.week.to) + '(일)까지예요. 세 개를 모두 하면 +' + G.RULES.mission_week[0] + '점.</p><ul class="ms-list">' + m.weekly.map(item).join('') + '</ul>' + (m.bonus.week ? '<p class="status status-ok">' + ico('i-check') + '<span>이번 주 도전 완료! 다음 주 월요일에 새 도전이 열려요.</span></p>' : '') + '</section></div>' +
          '<section class="quest-card bingo-card"><div class="sec-row"><h2 class="h2" style="margin:0">' + ico('i-grid') + mon + '월의 빙고</h2><span class="q-count">' + (m.bonus.lines || 0) + '줄 완성</span></div><p class="muted small">칸마다 이달의 목표가 있어요. 가로, 세로, 대각선으로 한 줄을 채우면 +' + G.RULES.bingo_line[0] + '점, 아홉 칸을 모두 채우면 +' + G.RULES.bingo_full[0] + '점. 칸의 자리는 달마다 바뀌어요.</p>' +
          '<div class="bingo" role="list">' + m.bingo.map(function (x, i) { return '<div role="listitem" class="bingo-cell' + (x.done ? ' done' : '') + (lineSet[i] ? ' line' : '') + '"><b>' + esc(x.label) + '</b><span>' + x.n + ' / ' + x.goal + '</span>' + bar(x.n, x.goal) + '</div>'; }).join('') + '</div></section>';
        var ck = $('[data-ck]', box);
        if (ck) ck.addEventListener('click', function () {
          ck.disabled = true;
          api('checkin', { method: 'POST' }).then(function (x) { if (!x.ok) { ck.disabled = false; RS.toast(x.message); return; } if (!x.already) gain(x.gain); me(true).then(loadMissions); });
        });
      });
    };
    loadMissions();
    me().then(function (u) { quizBox($('[data-quiz]', b), u); });
  }

  // ---------- 배지 도감 (빌드한 칸에 내 상태와 희귀도를 얹어요) ----------
  function pageBadges() {
    Promise.all([api('badges'), me()]).then(function (r) {
      var j = r[0], u = r[1];
      if (!j.ok) return;
      var mine = {};
      (j.mine || []).forEach(function (x) { mine[x.badge] = x.created_at; });
      var got = 0;
      $$('[data-bk]').forEach(function (cell) {
        var k = cell.dataset.bk, st = j.stats[k] || { n: 0, pct: 0 }, has = !!mine[k];
        if (has) got++;
        cell.classList.toggle('have', has);
        cell.classList.toggle('lock', !!u && !has);
        var b = G.BY[k];
        var ic = $('.badge-ico', cell);
        if (ic && b) ic.outerHTML = G.badge(b, 56, !!u && !has);
        $('[data-pct]', cell).textContent = j.total ? (st.n ? '회원 ' + st.pct + '%가 받았어요' : '아직 받은 사람이 없어요') : '';
        if (has) $('[data-got]', cell).textContent = '받음 · ' + md(new Date(new Date(mine[k]).getTime() + 9 * 3600e3).toISOString().slice(0, 10));
      });
      var sum = $('[data-bsum]');
      if (sum) sum.innerHTML = u ? '<b>' + esc(u.nick) + '</b>님은 배지 <b>' + got + '</b>개를 모았어요. 모두 ' + G.BADGES.length + '개예요. <a href="/account/">대표 배지 고르기</a>' : '<a href="' + loginHref() + '">로그인</a>하면 내가 받은 배지가 표시돼요.';
    });
  }

  // ---------- 플레이 기록 ----------
  function playRow(p, gm) {
    var g = gm[p.slug];
    return '<li class="play" data-pid="' + p.id + '"><a class="play-g" href="/games/' + p.slug + '/">' + (g ? '<span class="tile tile-sm" data-g="' + g.g + '" aria-hidden="true"><span>' + esc(RS.firstSyl ? RS.firstSyl(g.n) : g.n.charAt(0)) + '</span></span>' : '') + '<b>' + esc(g ? g.n : p.slug) + '</b></a>' +
      '<p class="play-meta">' + who(p) + '<span>' + md(p.day) + '</span>' + (p.players ? '<span>' + p.players + '명</span>' : '') + (p.result ? '<span class="res res-' + p.result + '">' + esc(RES[p.result] || '') + '</span>' : '') + (p.score ? '<span>' + esc(p.score) + '</span>' : '') + (p.store_name ? '<a href="/stores/view/?id=' + p.store_id + '">' + ico('i-store') + esc(p.store_name) + '</a>' : '') + (p.event_id ? '<a href="/community/event/?id=' + p.event_id + '">일정 보기</a>' : '') + '</p>' +
      (p.memo ? '<p class="play-memo">' + esc(p.memo) + '</p>' : '') + (p.mine ? '<button type="button" class="link-btn" data-pdel="' + p.id + '">지우기</button>' : '') + '</li>';
  }
  function pagePlays() {
    var b = body();
    var state = { mine: params.get('mine') === '1', user: params.get('user') || '', slug: params.get('slug') || '', event: params.get('event') || '', store: params.get('store') || '', page: 1 };
    Promise.all([me(), games(), api('stores')]).then(function (r) {
      var u = r[0], gm = r[1], stores = r[2] && r[2].ok ? r[2].stores : [];
      var today = kstToday();
      b.innerHTML = (u ? '<form class="cm-form play-form" id="new" data-pform><h2 class="h2">' + ico('i-pen') + '오늘 한 게임 기록하기</h2><p class="muted small">기록을 남기면 +' + G.RULES.playlog[0] + '점, 그 게임에 ‘해 봤어요’도 함께 체크돼요. ' + (state.event ? '이 기록은 정모·번개 일정과 함께 묶여요.' : '') + '</p>' +
        '<div class="field"><span>어떤 게임을 했나요?</span><div data-gp></div></div>' +
        '<div class="field-row"><label class="field"><span>날짜</span><input type="date" name="day" max="' + today + '" value="' + today + '" required></label><label class="field"><span>인원 (선택)</span><input type="number" name="players" min="1" max="30" placeholder="4"></label></div>' +
        '<div class="field"><span>결과 (선택)</span><div class="chips" role="radiogroup" aria-label="결과" data-res>' + Object.keys(RES).map(function (k) { return '<button type="button" class="chip" role="radio" aria-checked="false" data-r="' + k + '">' + RES[k] + '</button>'; }).join('') + '</div></div>' +
        '<div class="field-row"><label class="field"><span>점수·기록 (선택)</span><input name="score" maxlength="40" placeholder="예: 87점으로 1등, 3라운드 만에 끝"></label>' +
        (stores.length ? '<label class="field"><span>어디서 했나요? (선택)</span><select name="store"><option value="0">고르지 않음</option>' + stores.map(function (s) { return '<option value="' + s.id + '"' + (String(s.id) === state.store ? ' selected' : '') + '>' + esc(s.name) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
        '<label class="field"><span>한 줄 메모 (선택)</span><input name="memo" maxlength="200" placeholder="예: 처음 해 본 친구가 이겼어요. 다음엔 확장판으로!"></label>' +
        '<p class="form-msg" role="status"></p><button class="btn btn-main" type="submit">기록 남기기</button></form>' : '<div class="cm-login-card"><p>로그인하면 한 게임을 날짜, 인원, 결과와 함께 기록할 수 있어요. 기록이 쌓이면 ‘기록광’ 배지도 받아요.</p><div class="row-btns"><a class="btn btn-main" href="' + loginHref() + '">로그인</a></div></div>') +
        '<div class="sec-row"><h2 class="h2" data-ptitle>모두의 플레이 기록</h2><div class="chips"><button type="button" class="chip" aria-pressed="' + (!state.mine) + '" data-scope="all">모두</button>' + (u ? '<button type="button" class="chip" aria-pressed="' + state.mine + '" data-scope="mine">내 기록</button>' : '') + '</div></div>' +
        '<div class="play-top" data-ptop></div><ul class="plays" data-plist><li class="muted">불러오는 중이에요</li></ul><div data-pager></div>';
      var form = $('[data-pform]', b), pick = null, res = '';
      if (form) {
        pick = gamePick($('[data-gp]', form), state.slug, 1, gm);
        $$('[data-r]', form).forEach(function (c) { c.addEventListener('click', function () { var on = c.getAttribute('aria-checked') !== 'true'; res = on ? c.dataset.r : ''; $$('[data-r]', form).forEach(function (x) { x.setAttribute('aria-checked', String(x === c && on)); }); }); });
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          var m = $('.form-msg', form), slug = pick.get()[0];
          if (!slug) { msg(m, '어떤 게임을 했는지 골라 주세요.', true); return; }
          var btn = $('button[type=submit]', form); btn.disabled = true;
          api('plays', { method: 'POST', body: { slug: slug, day: form.day.value, players: form.players.value, result: res, score: form.score.value, memo: form.memo.value, event: state.event, store: form.store ? form.store.value : 0 } }).then(function (j) {
            btn.disabled = false;
            if (!j.ok) { msg(m, j.message, true); return; }
            gain(j.gain);
            msg(m, j.name + ' 기록을 남겼어요.' + (j.marked ? ' 해 봤어요에도 체크했어요.' : ''));
            form.players.value = ''; form.score.value = ''; form.memo.value = '';
            state.page = 1; load();
          });
        });
      }
      $$('[data-scope]', b).forEach(function (c) { c.addEventListener('click', function () { state.mine = c.dataset.scope === 'mine'; state.user = ''; $$('[data-scope]', b).forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); }); state.page = 1; load(); }); });
      function load() {
        var q = 'plays?page=' + state.page + (state.mine ? '&mine=1' : '') + (state.user ? '&user=' + encodeURIComponent(state.user) : '') + (state.slug && !form ? '&slug=' + state.slug : '') + (state.event ? '&event=' + state.event : '') + (state.store ? '&store=' + state.store : '');
        api(q).then(function (j) {
          var list = $('[data-plist]', b);
          $('[data-ptitle]', b).textContent = state.mine ? '내 플레이 기록' : state.user ? state.user + '님의 플레이 기록' : state.event ? '이 일정의 플레이 기록' : '모두의 플레이 기록';
          if (!j.ok) { list.innerHTML = '<li class="notice">' + esc(j.message) + '</li>'; return; }
          $('[data-ptop]', b).innerHTML = j.top.length ? '<p class="small muted">' + (state.mine ? '내가 많이 한 게임' : '많이 기록된 게임') + '</p><p>' + j.top.map(function (t) { var g = gm[t.slug]; return g ? '<a class="pill pill-sm" href="/games/' + t.slug + '/">' + esc(g.n) + ' ' + t.n + '</a>' : ''; }).join('') + '</p>' : '';
          list.innerHTML = j.plays.length ? j.plays.map(function (p) { return playRow(p, gm); }).join('') : '<li class="cm-empty"><p>아직 기록이 없어요. 오늘 한 게임을 첫 기록으로 남겨 보세요.</p></li>';
          var pages = Math.ceil(j.total / j.per);
          $('[data-pager]', b).innerHTML = pages > 1 ? '<nav class="pager">' + (j.page > 1 ? '<button type="button" class="btn btn-sub btn-sm" data-go="' + (j.page - 1) + '">이전</button>' : '') + '<span>' + j.page + ' / ' + pages + '</span>' + (j.page < pages ? '<button type="button" class="btn btn-sub btn-sm" data-go="' + (j.page + 1) + '">다음</button>' : '') + '</nav>' : '';
          $$('[data-go]', b).forEach(function (x) { x.addEventListener('click', function () { state.page = Number(x.dataset.go); load(); }); });
          $$('[data-pdel]', list).forEach(function (x) {
            x.addEventListener('click', function () {
              if (!confirm('이 기록을 지울까요? 받은 점수도 함께 빠져요.')) return;
              api('plays/' + x.dataset.pdel, { method: 'DELETE' }).then(function (k) { if (k.ok) load(); else RS.toast(k.message); });
            });
          });
        });
      }
      load();
      if (location.hash === '#new' && form) setTimeout(function () { form.scrollIntoView({ block: 'start' }); }, 80);
    });
  }

  // ---------- 매장 ----------
  function storeCard(s, gm) {
    var gl = String(s.games || '').split(',').filter(Boolean);
    return '<a class="scard" href="/stores/view/?id=' + s.id + '"><span class="scard-top"><span class="badge">' + esc(s.region) + ' · ' + esc(s.area) + '</span><span class="muted small">' + esc(KINDS[s.kind] || '') + '</span></span>' +
      '<span class="scard-t">' + ico('i-store') + esc(s.name) + '</span><span class="scard-d">' + esc(s.intro || '') + '</span>' +
      (gl.length ? '<span class="scard-g">' + gl.map(function (x) { return gm[x] ? '<span class="pill pill-sm">' + esc(gm[x].n) + '</span>' : ''; }).join('') + (s.gameCount > gl.length ? '<span class="muted small">외 ' + (s.gameCount - gl.length) + '개</span>' : '') + '</span>' : '') +
      '<span class="scard-foot">' + (s.upcoming ? '<span class="tag tag-teal">다가오는 일정 ' + s.upcoming + '</span>' : '') + (s.plays ? '<span class="muted small">플레이 기록 ' + s.plays + '</span>' : '') + (s.perk ? '<span class="tag tag-butter">룰룰 회원 혜택</span>' : '') + '</span></a>';
  }
  function pageStores() {
    var b = body();
    var state = { region: params.get('region') || '', kind: params.get('kind') || '', game: params.get('game') || '', q: '', page: 1 };
    games().then(function (gm) {
      b.innerHTML = '<div class="cm-filter"><label class="field field-inline"><span>지역</span><select data-f="region">' + regionOpts(state.region, '전체 지역') + '</select></label>' +
        '<div class="chips" role="radiogroup" aria-label="종류">' + [['', '전체']].concat(Object.keys(KINDS).map(function (k) { return [k, KINDS[k].split('·')[0]]; })).map(function (k) { return '<button type="button" class="chip" role="radio" aria-checked="' + (state.kind === k[0]) + '" data-kind="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
        '<form class="cm-search" data-search><label class="sr" for="st-q">매장 찾기</label><input id="st-q" type="search" placeholder="매장 이름, 동네, 역 이름" maxlength="30"><button class="btn btn-sub btn-sm" type="submit">찾기</button></form></div>' +
        (state.game && gm[state.game] ? '<p class="cm-gamefilter"><a class="pill" href="/games/' + state.game + '/">' + esc(gm[state.game].n) + '</a> 있는 매장만 보고 있어요. <a href="/stores/">전체 보기</a></p>' : '') +
        '<p class="pl-promo">' + ico('i-pin') + '<span>여기는 룰룰에 직접 등록한 매장이에요. 전국 보드게임카페와 도서관 보드게임 대출까지 찾으려면 <a href="/places/">전국 보드게임 공간 찾기</a>를 보세요.</span></p>' +
        '<div data-list><p class="muted">불러오는 중이에요</p></div>' +
        '<aside class="tip-box store-cta"><h2 class="h3">' + ico('i-store') + '매장을 운영하고 계신가요?</h2><p>보드게임카페, 무인 보드게임카페, 게임 파티룸을 룰룰에 무료로 올릴 수 있어요. 보유 게임을 적어 두면 게임 페이지의 ‘이 게임을 할 수 있는 매장’에 나오고, 번개를 여는 사람이 만날 곳으로 고를 수 있어요.</p><a class="btn btn-main" href="/stores/apply/">매장 등록 신청</a></aside>';
      var list = $('[data-list]', b);
      function load() {
        api('stores?page=' + state.page + (state.region ? '&region=' + encodeURIComponent(state.region) : '') + (state.kind ? '&kind=' + state.kind : '') + (state.game ? '&game=' + state.game : '') + (state.q ? '&q=' + encodeURIComponent(state.q) : '')).then(function (j) {
          if (!j.ok) { list.innerHTML = '<p class="notice">' + esc(j.message) + '</p>'; return; }
          list.innerHTML = j.stores.length ? '<div class="scards">' + j.stores.map(function (s) { return storeCard(s, gm); }).join('') + '</div>' : '<div class="cm-empty"><p>조건에 맞는 매장이 아직 없어요.</p></div>';
        });
      }
      $('[data-f=region]', b).addEventListener('change', function (e) { state.region = e.target.value; load(); });
      $$('[data-kind]', b).forEach(function (c) { c.addEventListener('click', function () { state.kind = c.dataset.kind; $$('[data-kind]', b).forEach(function (x) { x.setAttribute('aria-checked', String(x === c)); }); load(); }); });
      $('[data-search]', b).addEventListener('submit', function (e) { e.preventDefault(); state.q = $('#st-q').value.trim(); load(); });
      load();
    });
  }
  function pageStore() {
    var b = body(), id = Number(params.get('id'));
    if (!id) { b.innerHTML = '<div class="cm-empty"><p>매장 주소가 잘못됐어요.</p><p><a class="btn btn-sub" href="/stores/">매장 목록</a></p></div>'; return; }
    Promise.all([api('stores/' + id), games()]).then(function (r) {
      var j = r[0], gm = r[1];
      if (!j.ok) { b.innerHTML = '<div class="cm-empty"><p>' + esc(j.message) + '</p><p><a class="btn btn-sub" href="/stores/">매장 목록</a></p></div>'; return; }
      var s = j.store, gl = String(s.games || '').split(',').filter(function (x) { return gm[x]; });
      document.title = s.name + ' - 룰룰 매장';
      var STS = { pending: '운영팀이 확인하고 있어요. 확인이 끝나면 모두에게 보여요.', rejected: '다시 확인이 필요해요. 정보를 고쳐서 다시 신청해 주세요.', hidden: '운영팀이 가린 매장이에요.' };
      b.innerHTML = (s.mine && s.status && s.status !== 'ok' ? '<p class="notice">' + esc(STS[s.status] || '') + '</p>' : '') +
        '<article class="cm-article store-view"><p class="cm-kicker"><span class="badge">' + esc(s.region) + ' · ' + esc(s.area) + '</span><span class="muted">' + esc(KINDS[s.kind] || '') + '</span></p>' +
        '<h1 class="cm-title">' + esc(s.name) + '</h1>' +
        '<dl class="cm-facts">' + (s.address ? '<div><dt>' + ico('i-pin') + '주소</dt><dd>' + esc(s.address) + '</dd></div>' : '') + (s.hours ? '<div><dt>' + ico('i-time') + '영업 시간</dt><dd>' + esc(s.hours) + '</dd></div>' : '') + (s.price ? '<div><dt>이용 요금</dt><dd>' + esc(s.price) + '</dd></div>' : '') + (s.perk ? '<div><dt>' + ico('i-star') + '회원 혜택</dt><dd>' + esc(s.perk) + '</dd></div>' : '') + '</dl>' +
        '<div class="cm-text">' + esc(s.intro) + '</div>' +
        '<div class="cm-actions"><a class="btn btn-main" href="/community/write/?t=event&quick=1&store=' + s.id + '">' + ico('i-cal') + '여기서 번개 열기</a><a class="btn btn-sub" href="/community/plays/?store=' + s.id + '#new">' + ico('i-pen') + '여기서 한 게임 기록</a>' +
        (s.link ? '<a class="btn btn-ghost" href="' + esc(s.link) + '" target="_blank" rel="noopener nofollow">매장 안내 페이지</a>' : '') + '<button type="button" class="btn btn-ghost" data-share>링크 보내기</button>' + (s.mine ? '<a class="btn btn-ghost" href="/stores/apply/?id=' + s.id + '">매장 정보 고치기</a>' : '') + '</div></article>' +
        '<section class="cm-sub"><h2 class="h2">보유 게임 <span class="muted small">' + gl.length + '개 (룰룰 하는법 있는 게임)</span></h2>' + (gl.length ? '<p class="store-games">' + gl.map(function (x) { return '<a class="pill pill-sm" href="/games/' + x + '/">' + esc(gm[x].n) + '</a>'; }).join('') + '</p>' : '<p class="muted">아직 적힌 게임이 없어요.</p>') + (s.more_games ? '<p class="small muted">그 밖에: ' + esc(s.more_games) + '</p>' : '') + '<p class="small muted">보유 게임은 매장이 직접 적은 정보예요. 방문 전에 매장에 한 번 더 확인해 주세요.</p></section>' +
        '<section class="cm-sub"><div class="sec-row"><h2 class="h2">이 매장의 다가오는 일정</h2><a class="more-link" href="/community/events/?store=' + s.id + '">모두 보기</a></div>' + (j.events.length ? '<ul class="list">' + j.events.map(function (e) { return '<li><a href="/community/event/?id=' + e.id + '">' + esc(e.title) + '</a> <span class="muted small">' + md(e.starts_at.slice(0, 10)) + ' ' + e.starts_at.slice(11) + ' · ' + e.attendee_count + '/' + e.max_people + '명' + (e.newbie ? ' · 처음이어도 괜찮아요' : '') + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">잡힌 일정이 없어요. 첫 번개를 열어 보세요.</p>') + '</section>' +
        '<section class="cm-sub"><h2 class="h2">여기서 많이 한 게임</h2>' + (j.popular.length ? '<p>' + j.popular.map(function (p) { return gm[p.slug] ? '<a class="pill pill-sm" href="/games/' + p.slug + '/">' + esc(gm[p.slug].n) + ' ' + p.n + '</a>' : ''; }).join('') + '</p>' : '<p class="muted">아직 기록이 없어요.</p>') +
        (j.plays.length ? '<ul class="plays">' + j.plays.map(function (p) { return playRow(p, gm); }).join('') + '</ul>' : '') + '</section>';
      $('[data-share]', b).addEventListener('click', function () { RS.shareOrCopy({ title: s.name, text: s.region + ' ' + s.area + ' ' + (KINDS[s.kind] || ''), url: location.href }); });
    });
  }
  function pageStoreApply() {
    var b = body(), id = Number(params.get('id')) || 0;
    Promise.all([me(), games(), id ? api('stores/' + id) : Promise.resolve(null)]).then(function (r) {
      var u = r[0], gm = r[1], old = r[2] && r[2].ok ? r[2].store : null;
      if (!u) { b.innerHTML = '<div class="cm-login-card"><p>매장 등록은 로그인한 회원이 신청할 수 있어요. 구글이나 카카오로 3초 만에 가입할 수 있어요.</p><div class="row-btns"><a class="btn btn-main" href="' + loginHref() + '">로그인</a><a class="btn btn-sub" href="/account/?mode=signup&next=/stores/apply/">회원가입</a></div></div>'; return; }
      if (id && (!old || !old.mine)) { b.innerHTML = '<p class="notice">내 매장만 고칠 수 있어요.</p>'; return; }
      old = old || {};
      b.innerHTML = '<form class="cm-form" data-sform><h2 class="h2" style="margin-top:0">' + (id ? '매장 정보 고치기' : '매장 등록 신청') + '</h2>' +
        (id ? '' : '<p class="muted">신청하면 운영팀이 영업 중인 매장인지 확인한 뒤 공개해요. 보통 영업일 기준 1~3일 걸려요. 공개되면 알림으로 알려 드려요.</p>') +
        '<label class="field"><span>매장 이름</span><input name="name" maxlength="30" required value="' + esc(old.name || '') + '" placeholder="예: 룰룰 보드게임카페 홍대점"></label>' +
        '<div class="field-row"><label class="field"><span>종류</span><select name="kind">' + Object.keys(KINDS).map(function (k) { return '<option value="' + k + '"' + (old.kind === k ? ' selected' : '') + '>' + KINDS[k] + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>지역</span><select name="region" required>' + regionOpts(old.region || u.region || '', '골라 주세요') + '</select></label></div>' +
        '<div class="field-row"><label class="field"><span>동네·가까운 역</span><input name="area" maxlength="30" required value="' + esc(old.area || '') + '" placeholder="예: 홍대입구역"></label>' +
        '<label class="field"><span>주소 (선택)</span><input name="address" maxlength="80" value="' + esc(old.address || '') + '" placeholder="도로명 주소"></label></div>' +
        '<div class="field-row"><label class="field"><span>영업 시간 (선택)</span><input name="hours" maxlength="60" value="' + esc(old.hours || '') + '" placeholder="예: 매일 12:00~24:00"></label>' +
        '<label class="field"><span>이용 요금 (선택)</span><input name="price" maxlength="60" value="' + esc(old.price || '') + '" placeholder="예: 1시간 3,000원"></label></div>' +
        '<label class="field"><span>매장 소개</span><textarea name="intro" rows="6" maxlength="1500" required placeholder="분위기, 자리 수, 단체 이용, 주차처럼 손님이 궁금해할 내용을 적어 주세요.">' + esc(old.intro || '') + '</textarea></label>' +
        '<div class="field"><span>보유 게임 (룰룰에 하는법이 있는 게임, 최대 80개)</span><div data-gp></div></div>' +
        '<label class="field"><span>그 밖의 보유 게임 (선택)</span><textarea name="more_games" rows="2" maxlength="400" placeholder="룰룰에 아직 없는 게임은 이름만 적어 주세요.">' + esc(old.more_games || '') + '</textarea></label>' +
        '<label class="field"><span>룰룰 회원 혜택 (선택)</span><input name="perk" maxlength="60" value="' + esc(old.perk || '') + '" placeholder="예: 룰룰 화면을 보여 주면 음료 500원 할인"></label>' +
        '<label class="field"><span>매장 안내 링크 (선택, https)</span><input name="link" maxlength="160" inputmode="url" value="' + esc(old.link || '') + '" placeholder="네이버 플레이스, 인스타그램 등"></label>' +
        (id ? '' : '<label class="field"><span>운영팀에게 남길 말 (선택)</span><textarea name="note" rows="2" maxlength="400" placeholder="매장 확인에 도움이 되는 내용 (사업자 여부 등). 이 내용은 공개되지 않아요."></textarea></label>' +
          '<label class="check"><input type="checkbox" name="agree"><span>입력한 매장 정보가 룰룰에 공개되는 데 동의하고, 사실과 다른 정보는 운영팀이 고치거나 가릴 수 있다는 데 동의해요. (필수)</span></label>') +
        '<label class="hp" aria-hidden="true">비워 두세요<input name="website" tabindex="-1" autocomplete="off"></label>' +
        '<p class="form-msg" role="status"></p><div class="row-btns"><button class="btn btn-main" type="submit">' + (id ? '저장' : '신청하기') + '</button><a class="btn btn-ghost" href="/stores/">취소</a></div></form>';
      var f = $('[data-sform]', b);
      var pick = gamePick($('[data-gp]', f), old.games || '', 80, gm);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var m = $('.form-msg', f), data = { games: pick.get() };
        Array.prototype.forEach.call(f.elements, function (el) { if (el.name) data[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
        var btn = $('button[type=submit]', f); btn.disabled = true; msg(m, '보내는 중이에요');
        api('stores' + (id ? '/' + id : ''), { method: 'POST', body: data }).then(function (j) {
          btn.disabled = false;
          if (!j.ok) { msg(m, j.message, true); return; }
          if (id) { msg(m, '저장했어요.' + (j.status === 'pending' ? ' 운영팀이 다시 확인할게요.' : '')); return; }
          b.innerHTML = '<div class="cm-done"><h2 class="h2">신청을 받았어요</h2><p>운영팀이 확인한 뒤 공개하고 알림으로 알려 드릴게요. 그동안 매장 정보를 고치고 싶으면 내 정보의 ‘내 매장’에서 고칠 수 있어요.</p><p class="row-btns"><a class="btn btn-sub" href="/stores/view/?id=' + j.id + '">신청한 매장 보기</a><a class="btn btn-ghost" href="/account/">내 정보</a></p></div>';
        });
      });
    });
  }

  // ---------- 게임 페이지: 함께하기 (일정, 매장, 기록) ----------
  var meet = $('[data-meet]');
  if (meet) {
    var slug = meet.dataset.meet;
    Promise.all([api('events?game=' + slug), api('stores?game=' + slug), api('plays?slug=' + slug), games()]).then(function (r) {
      var ev = r[0].ok ? r[0].events.slice(0, 3) : [], st = r[1].ok ? r[1].stores.slice(0, 4) : [], pl = r[2].ok ? r[2].plays.slice(0, 3) : [], gm = r[3];
      var name = gm[slug] ? gm[slug].n : '';
      var h = '<div class="meet-grid">' +
        '<div class="meet-box"><h3>' + ico('i-cal') + '같이 할 사람</h3>' + (ev.length ? '<ul class="list">' + ev.map(function (e) { return '<li><a href="/community/event/?id=' + e.id + '">' + esc(e.title) + '</a> <span class="muted small">' + md(e.starts_at.slice(0, 10)) + ' · ' + esc(e.region) + ' · ' + e.attendee_count + '/' + e.max_people + '명</span></li>'; }).join('') + '</ul><a class="more-link" href="/community/events/?game=' + slug + '">일정 더 보기</a>' : '<p class="muted small">이 게임으로 잡힌 일정이 아직 없어요.</p>') + '<a class="btn btn-sub btn-sm" href="/community/write/?t=event&quick=1&game=' + slug + '">' + esc(name) + ' 번개 열기</a></div>' +
        '<div class="meet-box"><h3>' + ico('i-store') + '할 수 있는 매장</h3>' + (st.length ? '<ul class="list">' + st.map(function (s) { return '<li><a href="/stores/view/?id=' + s.id + '">' + esc(s.name) + '</a> <span class="muted small">' + esc(s.region) + ' ' + esc(s.area) + '</span></li>'; }).join('') + '</ul><a class="more-link" href="/stores/?game=' + slug + '">매장 더 보기</a>' : '<p class="muted small">이 게임을 갖춘 매장이 아직 등록되지 않았어요.</p><a class="more-link" href="/stores/apply/">매장 등록 신청</a>') + '</div>' +
        '<div class="meet-box"><h3>' + ico('i-pen') + '최근 플레이 기록</h3>' + (pl.length ? '<ul class="list">' + pl.map(function (p) { return '<li>' + who(p) + ' <span class="muted small">' + md(p.day) + (p.players ? ' · ' + p.players + '명' : '') + (p.result ? ' · ' + (RES[p.result] || '') : '') + '</span>' + (p.memo ? '<br><span class="small">' + esc(p.memo) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p class="muted small">아직 기록이 없어요.</p>') + '<a class="btn btn-sub btn-sm" href="/community/plays/?slug=' + slug + '#new">한 판 기록하기</a></div></div>';
      $('[data-meet-body]', meet).innerHTML = h;
      meet.hidden = false;
    });
  }

  // ---------- 첫 화면: 오늘의 미션 띠 ----------
  var hq = $('[data-home-quest]');
  if (hq) {
    Promise.all([api('missions'), me()]).then(function (r) {
      var m = r[0], u = r[1];
      if (!m.ok) return;
      var done = m.today.filter(function (x) { return x.done; }).length;
      $('[data-hq-list]', hq).innerHTML = m.today.map(function (x) { return '<li class="' + (x.done ? 'on' : '') + '"><span class="ms-dot" aria-hidden="true">' + (x.done ? ico('i-check') : '') + '</span><a href="' + x.link + '">' + esc(x.label) + '</a></li>'; }).join('');
      $('[data-hq-state]', hq).textContent = u ? '오늘 ' + done + ' / 3 완료' : '로그인하면 진행이 기록돼요';
      hq.hidden = false;
    });
  }

  // ---------- 1분 룰 카드 저장·보내기, 블로그 소개 글 ----------
  document.addEventListener('click', function (e) {
    var sv = e.target.closest('[data-card-save]');
    if (sv) { RS.track('card-save', sv.dataset.cardSave); return; }
    var sh = e.target.closest('[data-card-share]');
    if (sh) {
      var slug = sh.dataset.cardShare, name = sh.dataset.cardName, url = 'https://rulerule.kr/games/' + slug + '/';
      RS.track('card-share', slug);
      var text = name + ' 룰 1분 요약 카드예요. 자세한 하는법은 룰룰에서!';
      fetch('/assets/img/cards/' + slug + '.jpg').then(function (r) { return r.blob(); }).then(function (blob) {
        var file = new File([blob], 'rulerule-' + slug + '-card.jpg', { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: name + ' 1분 룰 카드', text: text + ' ' + url }).catch(function () { /* 닫음 */ });
        RS.shareOrCopy({ title: name + ' 1분 룰 카드', text: text, url: url });
      }).catch(function () { RS.shareOrCopy({ title: name, text: text, url: url }); });
      return;
    }
    var cp = e.target.closest('[data-copy]');
    if (cp) { RS.copyText(cp.dataset.copy, '복사했어요'); return; }
    var bc = e.target.closest('[data-blog-copy]');
    if (bc) {
      var ta = $('[data-blog-text="' + bc.dataset.blogCopy + '"]');
      if (ta) { RS.copyText(ta.value, '소개 글을 복사했어요. 블로그나 카페 글에 붙여 넣으세요.'); RS.track('blog-copy', bc.dataset.blogCopy); }
    }
  });

  var PAGES = { missions: pageMissions, badges: pageBadges, plays: pagePlays, stores: pageStores, store: pageStore, storeapply: pageStoreApply };
  if (PAGES[kind]) PAGES[kind]();
})();
