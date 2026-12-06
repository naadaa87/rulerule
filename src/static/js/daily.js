/* 오늘의 룰 퀴즈(/daily/)와 친구 초대(/invite/) */
(function () {
  'use strict';
  var RS = window.RS;
  if (!RS) return;
  var $ = RS.$, $$ = RS.$$, esc = RS.esc;
  var ico = function (id) { return '<svg class="ico" aria-hidden="true"><use href="#' + id + '"/></svg>'; };
  function api(path, opt) {
    opt = opt || {};
    var init = { method: opt.method || 'GET', credentials: 'same-origin', headers: {} };
    if (opt.body !== undefined) { init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    return fetch('/api/' + path, init).then(function (r) { return r.json().catch(function () { return { ok: false }; }).then(function (j) { j._status = r.status; return j; }); }, function () { return { ok: false, message: '인터넷 연결을 확인해 주세요.' }; });
  }
  var me = function () { return window.RRS ? window.RRS.me() : api('me').then(function (j) { return j.ok ? j.user : null; }); };
  var md = function (d) { return Number(d.slice(5, 7)) + '월 ' + Number(d.slice(8, 10)) + '일'; };
  var ORIGIN = 'https://rulerule.kr';
  var inviteCode = function (u) { return u ? api('invite').then(function (j) { return j.ok ? j.code : ''; }) : Promise.resolve(''); };

  // 비회원의 연속 기록은 이 브라우저에 남겨요
  var LOG = 'rr-daily-log';
  function localStreak(day) {
    var log = RS.store.get(LOG, {});
    var n = 0, d = new Date(day + 'T00:00:00Z');
    if (!log[day]) d = new Date(d.getTime() - 86400e3);
    while (log[d.toISOString().slice(0, 10)]) { n++; d = new Date(d.getTime() - 86400e3); }
    return n;
  }
  function untilMidnight() {
    var now = new Date(Date.now() + 9 * 3600e3);
    var left = 86400 - (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds());
    return Math.floor(left / 3600) + '시간 ' + Math.floor((left % 3600) / 60) + '분';
  }

  // ---------- 오늘의 룰 퀴즈 ----------
  var box = $('[data-daily]');
  if (box) {
    var u = null, q = null;
    var renderResult = function (res, fromLocal) {
      var day = q.day, score = res.results.filter(function (r) { return r.ok; }).length;
      var streak = u ? (res.streak || q.streak || 0) : localStreak(day);
      var marks = res.results.map(function (r) { return r.ok ? '🟩' : '🟥'; }).join('');
      var st = res.stats || q.stats || { total: 0, perfect: 0 };
      box.innerHTML = '<div class="dq-result">' +
        '<p class="wp-kicker">' + md(day) + ' 오늘의 룰 퀴즈</p>' +
        '<p class="dq-score"><b>' + score + '</b> / 3</p>' +
        '<p class="dq-marks" aria-label="' + score + '문제 맞힘">' + marks + '</p>' +
        (streak ? '<p class="dq-streak">' + ico('i-fire') + '<b>' + streak + '일</b> 연속으로 풀었어요</p>' : '') +
        (st.total > 2 ? '<p class="muted">오늘 ' + st.total + '명이 풀었고, ' + st.perfect + '%가 만점이에요.</p>' : '') +
        '<div class="row-btns" style="justify-content:center"><button type="button" class="btn btn-main" data-share>' + ico('i-share') + '결과 자랑하기</button><button type="button" class="btn btn-sub" data-review>풀이 보기</button></div>' +
        '<p class="dq-next">다음 문제까지 ' + untilMidnight() + '</p>' +
        (u ? '' : '<div class="dq-join"><p><b>회원이면 점수도 쌓여요.</b> 풀면 +2점, 만점이면 +5점. 7일 연속으로 풀면 배지를 받아요.</p><a class="btn btn-sub btn-sm" href="/account/?mode=signup&next=/daily/">3초 만에 가입</a></div>') +
        '</div><div class="dq-review" data-rv hidden>' + q.questions.map(function (x, i) {
          var r = res.results[i];
          return '<div class="dq-rv ' + (r.ok ? 'is-ok' : 'is-bad') + '"><p class="dq-rq"><span class="dq-n">' + (i + 1) + '</span>' + esc(x.q) + '</p><p><b>정답</b> ' + esc(x.o[r.a]) + '</p><p class="muted">' + esc(r.why || '') + '</p><a class="small" href="/stories/' + x.s + '/">' + esc(x.n) + ' 이야기 읽기</a></div>';
        }).join('') + '</div>';
      if (res.gain && window.RRS) window.RRS.gain(res.gain);
      $('[data-review]', box).addEventListener('click', function () { var rv = $('[data-rv]', box); rv.hidden = !rv.hidden; });
      $('[data-share]', box).addEventListener('click', function () {
        inviteCode(u).then(function (code) {
          var url = ORIGIN + '/daily/' + (code ? '?ref=' + code : '');
          var text = '룰룰 오늘의 룰 퀴즈 ' + md(day) + '\n' + marks + ' ' + score + '/3' + (streak > 1 ? ' · ' + streak + '일 연속' : '') + '\n보드게임 규칙, 몇 개나 맞힐 수 있을까요?';
          RS.shareOrCopy({ title: '룰룰 오늘의 룰 퀴즈', text: text, url: url });
          RS.track('daily-share');
        });
      });
      void fromLocal;
    };
    var renderQuiz = function () {
      box.innerHTML = '<form data-qf>' + q.questions.map(function (x, i) {
        return '<fieldset class="dq"><legend><span class="dq-n">' + (i + 1) + '</span>' + esc(x.q) + '</legend>' +
          x.o.map(function (o, k) { return '<label class="dq-o"><input type="radio" name="q' + i + '" value="' + k + '" required><span>' + esc(o) + '</span></label>'; }).join('') + '</fieldset>';
      }).join('') + '<p class="form-msg" role="status"></p><button class="btn btn-main btn-block" type="submit">채점하기</button>' +
        (q.done ? '<p class="muted small" style="text-align:center">오늘은 이미 풀었어요. 다시 풀어도 점수는 그대로예요.</p>' : '') + '</form>';
      var f = $('[data-qf]', box);
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var ans = [0, 1, 2].map(function (i) { var c = f.querySelector('input[name=q' + i + ']:checked'); return c ? Number(c.value) : -1; });
        if (ans.indexOf(-1) > -1) { var m = $('.form-msg', f); m.textContent = '세 문제에 모두 답해 주세요.'; m.className = 'form-msg err'; return; }
        $('button[type=submit]', f).disabled = true;
        api('quiz', { method: 'POST', body: { answers: ans } }).then(function (r) {
          if (!r.ok) { $('button[type=submit]', f).disabled = false; RS.toast(r.message || '채점하지 못했어요.'); return; }
          var log = RS.store.get(LOG, {});
          log[q.day] = { a: ans, s: r.score };
          var keys = Object.keys(log).sort().slice(-60), keep = {};
          keys.forEach(function (k) { keep[k] = log[k]; });
          RS.store.set(LOG, keep);
          RS.store.set('rr-daily-res', { day: q.day, results: r.results });
          RS.track('daily-done');
          renderResult(r);
          window.scrollTo({ top: box.getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' });
        });
      });
    };
    Promise.all([api('quiz'), me()]).then(function (r) {
      q = r[0]; u = r[1];
      if (!q.ok) { box.innerHTML = '<p class="notice">' + esc(q.message || '퀴즈를 불러오지 못했어요.') + '</p>'; return; }
      $$('[data-dday]').forEach(function (el) { el.textContent = md(q.day); });
      var saved = RS.store.get('rr-daily-res', null);
      if (saved && saved.day === q.day) renderResult({ results: saved.results, streak: q.streak, stats: q.stats }, true);
      else renderQuiz();
    });
    // 어제 문제와 정답
    var yb = $('[data-yesterday]');
    if (yb) api('quiz?day=yesterday').then(function (y) {
      if (!y.ok || !y.questions.length) return;
      yb.innerHTML = '<h2 class="h2">어제 ' + md(y.day) + ' 문제와 정답</h2>' + (y.stats && y.stats.total > 2 ? '<p class="muted">어제는 ' + y.stats.total + '명이 풀었고 ' + y.stats.perfect + '%가 만점이었어요.</p>' : '') +
        '<ol class="dq-yl">' + y.questions.map(function (x) { return '<li><p class="dq-rq">' + esc(x.q) + '</p><p><b>정답</b> ' + esc(x.o[x.a]) + ' <span class="muted">· ' + esc(x.n) + '</span></p><p class="muted small">' + esc(x.why) + '</p></li>'; }).join('') + '</ol>';
      yb.hidden = false;
    });
  }

  // ---------- 친구 초대 ----------
  var ib = $('[data-invite]');
  if (ib) {
    me().then(function (u) {
      if (!u) {
        ib.innerHTML = '<div class="cm-login-card"><p>로그인하면 내 초대 링크가 만들어져요. 구글이나 카카오로 3초 만에 가입할 수 있어요.</p><div class="row-btns"><a class="btn btn-main" href="/account/?next=/invite/">로그인</a><a class="btn btn-sub" href="/account/?mode=signup&next=/invite/">회원가입</a></div></div>';
        return;
      }
      api('invite').then(function (j) {
        if (!j.ok) { ib.innerHTML = '<p class="notice">' + esc(j.message || '') + '</p>'; return; }
        var link = ORIGIN + '/?ref=' + j.code;
        ib.innerHTML = '<div class="inv-card"><p class="wp-kicker">' + esc(u.nick) + '님의 초대 링크</p><p class="inv-link"><code>' + esc(link) + '</code></p>' +
          '<div class="row-btns"><button type="button" class="btn btn-main" data-ishare>' + ico('i-share') + '카톡·문자로 보내기</button><button type="button" class="btn btn-sub" data-icopy>링크 복사</button></div>' +
          '<p class="muted small">이 링크로 들어온 친구가 30일 안에 가입하면 나는 +20점, 친구는 가입 점수에 +10점을 더 받아요. 하루에 다섯 명까지 점수가 쌓여요.</p></div>' +
          '<div class="inv-friends"><h2 class="h3">내 초대로 가입한 친구 <span class="q-count">' + j.count + '명</span></h2>' +
          (j.friends.length ? '<ul class="people">' + j.friends.map(function (f) { return '<li><a href="/community/user/?n=' + encodeURIComponent(f.nick) + '">' + esc(f.nick) + '</a></li>'; }).join('') + '</ul>' : '<p class="muted">아직 없어요. 다음 보드게임 모임 단톡방에 링크를 남겨 보세요.</p>') +
          '<p class="small">첫 친구가 가입하면 ‘첫 초대’, 다섯 명이면 ‘룰룰 홍보대사’ 배지를 받아요.</p></div>';
        $('[data-ishare]', ib).addEventListener('click', function () { RS.shareOrCopy({ title: '룰룰 | 보드게임 룰 하는법 설명서', text: '보드게임 규칙이 헷갈릴 때 쓰는 곳이에요. 100가지 게임 하는법이 그림으로 정리돼 있어요.', url: link }); RS.track('invite-share'); });
        $('[data-icopy]', ib).addEventListener('click', function () { RS.copyText(link, '초대 링크를 복사했어요'); RS.track('invite-share'); });
      });
    });
  }
})();
