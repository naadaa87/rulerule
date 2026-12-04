// 플레이 기록: 언제, 몇 명이서, 어떻게 끝났는지 짧게 남기는 게임 일기
// - GET  /api/plays?mine=1 | user=닉네임 | slug=게임 | event=일정 | store=매장
// - POST /api/plays {slug, day, players, result, score, memo, event, store}
// - DELETE /api/plays/:id
import { json, fail, readBody, oneLine, nowIso, kstDay, addDays, assetJSON, tooMany, logAction } from './util.js';
import { grow, revoke } from './growth.js';
import { userCols } from './social.js';

const PER = 20;
export const RESULTS = { win: '이겼어요', lose: '졌어요', draw: '비겼어요', coop_win: '다 같이 성공', coop_lose: '다 같이 실패', fun: '승패 없이 즐겼어요' };
const idOf = (s) => (/^\d{1,10}$/.test(String(s || '')) ? Number(s) : 0);

export async function plays(request, env, parts, me) {
  const url = new URL(request.url);
  const db = env.DB;
  const m = request.method;
  const id = idOf(parts[0]);

  if (m === 'GET' && !parts[0]) {
    const page = Math.min(Math.max(Number(url.searchParams.get('page')) || 1, 1), 200);
    const where = ['p.hidden = 0', "u.status = 'ok'"];
    const args = [];
    if (url.searchParams.get('mine') === '1') {
      if (!me) return fail('로그인이 필요해요.', 401);
      where.push('p.user_id = ?'); args.push(me.id);
    }
    const nick = oneLine(url.searchParams.get('user'), 12);
    if (nick) { where.push('u.nick = ?'); args.push(nick); }
    const slug = url.searchParams.get('slug');
    if (slug && /^[a-z0-9-]{1,40}$/.test(slug)) { where.push('p.slug = ?'); args.push(slug); }
    const ev = idOf(url.searchParams.get('event'));
    if (ev) { where.push('p.event_id = ?'); args.push(ev); }
    const st = idOf(url.searchParams.get('store'));
    if (st) { where.push('p.store_id = ?'); args.push(st); }
    const w = where.join(' AND ');
    const [rows, cnt, top] = await db.batch([
      db.prepare(`SELECT p.id, p.slug, p.day, p.players, p.result, p.score, p.memo, p.event_id, p.store_id, p.created_at, p.user_id, s.name AS store_name, ${userCols} FROM plays p JOIN users u ON u.id = p.user_id LEFT JOIN stores s ON s.id = p.store_id AND s.status = 'ok' WHERE ${w} ORDER BY p.day DESC, p.id DESC LIMIT ? OFFSET ?`).bind(...args, PER, (page - 1) * PER),
      db.prepare(`SELECT COUNT(*) AS n FROM plays p JOIN users u ON u.id = p.user_id WHERE ${w}`).bind(...args),
      db.prepare(`SELECT p.slug, COUNT(*) AS n FROM plays p JOIN users u ON u.id = p.user_id WHERE ${w} GROUP BY p.slug ORDER BY n DESC LIMIT 8`).bind(...args),
    ]);
    const list = rows.results.map((r) => { const o = { ...r, mine: !!me && me.id === r.user_id }; delete o.user_id; return o; });
    return json({ ok: true, page, per: PER, total: cnt.results[0].n, plays: list, top: top.results, results: RESULTS });
  }

  if (!me) return fail('로그인이 필요해요.', 401);

  if (m === 'POST' && !parts[0]) {
    const b = await readBody(request, 3000);
    if (!b) return fail('보낸 내용을 읽지 못했어요.');
    const slug = String(b.slug || '');
    const d = await assetJSON(env, request, '/data/games.json');
    const game = d ? d.games.find((g) => g.s === slug) : null;
    if (!game) return fail('어떤 게임을 했는지 골라 주세요.');
    const today = kstDay();
    const day = /^\d{4}-\d{2}-\d{2}$/.test(b.day || '') ? b.day : today;
    if (day > today) return fail('앞으로의 날짜로는 기록할 수 없어요.');
    if (day < addDays(today, -365)) return fail('1년 안의 기록만 남길 수 있어요.');
    const players = Math.round(Number(b.players) || 0);
    if (players && (players < 1 || players > 30)) return fail('인원은 1명부터 30명까지 적을 수 있어요.');
    const result = RESULTS[b.result] ? b.result : '';
    const score = oneLine(b.score, 40);
    const memo = oneLine(b.memo, 200);
    let eventId = idOf(b.event);
    if (eventId) {
      const em = await db.prepare("SELECT 1 FROM event_members WHERE event_id = ? AND user_id = ? AND status != 'wait'").bind(eventId, me.id).first();
      if (!em) eventId = 0;
    }
    let storeId = idOf(b.store);
    if (storeId) {
      const sr = await db.prepare("SELECT 1 FROM stores WHERE id = ? AND status = 'ok'").bind(storeId).first();
      if (!sr) storeId = 0;
    }
    if (await tooMany(db, 'm:' + me.id, 'play', 20, 60 * 24)) return fail('플레이 기록은 하루에 스무 개까지 남길 수 있어요.', 429);
    await logAction(db, 'm:' + me.id, 'play');
    const r = await db.prepare('INSERT INTO plays (user_id, slug, event_id, store_id, day, players, result, score, memo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(me.id, slug, eventId, storeId, day, players, result, score, memo, nowIso()).run();
    const pid = r.meta.last_row_id;
    // 기록을 남기면 '해 봤어요'도 함께 체크해요
    const mk = await db.prepare("INSERT OR IGNORE INTO marks (user_id, slug, kind, created_at) VALUES (?, ?, 'played', ?)").bind(me.id, slug, nowIso()).run();
    const gains = [];
    if (mk.meta.changes) gains.push(await grow(env, request, me.id, 'played', slug, ['played10', 'played30', 'playedall', 'trad5', 'party10', 'strategy10', 'family10']));
    gains.push(await grow(env, request, me.id, 'playlog', pid, ['log1', 'log30']));
    const list = gains.filter(Boolean);
    const gain = list.length ? { pts: list.reduce((a, g) => a + g.pts, 0), label: list.map((g) => g.label).filter(Boolean).join(' · '), up: list.map((g) => g.up).filter(Boolean).pop() || null, badges: list.flatMap((g) => g.badges || []) } : null;
    return json({ ok: true, id: pid, gain, marked: !!mk.meta.changes, name: game.n });
  }

  if (m === 'DELETE' && id) {
    const p = await db.prepare('SELECT user_id FROM plays WHERE id = ?').bind(id).first();
    if (!p || p.user_id !== me.id) return fail('내가 남긴 기록만 지울 수 있어요.', 403);
    await db.prepare('DELETE FROM plays WHERE id = ?').bind(id).run();
    await revoke(env, me.id, 'playlog', id);
    return json({ ok: true });
  }
  return fail('없는 주소예요.', 404);
}
