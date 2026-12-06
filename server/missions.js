// 오늘의 미션, 이번 주 도전, 이달의 빙고, 오늘의 룰 퀴즈
// - GET /api/missions        내 진행 상황 (다 채운 도전·빙고 줄은 이때 점수를 줘요)
// - GET /api/quiz            오늘의 룰 퀴즈 세 문제 (모두에게 같아요)
// - POST /api/quiz {answers} 채점, 회원이면 점수
import { json, fail, readBody, kstDay, nowIso, weekStartOf, addDays, seeded, assetJSON, ipHashOf, tooMany, logAction } from './util.js';
import { DAY_FIXED, DAY_POOL, WEEK_POOL, BINGO } from './growth-data.js';
import { award, checkBadges, tradSlugs, quizStreak } from './growth.js';

function pick(list, n, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, n);
}
export const dayMissions = (day) => [DAY_FIXED, ...pick(DAY_POOL, 2, seeded('day:' + day))];
export const weekMissions = (ws) => pick(WEEK_POOL, 3, seeded('week:' + ws));
export const bingoBoard = (month) => pick(BINGO, 9, seeded('bingo:' + month));
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const monthOf = (day) => day.slice(0, 7);
const monthEnd = (month) => { const [y, m] = month.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };

async function actCounts(db, uid, from, to) {
  const { results } = await db.prepare('SELECT act, COUNT(*) AS n FROM points WHERE user_id = ? AND day >= ? AND day <= ? GROUP BY act').bind(uid, from, to).all();
  const m = {};
  results.forEach((r) => { m[r.act] = r.n; });
  return m;
}
const sumOf = (m, acts) => acts.reduce((a, k) => a + (m[k] || 0), 0);
const progress = (list, m) => list.map(([key, acts, goal, label, link]) => {
  const n = Math.min(sumOf(m, acts), goal);
  return { key, label, link: link || '', goal, n, done: n >= goal };
});

// 점수를 받을 때마다 부르는 가벼운 확인: 오늘의 미션 세 개를 다 했으면 보너스
export async function checkDayMission(env, request, uid) {
  if (!uid) return null;
  const db = env.DB;
  const day = kstDay();
  const m = await actCounts(db, uid, day, day);
  if (m.mission_day) return null;
  const list = progress(dayMissions(day), m);
  if (!list.every((x) => x.done)) return null;
  const g = await award(env, uid, 'mission_day', day);
  if (!g) return null;
  const badges = await checkBadges(env, request, uid, ['mission7']);
  return { pts: g.pts, up: g.up, badges };
}

export async function missionsState(env, request, me) {
  const day = kstDay();
  const ws = weekStartOf(day), we = addDays(ws, 6);
  const month = monthOf(day);
  const board = bingoBoard(month);
  const base = {
    day, week: { from: ws, to: we }, month,
    today: dayMissions(day).map(([key, , goal, label, link]) => ({ key, label, link, goal, n: 0, done: false })),
    weekly: weekMissions(ws).map(([key, , goal, label, link]) => ({ key, label, link, goal, n: 0, done: false })),
    bingo: board.map(([key, , goal, label]) => ({ key, label, goal, n: 0, done: false })),
    lines: [], bonus: { day: false, week: false, lines: 0, full: false },
  };
  if (!me) return json({ ok: true, guest: true, ...base });
  const db = env.DB;
  const mStart = `${month}-01`, mEnd = monthEnd(month);
  const [dm, wm, mm] = await Promise.all([actCounts(db, me.id, day, day), actCounts(db, me.id, ws, we), actCounts(db, me.id, mStart, mEnd)]);
  // 전통놀이 칸: 이번 달에 해 봤어요로 체크한 전통놀이 수
  const games = await tradSlugs(env, request);
  if (games.trad.length) {
    const since = new Date(`${month}-01T00:00:00+09:00`).toISOString();
    const r = await db.prepare(`SELECT COUNT(*) AS n FROM marks WHERE user_id = ? AND kind = 'played' AND created_at >= ? AND slug IN (${games.trad.map(() => '?').join(',')})`).bind(me.id, since, ...games.trad).first();
    mm.trad = r ? r.n : 0;
  }
  const today = progress(dayMissions(day), dm);
  const weekly = progress(weekMissions(ws), wm);
  const bingo = progress(board, mm);
  const gains = [];
  const badgeKeys = [];
  // 오늘의 미션 (보통은 점수를 받을 때 이미 줬어요)
  if (today.every((x) => x.done) && !dm.mission_day) {
    const g = await award(env, me.id, 'mission_day', day);
    if (g) { gains.push(g); badgeKeys.push('mission7'); }
  }
  if (weekly.every((x) => x.done)) {
    const g = await award(env, me.id, 'mission_week', ws);
    if (g) { gains.push(g); badgeKeys.push('week1'); }
  }
  const lines = LINES.map((ln, i) => ({ i, cells: ln, done: ln.every((c) => bingo[c].done) }));
  for (const ln of lines) {
    if (!ln.done) continue;
    const g = await award(env, me.id, 'bingo_line', `${month}:${ln.i}`);
    if (g) { gains.push(g); badgeKeys.push('bingo1'); }
  }
  if (bingo.every((x) => x.done)) {
    const g = await award(env, me.id, 'bingo_full', month);
    if (g) { gains.push(g); badgeKeys.push('bingoall'); }
  }
  const badges = badgeKeys.length ? await checkBadges(env, request, me.id, [...new Set(badgeKeys)]) : [];
  const after = await actCounts(db, me.id, mStart, mEnd);
  const gain = gains.length || badges.length ? { pts: gains.reduce((a, g) => a + g.pts, 0), label: gains.map((g) => g.label).join(' · ') || '배지', up: gains.map((g) => g.up).filter(Boolean).pop() || null, badges } : null;
  return json({
    ok: true, ...base, today, weekly, bingo, lines: lines.filter((l) => l.done).map((l) => l.cells),
    bonus: { day: !!(dm.mission_day || gains.some((g) => g.act === 'mission_day')), week: !!(wm.mission_week || gains.some((g) => g.act === 'mission_week')), lines: after.bingo_line || 0, full: !!after.bingo_full },
    gain,
  });
}

