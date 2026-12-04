// 룰룰 매장 (보드게임카페·무인 카페·파티룸): 사장님이 등록 신청 → 운영팀 확인 → 공개
// - GET  /api/stores            공개 매장 목록 (region, kind, game, q, page)
// - GET  /api/stores/mine       내가 등록한 매장
// - GET  /api/stores/:id        매장 정보 + 다가오는 일정 + 최근 플레이 기록
// - POST /api/stores            등록 신청
// - POST /api/stores/:id        내 매장 고치기
import { json, fail, readBody, clip, oneLine, nowIso, kstStamp, assetJSON, REGIONS, STORE_KINDS, tooMany, logAction } from './util.js';
import { userCols } from './social.js';

const PER = 24;
const idOf = (s) => (/^\d{1,10}$/.test(String(s || '')) ? Number(s) : 0);
const URL_OK = /^https:\/\/[A-Za-z0-9.\-]+(\/[A-Za-z0-9/_\-?=&.%#~+]*)?$/;
export const STORE_PUBLIC = 'id, name, kind, region, area, address, hours, price, intro, link, games, more_games, perk, created_at, updated_at';

async function cleanGameList(env, request, list) {
  const d = await assetJSON(env, request, '/data/games.json');
  const known = d ? new Set(d.games.map((g) => g.s)) : null;
  const arr = (Array.isArray(list) ? list : String(list || '').split(',')).map((x) => String(x).trim()).filter((x) => /^[a-z0-9-]{1,40}$/.test(x) && (!known || known.has(x)));
  return [...new Set(arr)].slice(0, 80).join(',');
}

export async function readStoreForm(env, request, b) {
  const f = {
    name: oneLine(b.name, 30),
    kind: STORE_KINDS[b.kind] ? b.kind : 'cafe',
    region: REGIONS.includes(b.region) && b.region !== '온라인' ? b.region : '',
    area: oneLine(b.area, 30),
    address: oneLine(b.address, 80),
    hours: oneLine(b.hours, 60),
    price: oneLine(b.price, 60),
    intro: clip(b.intro, 1500),
    link: oneLine(b.link, 160),
    games: await cleanGameList(env, request, b.games),
    more_games: clip(b.more_games, 400),
    perk: oneLine(b.perk, 60),
  };
  if (f.name.length < 2) return { err: '매장 이름을 2자 이상 적어 주세요.' };
  if (!f.region) return { err: '지역을 골라 주세요.' };
  if (f.area.length < 2) return { err: '동네나 가까운 역을 적어 주세요. (예: 홍대입구역)' };
  if (f.intro.length < 10) return { err: '매장 소개를 10자 이상 적어 주세요.' };
  if (f.link && !URL_OK.test(f.link)) return { err: '링크는 https:// 로 시작하는 주소만 넣을 수 있어요.' };
  return { f };
}

export async function stores(request, env, parts, me) {
  const url = new URL(request.url);
  const db = env.DB;
  const m = request.method;
  const a = parts[0] || '';
  const id = idOf(a);

  if (m === 'GET' && !a) {
    const page = Math.min(Math.max(Number(url.searchParams.get('page')) || 1, 1), 100);
    const where = ["status = 'ok'"];
    const args = [];
    const region = url.searchParams.get('region');
    if (region && REGIONS.includes(region)) { where.push('region = ?'); args.push(region); }
    const kind = url.searchParams.get('kind');
    if (kind && STORE_KINDS[kind]) { where.push('kind = ?'); args.push(kind); }
    const game = url.searchParams.get('game');
    if (game && /^[a-z0-9-]{1,40}$/.test(game)) { where.push("(',' || games || ',') LIKE ?"); args.push(`%,${game},%`); }
    const q = oneLine(url.searchParams.get('q'), 30);
    if (q) { where.push('(name LIKE ? OR area LIKE ? OR address LIKE ? OR intro LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
    const w = where.join(' AND ');
    const now = kstStamp();
    const [rows, cnt, regions] = await db.batch([
      db.prepare(`SELECT id, name, kind, region, area, substr(intro, 1, 110) AS intro, perk, games,
          (SELECT COUNT(*) FROM events e WHERE e.store_id = stores.id AND e.hidden = 0 AND e.canceled = 0 AND e.starts_at >= ?) AS upcoming,
          (SELECT COUNT(*) FROM plays p WHERE p.store_id = stores.id AND p.hidden = 0) AS plays
        FROM stores WHERE ${w} ORDER BY upcoming DESC, plays DESC, id DESC LIMIT ? OFFSET ?`).bind(now, ...args, PER, (page - 1) * PER),
      db.prepare(`SELECT COUNT(*) AS n FROM stores WHERE ${w}`).bind(...args),
      db.prepare("SELECT region, COUNT(*) AS n FROM stores WHERE status = 'ok' GROUP BY region"),
    ]);
    const list = rows.results.map((r) => ({ ...r, gameCount: r.games ? r.games.split(',').length : 0, games: r.games ? r.games.split(',').slice(0, 6).join(',') : '' }));
    return json({ ok: true, page, per: PER, total: cnt.results[0].n, stores: list, regions: regions.results, kinds: STORE_KINDS });
  }

  if (m === 'GET' && a === 'mine') {
    if (!me) return fail('로그인이 필요해요.', 401);
    const { results } = await db.prepare(`SELECT ${STORE_PUBLIC}, status, note FROM stores WHERE owner_id = ? ORDER BY id DESC`).bind(me.id).all();
    return json({ ok: true, stores: results, kinds: STORE_KINDS });
  }

  if (m === 'GET' && id) {
    const s = await db.prepare(`SELECT ${STORE_PUBLIC}, status, owner_id FROM stores WHERE id = ?`).bind(id).first();
    const mine = !!me && !!s && s.owner_id === me.id;
    if (!s || (s.status !== 'ok' && !mine)) return fail('없거나 아직 공개되지 않은 매장이에요.', 404);
    const now = kstStamp();
    const [events, plays, popular] = await db.batch([
      db.prepare(`SELECT e.id, e.kind, e.title, e.starts_at, e.max_people, e.attendee_count, e.newbie, e.teach, ${userCols} FROM events e JOIN users u ON u.id = e.user_id WHERE e.store_id = ? AND e.hidden = 0 AND e.canceled = 0 AND e.starts_at >= ? ORDER BY e.starts_at LIMIT 10`).bind(id, now),
      db.prepare(`SELECT p.id, p.slug, p.day, p.players, p.result, p.memo, ${userCols} FROM plays p JOIN users u ON u.id = p.user_id WHERE p.store_id = ? AND p.hidden = 0 AND u.status = 'ok' ORDER BY p.day DESC, p.id DESC LIMIT 8`).bind(id),
      db.prepare('SELECT slug, COUNT(*) AS n FROM plays WHERE store_id = ? AND hidden = 0 GROUP BY slug ORDER BY n DESC LIMIT 6').bind(id),
    ]);
    const store = { ...s, mine };
    delete store.owner_id;
    if (!mine) delete store.status;
    return json({ ok: true, store, events: events.results, plays: plays.results, popular: popular.results, kinds: STORE_KINDS });
  }

  if (!me) return fail('로그인이 필요해요.', 401);

  if (m === 'POST' && !a) {
    const b = await readBody(request, 12000);
    if (!b) return fail('보낸 내용을 읽지 못했어요.');
    if (b.website) return json({ ok: true });
    if (!b.agree) return fail('매장 정보 공개와 운영 정책에 동의해 주세요.');
    const { f, err } = await readStoreForm(env, request, b);
    if (err) return fail(err);
    const own = await db.prepare("SELECT COUNT(*) AS n FROM stores WHERE owner_id = ? AND status != 'rejected'").bind(me.id).first();
    if (own.n >= 3) return fail('한 계정으로 매장은 세 곳까지 등록할 수 있어요. 더 필요하면 제휴·문의로 알려 주세요.');
    if (await tooMany(db, 'm:' + me.id, 'store', 3, 60 * 24)) return fail('오늘은 더 신청할 수 없어요. 내일 다시 해 주세요.', 429);
    await logAction(db, 'm:' + me.id, 'store');
    const note = clip(b.note, 400);
    const r = await db.prepare('INSERT INTO stores (owner_id, name, kind, region, area, address, hours, price, intro, link, games, more_games, perk, status, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(me.id, f.name, f.kind, f.region, f.area, f.address, f.hours, f.price, f.intro, f.link, f.games, f.more_games, f.perk, 'pending', note, nowIso(), nowIso()).run();
    return json({ ok: true, id: r.meta.last_row_id, status: 'pending' });
  }

  if (m === 'POST' && id) {
    const s = await db.prepare('SELECT owner_id, status FROM stores WHERE id = ?').bind(id).first();
    if (!s || s.owner_id !== me.id) return fail('내 매장만 고칠 수 있어요.', 403);
    if (s.status === 'hidden') return fail('운영팀이 가린 매장이에요. 제휴·문의로 연락해 주세요.', 403);
    const b = await readBody(request, 12000);
    if (!b) return fail('보낸 내용을 읽지 못했어요.');
    const { f, err } = await readStoreForm(env, request, b);
    if (err) return fail(err);
    const status = s.status === 'rejected' ? 'pending' : s.status;
    await db.prepare('UPDATE stores SET name = ?, kind = ?, region = ?, area = ?, address = ?, hours = ?, price = ?, intro = ?, link = ?, games = ?, more_games = ?, perk = ?, status = ?, updated_at = ? WHERE id = ?')
      .bind(f.name, f.kind, f.region, f.area, f.address, f.hours, f.price, f.intro, f.link, f.games, f.more_games, f.perk, status, nowIso(), id).run();
    return json({ ok: true, id, status });
  }
  return fail('없는 주소예요.', 404);
}
