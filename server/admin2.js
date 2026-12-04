// 운영 관리 2: 회원, 게시판, 일정, 매장, 성장 제도, 사이트 설정
// /api/admin/members, /api/admin/boards, /api/admin/events, /api/admin/stores, /api/admin/growth, /api/admin/site, /api/admin/overview
import { json, fail, readBody, oneLine, clip, nowIso, kstDay, kstStamp, REGIONS, STORE_KINDS, getSetting, setSetting, weekStartOf, addDays } from './util.js';
import { LEVELS, RULES, BADGES } from './growth-data.js';
import { levelInfo, note, checkBadges, award } from './growth.js';
import { dayMissions, weekMissions, bingoBoard } from './missions.js';
import { readStoreForm, STORE_PUBLIC } from './stores.js';
import { socialConfig } from './oauth.js';
import { checkNick } from './auth.js';

const PER = 30;
const idOf = (s) => (/^\d{1,10}$/.test(String(s || '')) ? Number(s) : 0);
const pageOf = (url) => Math.min(Math.max(Number(url.searchParams.get('page')) || 1, 1), 500);
const BADGE_KEYS = new Set(BADGES.map((b) => b.key));

export async function admin2(request, env, parts) {
  const url = new URL(request.url);
  const db = env.DB;
  const [section, a, b] = parts;
  const m = request.method;

  // ---------- 한눈에 보기 ----------
  if (section === 'overview' && m === 'GET') {
    const today = kstDay();
    const d7 = new Date(Date.now() - 7 * 86400e3).toISOString();
    const r = await db.prepare(`SELECT
        (SELECT COUNT(*) FROM users WHERE status = 'ok') AS users,
        (SELECT COUNT(*) FROM users WHERE status = 'ok' AND created_at >= ?) AS users7,
        (SELECT COUNT(DISTINCT user_id) FROM points WHERE day = ?) AS active_today,
        (SELECT COUNT(DISTINCT user_id) FROM points WHERE created_at >= ?) AS active7,
        (SELECT COUNT(*) FROM identities WHERE provider = 'google') AS google,
        (SELECT COUNT(*) FROM identities WHERE provider = 'kakao') AS kakao,
        (SELECT COUNT(*) FROM posts WHERE created_at >= ?) AS posts7,
        (SELECT COUNT(*) FROM comments WHERE created_at >= ?) AS comments7,
        (SELECT COUNT(*) FROM events WHERE hidden = 0 AND canceled = 0 AND starts_at >= ?) AS events_up,
        (SELECT COUNT(*) FROM plays WHERE created_at >= ?) AS plays7,
        (SELECT COUNT(*) FROM stores WHERE status = 'pending') AS stores_pending,
        (SELECT COUNT(*) FROM stores WHERE status = 'ok') AS stores_ok,
        (SELECT COUNT(*) FROM flags WHERE status = 'new') AS flags_new,
        (SELECT COUNT(*) FROM inquiries WHERE status = 'new') AS inquiries_new,
        (SELECT COUNT(*) FROM users WHERE status = 'banned') AS banned`).bind(d7, today, d7, d7, d7, kstStamp(), d7).first();
    return json({ ok: true, ...r });
  }

  // ---------- 회원 ----------
  if (section === 'members' && !a && m === 'GET') {
    const page = pageOf(url);
    const q = oneLine(url.searchParams.get('q'), 30);
    const st = url.searchParams.get('status');
    const via = url.searchParams.get('via');
    const sort = { new: 'u.id DESC', xp: 'u.xp DESC', last: 'u.last_at DESC', noshow: 'u.noshow DESC, u.id DESC', stars: 'u.stars DESC' }[url.searchParams.get('sort')] || 'u.id DESC';
    const where = ["u.status != 'system'"];
    const args = [];
    if (st === 'ok' || st === 'banned' || st === 'deleted') { where.push('u.status = ?'); args.push(st); } else where.push("u.status != 'deleted'");
    if (url.searchParams.get('role') === 'staff') where.push("u.role = 'staff'");
    if (via === 'google' || via === 'kakao') { where.push('u.id IN (SELECT user_id FROM identities WHERE provider = ?)'); args.push(via); }
    if (via === 'site') where.push("u.pw != ''");
    if (q) { where.push('(u.nick LIKE ? OR u.login LIKE ?)'); args.push(`%${q}%`, `%${q}%`); }
    const w = where.join(' AND ');
    const [rows, cnt] = await db.batch([
      db.prepare(`SELECT u.id, u.login, u.nick, u.region, u.status, u.role, u.xp, u.stars, u.checkins, u.attended, u.noshow, u.created_at, u.last_at, CASE WHEN u.pw != '' THEN 1 ELSE 0 END AS haspw,
          (SELECT GROUP_CONCAT(provider) FROM identities i WHERE i.user_id = u.id) AS via
        FROM users u WHERE ${w} ORDER BY ${sort} LIMIT ? OFFSET ?`).bind(...args, PER, (page - 1) * PER),
      db.prepare(`SELECT COUNT(*) AS n FROM users u WHERE ${w}`).bind(...args),
    ]);
    return json({ ok: true, page, per: PER, total: cnt.results[0].n, users: rows.results.map((u) => ({ ...u, level: levelInfo(u.xp) })) });
  }
  if (section === 'members' && idOf(a) && !b && m === 'GET') {
    const uid = idOf(a);
    const u = await db.prepare("SELECT id, login, nick, region, bio, status, role, xp, stars, badge, streak, checkins, last_checkin, attended, noshow, manner_sum, manner_n, created_at, last_at, CASE WHEN pw != '' THEN 1 ELSE 0 END AS haspw FROM users WHERE id = ?").bind(uid).first();
    if (!u) return fail('없는 회원이에요.', 404);
    const [ids, badges, pts, cnt, posts, comments, sess] = await db.batch([
      db.prepare('SELECT provider, created_at FROM identities WHERE user_id = ?').bind(uid),
      db.prepare('SELECT badge, created_at FROM user_badges WHERE user_id = ? ORDER BY created_at').bind(uid),
      db.prepare('SELECT act, ref, pts, day, created_at FROM points WHERE user_id = ? ORDER BY id DESC LIMIT 40').bind(uid),
      db.prepare(`SELECT (SELECT COUNT(*) FROM posts WHERE user_id = ?) AS posts, (SELECT COUNT(*) FROM comments WHERE user_id = ?) AS comments, (SELECT COUNT(*) FROM reviews WHERE user_id = ?) AS reviews,
          (SELECT COUNT(*) FROM plays WHERE user_id = ?) AS plays, (SELECT COUNT(*) FROM event_members WHERE user_id = ?) AS events, (SELECT COUNT(*) FROM club_members WHERE user_id = ?) AS clubs,
          (SELECT COUNT(*) FROM flags f WHERE (f.target = 'post' AND f.target_id IN (SELECT id FROM posts WHERE user_id = ?)) OR (f.target = 'comment' AND f.target_id IN (SELECT id FROM comments WHERE user_id = ?))) AS flagged`).bind(uid, uid, uid, uid, uid, uid, uid, uid),
      db.prepare('SELECT id, cat, title, created_at, hidden FROM posts WHERE user_id = ? ORDER BY id DESC LIMIT 10').bind(uid),
      db.prepare('SELECT id, target, target_id, substr(body, 1, 80) AS body, created_at, hidden FROM comments WHERE user_id = ? ORDER BY id DESC LIMIT 10').bind(uid),
      db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires_at > ?').bind(uid, nowIso()),
    ]);
    return json({ ok: true, user: { ...u, level: levelInfo(u.xp) }, providers: ids.results, badges: badges.results, points: pts.results, counts: cnt.results[0], posts: posts.results, comments: comments.results, sessions: sess.results[0].n, rules: Object.fromEntries(Object.entries(RULES).map(([k, v]) => [k, v[2]])) });
  }
  if (section === 'members' && idOf(a) && b === 'act' && m === 'POST') {
    const uid = idOf(a);
    const body = await readBody(request, 1000) || {};
    const u = await db.prepare('SELECT id, nick, status FROM users WHERE id = ?').bind(uid).first();
    if (!u || u.status === 'deleted' || u.status === 'system') return fail('바꿀 수 없는 회원이에요.');
    const act = body.action;
    if (act === 'points') {
      const pts = Math.round(Number(body.pts));
      const why = oneLine(body.why, 60);
      if (!pts || Math.abs(pts) > 1000) return fail('점수는 -1000부터 1000 사이로 적어 주세요. (0은 안 돼요)');
      if (!why) return fail('왜 주는지 적어 주세요. 회원 알림에 함께 보여요.');
      const before = await db.prepare('SELECT xp FROM users WHERE id = ?').bind(uid).first();
      await db.batch([
        db.prepare('INSERT INTO points (user_id, act, ref, pts, day, created_at) VALUES (?, ?, ?, ?, ?, ?)').bind(uid, 'admin', 'adm:' + Date.now() + ':' + why, pts, kstDay(), nowIso()),
        db.prepare('UPDATE users SET xp = MAX(0, xp + ?) WHERE id = ?').bind(pts, uid),
      ]);
      const lv0 = levelInfo(before.xp), lv1 = levelInfo(Math.max(0, before.xp + pts));
      await note(env, uid, 'admin', `운영팀이 점수 ${pts > 0 ? '+' : ''}${pts}점을 ${pts > 0 ? '드렸어요' : '조정했어요'}: ${why}`, '/account/');
      if (lv1.lv > lv0.lv) await note(env, uid, 'level', `등급이 올랐어요! Lv.${lv1.lv} ${lv1.name}`, '/account/');
      return json({ ok: true, xp: Math.max(0, before.xp + pts) });
    }
    if (act === 'badge' || act === 'unbadge') {
      if (!BADGE_KEYS.has(body.badge)) return fail('배지를 골라 주세요.');
      if (act === 'badge') {
        const r = await db.prepare('INSERT OR IGNORE INTO user_badges (user_id, badge, created_at) VALUES (?, ?, ?)').bind(uid, body.badge, nowIso()).run();
        if (r.meta.changes) await note(env, uid, 'badge', `운영팀이 ‘${BADGES.find((x) => x.key === body.badge).name}’ 배지를 드렸어요.`, '/community/badges/');
      } else {
        await db.batch([
          db.prepare('DELETE FROM user_badges WHERE user_id = ? AND badge = ?').bind(uid, body.badge),
          db.prepare("UPDATE users SET badge = '' WHERE id = ? AND badge = ?").bind(uid, body.badge),
        ]);
      }
      return json({ ok: true });
    }
    if (act === 'role') {
      const role = body.role === 'staff' ? 'staff' : '';
      await db.prepare('UPDATE users SET role = ? WHERE id = ?').bind(role, uid).run();
      if (role) await note(env, uid, 'admin', '룰룰 운영진으로 지정됐어요. 이름 옆에 ‘운영진’ 표시가 붙어요.', '/account/');
      return json({ ok: true });
    }
    if (act === 'logout') {
      await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(uid).run();
      return json({ ok: true });
    }
    if (act === 'rename') {
      const nick = oneLine(body.nick, 12);
      if (!checkNick(nick)) return fail('닉네임은 한글, 영문, 숫자로 2~12자예요.');
      const dup = await db.prepare('SELECT id FROM users WHERE nick = ? AND id != ?').bind(nick, uid).first();
      if (dup) return fail('이미 쓰고 있는 닉네임이에요.', 409);
      await db.prepare('UPDATE users SET nick = ? WHERE id = ?').bind(nick, uid).run();
      await note(env, uid, 'admin', `운영 정책에 따라 닉네임이 ‘${nick}’(으)로 바뀌었어요. 계정 설정에서 다시 바꿀 수 있어요.`, '/account/');
      return json({ ok: true });
    }
    if (act === 'notify') {
      const text = oneLine(body.text, 160);
      if (text.length < 2) return fail('보낼 내용을 적어 주세요.');
      await note(env, uid, 'admin', `운영팀: ${text}`, oneLine(body.link, 160) || '/account/');
      return json({ ok: true });
    }
    if (act === 'clearnoshow') {
      await db.prepare('UPDATE users SET noshow = 0 WHERE id = ?').bind(uid).run();
      return json({ ok: true });
    }
    return fail('할 일을 알 수 없어요.');
  }

  // ---------- 게시판 ----------
  if (section === 'boards' && m === 'GET') {
    const page = pageOf(url);
    const kind = a === 'comments' ? 'comments' : 'posts';
    const q = oneLine(url.searchParams.get('q'), 30);
    const st = url.searchParams.get('status');
    const where = ['1 = 1'];
    const args = [];
    if (st === 'hidden') where.push('x.hidden = 1');
    if (st === 'shown') where.push('x.hidden = 0');
    if (kind === 'posts') {
      const cat = url.searchParams.get('cat');
      if (cat) { where.push('x.cat = ?'); args.push(cat); }
      if (q) { where.push('(x.title LIKE ? OR x.body LIKE ? OR u.nick = ?)'); args.push(`%${q}%`, `%${q}%`, q); }
      const w = where.join(' AND ');
      const [rows, cnt] = await db.batch([
        db.prepare(`SELECT x.id, x.cat, x.title, x.created_at, x.views, x.likes, x.comments, x.saves, x.hidden, x.pinned, u.nick, u.id AS uid,
            (SELECT COUNT(*) FROM flags f WHERE f.target = 'post' AND f.target_id = x.id) AS flags
          FROM posts x JOIN users u ON u.id = x.user_id WHERE ${w} ORDER BY x.id DESC LIMIT ? OFFSET ?`).bind(...args, PER, (page - 1) * PER),
        db.prepare(`SELECT COUNT(*) AS n FROM posts x JOIN users u ON u.id = x.user_id WHERE ${w}`).bind(...args),
      ]);
      const cats = await db.prepare('SELECT cat, COUNT(*) AS n FROM posts GROUP BY cat').all();
      return json({ ok: true, kind, page, per: PER, total: cnt.results[0].n, rows: rows.results, cats: cats.results });
    }
    if (q) { where.push('(x.body LIKE ? OR u.nick = ?)'); args.push(`%${q}%`, q); }
    const w = where.join(' AND ');
    const [rows, cnt] = await db.batch([
      db.prepare(`SELECT x.id, x.target, x.target_id, x.parent_id, substr(x.body, 1, 140) AS body, x.created_at, x.hidden, u.nick, u.id AS uid,
          (SELECT COUNT(*) FROM flags f WHERE f.target = 'comment' AND f.target_id = x.id) AS flags
        FROM comments x JOIN users u ON u.id = x.user_id WHERE ${w} ORDER BY x.id DESC LIMIT ? OFFSET ?`).bind(...args, PER, (page - 1) * PER),
      db.prepare(`SELECT COUNT(*) AS n FROM comments x JOIN users u ON u.id = x.user_id WHERE ${w}`).bind(...args),
    ]);
    return json({ ok: true, kind, page, per: PER, total: cnt.results[0].n, rows: rows.results });
  }
  if (section === 'boards' && a === 'move' && m === 'POST') {
    const body = await readBody(request, 300) || {};
    const cats = ['free', 'qna', 'review', 'tip', 'meetup', 'recommend', 'notice'];
    if (!cats.includes(body.cat) || !idOf(body.id)) return fail('옮길 곳을 골라 주세요.');
    const p = await db.prepare('SELECT cat FROM posts WHERE id = ?').bind(idOf(body.id)).first();
    if (!p) return fail('없는 글이에요.', 404);
    if (p.cat === 'poll') return fail('투표 글은 말머리를 바꿀 수 없어요.');
    await db.prepare('UPDATE posts SET cat = ? WHERE id = ?').bind(body.cat, idOf(body.id)).run();
    return json({ ok: true });
  }

  // ---------- 일정 ----------
  if (section === 'events' && m === 'GET') {
    const page = pageOf(url);
    const when = url.searchParams.get('when');
    const where = ['1 = 1'];
    const args = [];
    if (when === 'up') { where.push('e.starts_at >= ?'); args.push(kstStamp()); }
    if (when === 'past') { where.push('e.starts_at < ?'); args.push(kstStamp()); }
    const w = where.join(' AND ');
    const [rows, cnt] = await db.batch([
      db.prepare(`SELECT e.id, e.kind, e.title, e.region, e.place, e.starts_at, e.max_people, e.attendee_count, e.hidden, e.canceled, e.newbie, e.store_id, u.nick, u.id AS uid,
          (SELECT COUNT(*) FROM event_members m WHERE m.event_id = e.id AND m.status = 'attended') AS att,
          (SELECT COUNT(*) FROM event_members m WHERE m.event_id = e.id AND m.status = 'noshow') AS ns,
          (SELECT COUNT(*) FROM event_members m WHERE m.event_id = e.id AND m.status = 'wait') AS wait
        FROM events e JOIN users u ON u.id = e.user_id WHERE ${w} ORDER BY e.starts_at ${when === 'up' ? 'ASC' : 'DESC'} LIMIT ? OFFSET ?`).bind(...args, PER, (page - 1) * PER),
      db.prepare(`SELECT COUNT(*) AS n FROM events e WHERE ${w}`).bind(...args),
    ]);
    return json({ ok: true, page, per: PER, total: cnt.results[0].n, rows: rows.results });
  }
  if (section === 'events' && idOf(a) && b === 'cancel' && m === 'POST') {
    const body = await readBody(request, 300) || {};
    const eid = idOf(a);
    const e = await db.prepare('SELECT title FROM events WHERE id = ?').bind(eid).first();
    if (!e) return fail('없는 일정이에요.', 404);
    await db.prepare('UPDATE events SET canceled = ? WHERE id = ?').bind(body.canceled ? 1 : 0, eid).run();
    if (body.canceled) {
      const { results } = await db.prepare("SELECT user_id FROM event_members WHERE event_id = ?").bind(eid).all();
      for (const r of results) await note(env, r.user_id, 'event', `‘${e.title}’ 일정이 취소됐어요.`, `/community/event/?id=${eid}`);
    }
    return json({ ok: true });
  }

  // ---------- 매장 ----------
  if (section === 'stores' && !a && m === 'GET') {
    const st = ['pending', 'ok', 'rejected', 'hidden'].includes(url.searchParams.get('status')) ? url.searchParams.get('status') : '';
    const q = oneLine(url.searchParams.get('q'), 30);
    const where = ['1 = 1'];
    const args = [];
    if (st) { where.push('s.status = ?'); args.push(st); }
    if (q) { where.push('(s.name LIKE ? OR s.area LIKE ? OR s.address LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
    const { results } = await db.prepare(`SELECT s.*, u.nick AS owner_nick, (SELECT COUNT(*) FROM events e WHERE e.store_id = s.id) AS events, (SELECT COUNT(*) FROM plays p WHERE p.store_id = s.id) AS plays
      FROM stores s LEFT JOIN users u ON u.id = s.owner_id WHERE ${where.join(' AND ')} ORDER BY CASE s.status WHEN 'pending' THEN 0 ELSE 1 END, s.id DESC LIMIT 200`).bind(...args).all();
    const cnt = await db.prepare('SELECT status, COUNT(*) AS n FROM stores GROUP BY status').all();
    return json({ ok: true, stores: results, counts: cnt.results, kinds: STORE_KINDS, regions: REGIONS });
  }
  if (section === 'stores' && (idOf(a) || a === 'new') && m === 'POST') {
    const body = await readBody(request, 14000) || {};
    const sid = idOf(a);
    if (body.action === 'status') {
      const s = await db.prepare('SELECT owner_id, name, status FROM stores WHERE id = ?').bind(sid).first();
      if (!s) return fail('없는 매장이에요.', 404);
      const next = ['ok', 'rejected', 'hidden', 'pending'].includes(body.status) ? body.status : '';
      if (!next) return fail('상태를 골라 주세요.');
      const memo = oneLine(body.memo, 200);
      await db.prepare('UPDATE stores SET status = ?, admin_memo = ?, updated_at = ? WHERE id = ?').bind(next, memo, nowIso(), sid).run();
      if (s.owner_id && next !== s.status) {
        if (next === 'ok') {
          await award(env, s.owner_id, 'store_ok', sid);
          await checkBadges(env, request, s.owner_id, ['store1']);
          await note(env, s.owner_id, 'store', `‘${s.name}’ 매장이 룰룰에 공개됐어요.`, `/stores/view/?id=${sid}`);
        } else if (next === 'rejected') {
          await note(env, s.owner_id, 'store', `‘${s.name}’ 매장 등록을 다시 확인해 주세요.${memo ? ' ' + memo : ''}`, '/stores/apply/');
        }
      }
      return json({ ok: true });
    }
    if (body.action === 'owner') {
      const nick = oneLine(body.nick, 12);
      const u = nick ? await db.prepare("SELECT id FROM users WHERE nick = ? AND status = 'ok'").bind(nick).first() : null;
      if (nick && !u) return fail('그 닉네임의 회원을 찾지 못했어요.', 404);
      await db.prepare('UPDATE stores SET owner_id = ? WHERE id = ?').bind(u ? u.id : 0, sid).run();
      return json({ ok: true });
    }
    // 운영팀이 직접 등록하거나 고치기
    const { f, err } = await readStoreForm(env, request, body);
    if (err) return fail(err);
    if (a === 'new') {
      const r = await db.prepare('INSERT INTO stores (owner_id, name, kind, region, area, address, hours, price, intro, link, games, more_games, perk, status, note, created_at, updated_at) VALUES (0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(f.name, f.kind, f.region, f.area, f.address, f.hours, f.price, f.intro, f.link, f.games, f.more_games, f.perk, body.status === 'ok' ? 'ok' : 'pending', '운영팀 등록', nowIso(), nowIso()).run();
      return json({ ok: true, id: r.meta.last_row_id });
    }
    await db.prepare('UPDATE stores SET name = ?, kind = ?, region = ?, area = ?, address = ?, hours = ?, price = ?, intro = ?, link = ?, games = ?, more_games = ?, perk = ?, updated_at = ? WHERE id = ?')
      .bind(f.name, f.kind, f.region, f.area, f.address, f.hours, f.price, f.intro, f.link, f.games, f.more_games, f.perk, nowIso(), sid).run();
    return json({ ok: true, id: sid });
  }
  if (section === 'stores' && idOf(a) && m === 'GET') {
    const s = await db.prepare(`SELECT ${STORE_PUBLIC}, status, note, admin_memo, owner_id FROM stores WHERE id = ?`).bind(idOf(a)).first();
    if (!s) return fail('없는 매장이에요.', 404);
    const o = s.owner_id ? await db.prepare('SELECT nick FROM users WHERE id = ?').bind(s.owner_id).first() : null;
    return json({ ok: true, store: { ...s, owner_nick: o ? o.nick : '' } });
  }

  // ---------- 성장 제도 ----------
  if (section === 'growth' && m === 'GET') {
    const d30 = kstDay(29);
    const [lv, bd, acts, daily] = await db.batch([
      db.prepare("SELECT xp FROM users WHERE status = 'ok'"),
      db.prepare("SELECT b.badge, COUNT(*) AS n FROM user_badges b JOIN users u ON u.id = b.user_id WHERE u.status = 'ok' GROUP BY b.badge"),
      db.prepare('SELECT act, COUNT(*) AS n, SUM(pts) AS pts, COUNT(DISTINCT user_id) AS users FROM points WHERE day >= ? GROUP BY act ORDER BY pts DESC').bind(d30),
      db.prepare('SELECT day, COUNT(DISTINCT user_id) AS users, SUM(pts) AS pts FROM points WHERE day >= ? GROUP BY day ORDER BY day').bind(d30),
    ]);
    const levels = LEVELS.map((L, i) => ({ lv: i + 1, name: L.name, min: L.min, n: 0 }));
    lv.results.forEach((u) => { const l = levelInfo(u.xp); levels[l.lv - 1].n++; });
    const today = kstDay();
    const ws = weekStartOf(today);
    return json({
      ok: true, levels, badges: BADGES.map((x) => ({ key: x.key, name: x.name, tier: x.tier, desc: x.desc, n: (bd.results.find((r) => r.badge === x.key) || {}).n || 0 })),
      acts: acts.results.map((r) => ({ ...r, label: RULES[r.act] ? RULES[r.act][2] : r.act })), daily: daily.results,
      rules: Object.entries(RULES).map(([k, v]) => ({ act: k, pts: v[0], cap: v[1], label: v[2] })),
      missions: { today: dayMissions(today).map((x) => x[3]), week: weekMissions(ws).map((x) => x[3]), weekFrom: ws, weekTo: addDays(ws, 6), bingo: bingoBoard(today.slice(0, 7)).map((x) => x[3]) },
    });
  }

  // ---------- 사이트 설정 ----------
  if (section === 'site' && m === 'GET') {
    const banner = await getSetting(db, 'site_banner', null);
    const origin = url.origin;
    return json({
      ok: true, banner,
      social: socialConfig(env, request),
      keys: { google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET), kakao: !!env.KAKAO_REST_KEY, kakaoSecret: !!env.KAKAO_CLIENT_SECRET },
      redirects: { google: `${origin}/api/auth/oauth/google/callback`, kakao: `${origin}/api/auth/oauth/kakao/callback` },
      origin,
    });
  }
  if (section === 'site' && a === 'banner' && m === 'POST') {
    const body = await readBody(request, 1000) || {};
    const text = oneLine(body.text, 90);
    const link = oneLine(body.link, 160);
    if (link && !/^\/[A-Za-z0-9/_\-?=&.%#]*$/.test(link) && !/^https:\/\//.test(link)) return fail('링크는 /로 시작하는 룰룰 주소나 https:// 주소만 넣을 수 있어요.');
    const until = /^\d{4}-\d{2}-\d{2}$/.test(body.until || '') ? body.until : '';
    const tone = ['info', 'event', 'warn'].includes(body.tone) ? body.tone : 'info';
    await setSetting(db, 'site_banner', text ? { text, link, until, tone, at: nowIso() } : null);
    return json({ ok: true });
  }
  if (section === 'site' && a === 'notify-all' && m === 'POST') {
    // 전체 알림: 최근 90일 안에 들어온 회원에게만 (너무 많이 보내지 않도록 하루 한 번)
    const body = await readBody(request, 600) || {};
    const text = oneLine(body.text, 160);
    if (text.length < 5) return fail('알림 내용을 5자 이상 적어 주세요.');
    const last = await getSetting(db, 'notify_all_day', '');
    if (last === kstDay()) return fail('전체 알림은 하루에 한 번만 보낼 수 있어요.');
    const since = new Date(Date.now() - 90 * 86400e3).toISOString();
    const link = oneLine(body.link, 160) || '/community/';
    const r = await db.prepare("INSERT INTO notes (user_id, kind, text, link, created_at) SELECT id, 'admin', ?, ?, ? FROM users WHERE status = 'ok' AND last_at >= ?").bind(`운영팀: ${text}`, link, nowIso(), since).run();
    await setSetting(db, 'notify_all_day', kstDay());
    return json({ ok: true, sent: r.meta.changes || 0 });
  }
  void clip;
  return null;
}