// ---------- 오늘의 룰 퀴즈 ----------
async function quizOfDay(env, request, day) {
  const all = await assetJSON(env, request, '/data/quiz.json');
  if (!all || !all.q || all.q.length < 3) return null;
  const rnd = seeded('quiz:' + day);
  const used = new Set(), out = [];
  let guard = 0;
  while (out.length < 3 && guard++ < 200) {
    const i = Math.floor(rnd() * all.q.length);
    const x = all.q[i];
    if (used.has(x.s)) continue;
    used.add(x.s); out.push(x);
  }
  return out;
}

async function dayStats(db, day) {
  const { results } = await db.prepare("SELECT k, n FROM fun_stats WHERE kind = 'dquiz_day' AND k LIKE ?").bind(`${day}:%`).all();
  const by = { 0: 0, 1: 0, 2: 0, 3: 0 };
  results.forEach((r) => { by[r.k.split(':')[1]] = r.n; });
  const total = by[0] + by[1] + by[2] + by[3];
  return { total, by, perfect: total ? Math.round((by[3] / total) * 100) : 0 };
}

export async function quiz(request, env, me) {
  const day = kstDay();
  const qs = await quizOfDay(env, request, day);
  if (!qs) return fail('오늘의 퀴즈를 준비하지 못했어요.', 503);
  const db = env.DB;
  if (request.method === 'GET') {
    const url = new URL(request.url);
    if (url.searchParams.get('day') === 'yesterday') {
      const y = addDays(day, -1);
      const yq = await quizOfDay(env, request, y);
      const st = await dayStats(db, y);
      return json({ ok: true, day: y, questions: (yq || []).map((x) => ({ s: x.s, n: x.n, q: x.q, o: x.o, a: x.a, why: x.why || '' })), stats: st }, 200, { 'cache-control': 'public, max-age=600' });
    }
    let done = null, streak = 0;
    if (me) {
      const m = await actCounts(db, me.id, day, day);
      if (m.quiz_day) done = { perfect: !!m.quiz_perfect };
      streak = await quizStreak(db, me.id);
    }
    return json({ ok: true, day, questions: qs.map((x) => ({ s: x.s, n: x.n, q: x.q, o: x.o })), done, streak, stats: await dayStats(db, day) });
  }
  const b = await readBody(request, 500);
  const ans = b && Array.isArray(b.answers) ? b.answers.slice(0, 3).map(Number) : [];
  if (ans.length !== 3) return fail('세 문제에 모두 답해 주세요.');
  const results = qs.map((x, i) => ({ a: x.a, why: x.why || '', ok: ans[i] === x.a }));
  const score = results.filter((r) => r.ok).length;
  const ip = await ipHashOf(request);
  const before = me ? await actCounts(db, me.id, day, day) : {};
  if (!before.quiz_day && !(await tooMany(db, ip, 'dquiz', 30, 60))) {
    await logAction(db, ip, 'dquiz');
    await db.batch([
      db.prepare("INSERT INTO fun_stats (kind, k, n) VALUES ('dquiz_play', ?, 1) ON CONFLICT (kind, k) DO UPDATE SET n = n + 1").bind(day),
      db.prepare("INSERT INTO fun_stats (kind, k, n) VALUES ('dquiz_score', ?, 1) ON CONFLICT (kind, k) DO UPDATE SET n = n + 1").bind(String(score)),
      db.prepare("INSERT INTO fun_stats (kind, k, n) VALUES ('dquiz_day', ?, 1) ON CONFLICT (kind, k) DO UPDATE SET n = n + 1").bind(`${day}:${score}`),
    ]);
  }
  let gain = null;
  if (me) {
    const g1 = await award(env, me.id, 'quiz_day', day);
    const g2 = score === 3 && g1 ? await award(env, me.id, 'quiz_perfect', day) : null;
    const badges = g1 ? await checkBadges(env, request, me.id, g2 ? ['quiz7', 'daily7'] : ['daily7']) : [];
    const md = g1 ? await checkDayMission(env, request, me.id) : null;
    if (md) badges.push(...md.badges);
    const pts = (g1 ? g1.pts : 0) + (g2 ? g2.pts : 0) + (md ? md.pts : 0);
    if (pts || badges.length) gain = { pts, label: (score === 3 ? '오늘의 룰 퀴즈 만점' : '오늘의 룰 퀴즈') + (md ? ' · 오늘의 미션 완료!' : ''), up: (md && md.up) || (g2 && g2.up) || (g1 && g1.up) || null, badges };
    if (!g1) return json({ ok: true, score, results, already: true, streak: await quizStreak(db, me.id), stats: await dayStats(db, day) });
  }
  const r = await db.prepare("SELECT k, n FROM fun_stats WHERE kind = 'dquiz_score'").all();
  const dist = {};
  r.results.forEach((x) => { dist[x.k] = x.n; });
  void nowIso;
  return json({ ok: true, score, results, gain, dist, streak: me ? await quizStreak(db, me.id) : 0, stats: await dayStats(db, day) });
}
