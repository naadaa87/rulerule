// 구글·카카오로 가입하고 로그인하기
// 흐름: /api/auth/oauth/:p/start → (구글·카카오 동의 화면) → /api/auth/oauth/:p/callback
//  - 이미 연결된 계정이면 바로 로그인
//  - 처음이면 닉네임·동의만 받는 짧은 가입 화면(/account/?social=p)으로 보내요
//  - 로그인한 채로 mode=link 로 오면 지금 계정에 연결해요
// 저장하는 것: 서비스 이름(google/kakao)과 그 서비스가 주는 회원 번호(sub)뿐이에요. 이메일은 받지도 저장하지도 않아요.
//
// Cloudflare 비밀 값 (운영자가 직접 넣어요)
//  - GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
//  - KAKAO_REST_KEY (필수), KAKAO_CLIENT_SECRET (카카오 앱에서 '클라이언트 시크릿'을 켰을 때만)
//  - OAUTH_MOCK=1 은 내 컴퓨터(localhost)에서 시험할 때만 쓰여요
import { json, fail, readBody, clip, nowIso, randomToken, b64u, unb64u, REGIONS, ipHashOf, tooMany, logAction } from './util.js';

export const PROVIDERS = {
  google: {
    name: '구글',
    on: (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    authUrl: (env, redirect, state) => 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirect, response_type: 'code', scope: 'openid profile', state, prompt: 'select_account',
    }),
    async profile(env, redirect, code) {
      const t = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirect, grant_type: 'authorization_code' }),
      });
      const tk = await t.json().catch(() => null);
      if (!t.ok || !tk || !tk.access_token) return null;
      const u = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { authorization: `Bearer ${tk.access_token}` } });
      const p = await u.json().catch(() => null);
      if (!u.ok || !p || !p.sub) return null;
      return { sub: String(p.sub), name: p.name || p.given_name || '' };
    },
  },
  kakao: {
    name: '카카오',
    on: (env) => !!env.KAKAO_REST_KEY,
    authUrl: (env, redirect, state) => 'https://kauth.kakao.com/oauth/authorize?' + new URLSearchParams({
      client_id: env.KAKAO_REST_KEY, redirect_uri: redirect, response_type: 'code', state,
    }),
    async profile(env, redirect, code) {
      const body = { grant_type: 'authorization_code', client_id: env.KAKAO_REST_KEY, redirect_uri: redirect, code };
      if (env.KAKAO_CLIENT_SECRET) body.client_secret = env.KAKAO_CLIENT_SECRET;
      const t = await fetch('https://kauth.kakao.com/oauth/token', {
        method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: new URLSearchParams(body),
      });
      const tk = await t.json().catch(() => null);
      if (!t.ok || !tk || !tk.access_token) return null;
      const u = await fetch('https://kapi.kakao.com/v2/user/me', { headers: { authorization: `Bearer ${tk.access_token}` } });
      const p = await u.json().catch(() => null);
      if (!u.ok || !p || !p.id) return null;
      const acc = p.kakao_account || {};
      const name = (acc.profile && acc.profile.nickname) || (p.properties && p.properties.nickname) || '';
      return { sub: String(p.id), name };
    },
  },
};

const isLocal = (request) => ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname);
const mockOn = (env, request) => env.OAUTH_MOCK === '1' && isLocal(request);
export const socialConfig = (env, request) => ({
  google: PROVIDERS.google.on(env) || mockOn(env, request),
  kakao: PROVIDERS.kakao.on(env) || mockOn(env, request),
});

const safeNext = (s) => (typeof s === 'string' && /^\/[a-z0-9/_\-?=&.%#]*$/i.test(s) && !s.startsWith('//') ? s.slice(0, 200) : '/community/');
const readCookie = (request, name) => {
  const m = (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? m[1] : '';
};
const cookie = (secure, name, val, maxAge, path) => `${name}=${val}; Path=${path || '/'}; HttpOnly;${secure ? ' Secure;' : ''} SameSite=Lax; Max-Age=${maxAge}`;
function redirect(to, cookies) {
  const h = new Headers({ location: to, 'cache-control': 'no-store' });
  (cookies || []).forEach((c) => h.append('set-cookie', c));
  return new Response(null, { status: 302, headers: h });
}

// ctx: { startSession, cookieOf, checkNick, grow, publicUser }
export async function oauth(request, env, parts, me, ctx) {
  const url = new URL(request.url);
  const secure = url.protocol === 'https:';
  const db = env.DB;
  const pk = parts[0];
  const step = parts[1];

  // 짧은 가입: 대기 중인 정보 보기 / 마치기
  if (pk === 'pending' && request.method === 'GET') {
    const row = await pendingRow(db, request);
    if (!row) return json({ ok: true, pending: null });
    return json({ ok: true, pending: { provider: row.provider, providerName: PROVIDERS[row.provider] ? PROVIDERS[row.provider].name : '', name: suggestNick(row.name, ctx.checkNick), next: row.next } });
  }
  if (pk === 'complete' && request.method === 'POST') {
    const row = await pendingRow(db, request);
    if (!row) return fail('가입 시간이 지났어요. 구글·카카오 버튼을 다시 눌러 주세요.', 410);
    const b = await readBody(request, 2000);
    if (!b) return fail('보낸 내용을 읽지 못했어요.');
    const nick = clip(b.nick, 12);
    if (!ctx.checkNick(nick)) return fail('닉네임은 한글, 영문, 숫자로 2~12자예요. 운영자로 오해할 수 있는 이름은 쓸 수 없어요.');
    if (!b.age14 || !b.terms || !b.privacy) return fail('만 14세 이상 확인과 약관, 개인정보 수집에 모두 동의해 주세요.');
    const ipk = await ipHashOf(request);
    if (await tooMany(db, ipk, 'signup', 10, 60)) return fail('짧은 시간에 가입을 너무 많이 했어요. 한 시간 뒤에 다시 해 주세요.', 429);
    const dupNick = await db.prepare('SELECT id FROM users WHERE nick = ?').bind(nick).first();
    if (dupNick) return fail('이미 쓰고 있는 닉네임이에요.', 409);
    const taken = await db.prepare('SELECT user_id FROM identities WHERE provider = ? AND sub = ?').bind(row.provider, row.sub).first();
    if (taken) return fail('이미 가입된 계정이에요. 로그인 화면에서 다시 눌러 주세요.', 409);
    const region = REGIONS.includes(b.region) ? b.region : '';
    let login = '';
    for (let i = 0; i < 5 && !login; i++) {
      const cand = `${row.provider[0]}_${randomToken(6).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`;
      if (cand.length >= 6 && !(await db.prepare('SELECT 1 FROM users WHERE login = ?').bind(cand).first())) login = cand;
    }
    if (!login) return fail('잠시 뒤 다시 시도해 주세요.', 500);
    const r = await db.prepare("INSERT INTO users (login, nick, pw, region, created_at, last_at) VALUES (?, ?, '', ?, ?, ?)").bind(login, nick, region, nowIso(), nowIso()).run();
    const id = r.meta.last_row_id;
    await db.batch([
      db.prepare('INSERT INTO identities (provider, sub, user_id, created_at) VALUES (?, ?, ?, ?)').bind(row.provider, row.sub, id, nowIso()),
      db.prepare('DELETE FROM oauth_pending WHERE token = ?').bind(row.token),
    ]);
    await logAction(db, ipk, 'signup');
    const sc = await ctx.startSession(env, id);
    const gain = await ctx.grow(env, request, id, 'welcome', 'welcome', ['welcome']);
    const inv = ctx.applyInvite ? await ctx.applyInvite(env, request, id, b.ref) : null;
    if (inv && gain) gain.pts += inv.pts;
    const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
    h.append('set-cookie', sc);
    h.append('set-cookie', cookie(secure, 'rr_op', '', 0));
    return new Response(JSON.stringify({ ok: true, next: row.next || '/community/', user: ctx.publicUser({ id, login, nick, region, bio: '', xp: gain ? gain.pts : 0 }), gain }), { headers: h });
  }
  if (pk === 'unlink' && request.method === 'POST') {
    if (!me) return fail('로그인이 필요해요.', 401);
    const b = await readBody(request, 300);
    const p = b && PROVIDERS[b.provider] ? b.provider : '';
    if (!p) return fail('어느 계정을 끊을지 알 수 없어요.');
    const { results } = await db.prepare('SELECT provider FROM identities WHERE user_id = ?').bind(me.id).all();
    const u = await db.prepare('SELECT pw FROM users WHERE id = ?').bind(me.id).first();
    const others = results.filter((x) => x.provider !== p).length + (u && u.pw ? 1 : 0);
    if (!others) return fail('로그인할 방법이 하나는 남아 있어야 해요. 먼저 비밀번호를 만들거나 다른 계정을 연결해 주세요.');
    await db.prepare('DELETE FROM identities WHERE user_id = ? AND provider = ?').bind(me.id, p).run();
    return json({ ok: true });
  }

  const P = PROVIDERS[pk];
  if (!P) return fail('없는 주소예요.', 404);
  const mock = mockOn(env, request);
  if (!P.on(env) && !mock) return redirect('/account/?oauth_error=off&p=' + pk);
  const redirectUri = `${url.origin}/api/auth/oauth/${pk}/callback`;

  if (step === 'start') {
    const mode = url.searchParams.get('mode') === 'link' ? 'link' : 'login';
    if (mode === 'link' && !me) return redirect('/account/?oauth_error=login');
    const state = randomToken(16);
    const val = b64u(new TextEncoder().encode(JSON.stringify({ s: state, n: safeNext(url.searchParams.get('next')), m: mode, p: pk })));
    const sc = cookie(secure, 'rr_oa', val, 600, '/api/auth/oauth');
    if (mock) {
      const who = (url.searchParams.get('mock') || 'tester').replace(/[^a-z0-9]/gi, '').slice(0, 20) || 'tester';
      return redirect(`${redirectUri}?code=mock-${who}&state=${state}`, [sc]);
    }
    return redirect(P.authUrl(env, redirectUri, state), [sc]);
  }

  if (step === 'callback') {
    const clear = cookie(secure, 'rr_oa', '', 0, '/api/auth/oauth');
    let st = null;
    try { st = JSON.parse(new TextDecoder().decode(unb64u(readCookie(request, 'rr_oa')))); } catch (e) { st = null; }
    if (url.searchParams.get('error')) return redirect('/account/?oauth_error=cancel', [clear]);
    if (!st || st.p !== pk || !st.s || st.s !== url.searchParams.get('state')) return redirect('/account/?oauth_error=state', [clear]);
    const code = url.searchParams.get('code') || '';
    let prof = null;
    if (mock && code.startsWith('mock-')) prof = { sub: 'mock:' + code.slice(5), name: code.slice(5) };
    else if (P.on(env) && code) { try { prof = await P.profile(env, redirectUri, code); } catch (e) { prof = null; } }
    if (!prof) return redirect('/account/?oauth_error=fail&p=' + pk, [clear]);
    const idRow = await db.prepare('SELECT i.user_id, u.status FROM identities i JOIN users u ON u.id = i.user_id WHERE i.provider = ? AND i.sub = ?').bind(pk, prof.sub).first();
    if (st.m === 'link') {
      if (!me) return redirect('/account/?oauth_error=login', [clear]);
      if (idRow && idRow.user_id !== me.id) return redirect('/account/?oauth_error=taken&p=' + pk, [clear]);
      const mine = await db.prepare('SELECT 1 FROM identities WHERE user_id = ? AND provider = ?').bind(me.id, pk).first();
      if (mine && !idRow) return redirect('/account/?oauth_error=already&p=' + pk, [clear]);
      if (!idRow) await db.prepare('INSERT INTO identities (provider, sub, user_id, created_at) VALUES (?, ?, ?, ?)').bind(pk, prof.sub, me.id, nowIso()).run();
      return redirect('/account/?linked=' + pk, [clear]);
    }
    if (idRow) {
      if (idRow.status !== 'ok') return redirect('/account/?oauth_error=blocked', [clear]);
      const sc = await ctx.startSession(env, idRow.user_id);
      return redirect(st.n || '/community/', [clear, sc]);
    }
    // 처음 오는 분: 닉네임만 정하면 가입 끝
    const token = randomToken(24);
    await db.prepare('DELETE FROM oauth_pending WHERE expires_at < ?').bind(nowIso()).run();
    await db.prepare('INSERT INTO oauth_pending (token, provider, sub, name, next, expires_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(token, pk, prof.sub, clip(prof.name, 40), st.n || '', new Date(Date.now() + 30 * 60e3).toISOString()).run();
    return redirect('/account/?social=' + pk, [clear, cookie(secure, 'rr_op', token, 1800)]);
  }
  return fail('없는 주소예요.', 404);
}

async function pendingRow(db, request) {
  const t = readCookie(request, 'rr_op');
  if (!t || t.length > 80) return null;
  const row = await db.prepare('SELECT * FROM oauth_pending WHERE token = ? AND expires_at > ?').bind(t, nowIso()).first();
  return row || null;
}
function suggestNick(name, checkNick) {
  const s = String(name || '').replace(/[^가-힣a-zA-Z0-9_]/g, '').slice(0, 12);
  return s && checkNick(s) ? s : '';
}
