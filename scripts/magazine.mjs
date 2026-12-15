// 룰룰 매거진: 매일 한 편씩 올라오는 보드게임 읽을거리
// 원고는 content/magazine/ 폴더에 글 하나당 JSON 파일 하나(YYYY-MM-DD-주소.json)예요.
// 쓰는 규칙, 칸 설명, 분류, 주제 목록은 content/magazine-plan.json에 있어요.
import fs from 'node:fs';
import path from 'node:path';

export function makeMagazine(h) {
  const { ROOT, layout, esc, abs, cfg, icon, bySlug, gameCard, buyMulti, bare, collections } = h;
  const PLAN = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'magazine-plan.json'), 'utf8'));
  const WPS = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'whitepaper.json'), 'utf8')).entries.map((e) => e.slug));
  const COLS = new Set(collections.map((c) => c.slug));
  const CATS = PLAN.cats;
  const CBY = Object.fromEntries(CATS.map((c) => [c.id, c]));
  const DIR = path.join(ROOT, 'content', 'magazine');
  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort() : [];
  const ALL = files.map((f) => ({ ...JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), file: f }));
  // 발행 시각(한국 시간)이 지나지 않은 글은 넣지 않아요. MAG_PREVIEW=1 이면 미리 봐요.
  const nowKst = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  const POSTS = ALL.filter((p) => process.env.MAG_PREVIEW === '1' || `${p.date} ${p.time || '00:00'}` <= nowKst)
    .sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`));
  const PBY = Object.fromEntries(ALL.map((p) => [p.s, p]));

  // ---------- 원고 점검 ----------
  const textOf = (p) => [p.answer, p.intro || '', ...(p.sections || []).flatMap((x) => [...(x.p || []), ...(x.list || []), x.tip || '']), ...(p.faq || []).map((f) => f[1])].join(' ');
  const problems = [];
  const seenT = new Map(), seenD = new Map();
  for (const p of ALL) {
    const at = `magazine/${p.file}`;
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.s || '')) problems.push(`${at}: 주소(s)는 영문 소문자·숫자·하이픈만 써요.`);
    if (!p.file.endsWith(`-${p.s}.json`) || !p.file.startsWith(p.date || 'x')) problems.push(`${at}: 파일 이름은 '날짜-주소.json'이어야 해요.`);
    if (ALL.filter((x) => x.s === p.s).length > 1) problems.push(`${at}: 주소 ${p.s}가 겹쳐요.`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date || '')) problems.push(`${at}: date는 YYYY-MM-DD예요.`);
    if (p.time && !/^\d{2}:\d{2}$/.test(p.time)) problems.push(`${at}: time은 HH:MM이에요.`);
    if (!CBY[p.cat]) problems.push(`${at}: 분류(cat) ${p.cat}가 magazine-plan.json에 없어요.`);
    for (const k of ['title', 'short', 'answer']) if (!p[k]) problems.push(`${at}: ${k}를 적어 주세요.`);
    if (p.short && (p.short.length < 60 || p.short.length > 170)) problems.push(`${at}: short(검색 설명)는 60~170자예요(지금 ${p.short.length}자).`);
    if (p.title && p.title.length > 60) problems.push(`${at}: title은 60자 안이에요.`);
    if (!p.sections || p.sections.length < 3) problems.push(`${at}: 본문 단락(sections)은 셋 이상이에요.`);
    if (!p.sources || p.sources.length < 2) problems.push(`${at}: 참고 자료(sources)는 둘 이상이에요.`);
    for (const x of p.sources || []) if (!/^https?:\/\//.test(x.u || '') || !x.t) problems.push(`${at}: 참고 자료에 제목(t)과 주소(u)가 모두 있어야 해요.`);
    for (const g of p.games || []) if (!bySlug[g]) problems.push(`${at}: games의 ${g}가 룰룰 게임에 없어요.`);
    for (const [q, a] of p.faq || []) if (!q || !a) problems.push(`${at}: faq는 [질문, 답] 짝이에요.`);
    for (const m of textOf(p).matchAll(/\[\[(game|story|wp|col|mag|page):([^|\]]+)\|/g)) {
      const [, kind, slug] = m;
      if ((kind === 'game' || kind === 'story') && !bySlug[slug]) problems.push(`${at}: 게임 주소 ${slug}가 없어요.`);
      if (kind === 'wp' && !WPS.has(slug)) problems.push(`${at}: 백서 주소 ${slug}가 없어요.`);
      if (kind === 'col' && !COLS.has(slug)) problems.push(`${at}: 추천 묶음 주소 ${slug}가 없어요.`);
      if (kind === 'mag' && !PBY[slug]) problems.push(`${at}: 매거진 글 주소 ${slug}가 없어요.`);
      if (kind === 'page' && !/^\/[a-z0-9\-/]*\/$/.test(slug)) problems.push(`${at}: 페이지 주소 ${slug} 모양이 이상해요.`);
    }
    if (/\[\[(?![a-z]+:[^|\]]+\|[^\]]+\]\])/.test(textOf(p))) problems.push(`${at}: 링크 표기 [[종류:주소|글자]] 모양이 깨졌어요.`);
    if (seenT.has(p.title)) problems.push(`${at}: 제목이 ${seenT.get(p.title)}와 같아요.`);
    if (seenD.has(p.short)) problems.push(`${at}: 검색 설명이 ${seenD.get(p.short)}와 같아요.`);
    seenT.set(p.title, p.file); seenD.set(p.short, p.file);
  }

  // ---------- 도우미 ----------
  const dot = (d) => d.replace(/-/g, '.');
  const dateText = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : ''; };
  const plainT = (t) => String(t || '').replace(/\[\[[a-z]+:[^|\]]+\|([^\]]+)\]\]/g, '$1');
  const readMin = (p) => Math.max(2, Math.round(plainT(textOf(p)).length / 500));
  const iso = (p) => `${p.date}T${p.time || '20:00'}:00+09:00`;
  const HREF = { game: (s) => `/games/${s}/`, story: (s) => `/stories/${s}/`, wp: (s) => `/whitepaper/${s}/`, col: (s) => `/collections/${s}/`, mag: (s) => `/magazine/${s}/`, page: (s) => s };
  const rich = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[\[(game|story|wp|col|mag|page):([^|\]]+)\|([^\]]+)\]\]/g, (_, k, s, l) => `<a href="${HREF[k](s)}">${l}</a>`);
  const ogOf = (p) => {
    const g = (p.games || []).find((s) => fs.existsSync(path.join(ROOT, 'src', 'static', 'img', 'og', `${s}.png`)));
    return g ? `/assets/img/og/${g}.png` : '/assets/img/og.png';
  };
  const crumbs = (list) => `<nav class="crumbs" aria-label="현재 위치">${list.map(([t, u], i) => (i < list.length - 1 ? `<a href="${u}">${esc(t)}</a>` : `<span>${esc(t)}</span>`)).join('<span aria-hidden="true">/</span>')}</nav>`;
  const crumbLD = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([t, u], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: abs(u) })) });

  const card = (p, eager = false) => `<a class="mg-card" href="/magazine/${p.s}/">
<span class="mg-img"><img src="${ogOf(p)}" width="1200" height="630" alt="" loading="${eager ? 'eager' : 'lazy'}" decoding="async"></span>
<span class="mg-body"><span class="mg-cat">${esc(CBY[p.cat].label)}</span><b>${esc(p.title)}</b><small>${esc(p.short)}</small><span class="mg-meta"><time datetime="${p.date}">${dot(p.date)}</time> · ${readMin(p)}분 읽기</span></span>
</a>`;
  const homeCards = (n = 3) => (POSTS.length ? `<section class="sec mg-home" aria-labelledby="mg-home-t"><div class="wrap">
<div class="sec-head"><h2 class="sec-title" id="mg-home-t">오늘의 보드게임 읽을거리</h2><a class="more-link" href="/magazine/">매거진 모두 보기</a></div>
<div class="mg-grid">${POSTS.slice(0, n).map((p) => card(p)).join('')}</div>
</div></section>` : '');
  const pills = (cur = '') => `<nav class="mg-cats" aria-label="매거진 분류"><a${cur ? '' : ' aria-current="page"'} href="/magazine/">전체</a>${CATS.filter((c) => POSTS.some((p) => p.cat === c.id)).map((c) => `<a${cur === c.id ? ' aria-current="page"' : ''} href="/magazine/cat/${c.id}/">${esc(c.label)} <small>${POSTS.filter((p) => p.cat === c.id).length}</small></a>`).join('')}</nav>`;
  const empty = '<p class="muted">첫 글을 준비하고 있어요. 매일 저녁 8시에서 9시 사이에 새 글이 올라와요.</p>';

  const pages = [];
  const urls = [];
  // 첫 화면
  {
    const p = '/magazine/';
    const tr = [['홈', '/'], ['룰룰 매거진', p]];
    const [top, ...rest] = POSTS;
    const body = `<section class="page-head"><div class="wrap">
${crumbs(tr)}
<p class="wp-kicker">매일 저녁 한 편</p>
<h1 class="page-title">룰룰 매거진: 보드게임 고르는 법부터 이기는 법까지</h1>
<p class="page-lead">비슷한 게임끼리 비교, 상황별 추천, 이기는 전략, 사기 전에 볼 것, 보드게임 소식과 전통놀이 이야기까지. 매일 저녁 8시에서 9시 사이에 한 편씩 올라와요. 출판사 설명서와 공개 자료로 확인한 내용만 쓰고, 글마다 참고한 자료를 밝혀 둬요.</p>
</div></section>
<div class="wrap mg-wrap">
${pills()}
${top ? `<a class="mg-hero" href="/magazine/${top.s}/"><span class="mg-img"><img src="${ogOf(top)}" width="1200" height="630" alt="" loading="eager" fetchpriority="high"></span><span class="mg-body"><span class="mg-cat">${esc(CBY[top.cat].label)} · ${dot(top.date)}</span><b>${esc(top.title)}</b><small>${esc(plainT(top.answer))}</small><span class="more-link">읽어 보기</span></span></a>` : empty}
${rest.length ? `<h2 class="sec-title">최근 글</h2><div class="mg-grid">${rest.slice(0, 24).map((x) => card(x)).join('')}</div>` : ''}
${POSTS.length > 25 ? '<p><a class="more-link" href="/magazine/all/">전체 글 목록</a></p>' : ''}
<p class="muted small mg-note">틀린 내용이나 바뀐 소식이 보이면 <button type="button" class="link-btn" data-report="">알려 주세요</button>. 확인한 뒤 글을 고치고 고친 날을 적어 둬요.</p>
</div>`;
    pages.push(['magazine/index.html', layout({ title: `룰룰 매거진 - 보드게임 비교, 추천, 전략, 구매 가이드 | ${cfg.siteName}`, description: '비슷한 보드게임 비교, 상황별 추천, 이기는 전략, 사기 전에 볼 것, 보드게임 소식과 전통놀이 이야기를 매일 한 편씩 올려요. 출판사 설명서와 공개 자료로 확인한 내용만 정리했어요.', keywords: ['보드게임 추천', '보드게임 비교', '보드게임 전략', '보드게임 매거진'], path: p, body, jsonld: [crumbLD(tr), { '@context': 'https://schema.org', '@type': 'Blog', name: `룰룰 매거진`, url: abs(p), inLanguage: 'ko', publisher: { '@type': 'Organization', name: cfg.siteName, url: abs('/') }, blogPost: POSTS.slice(0, 30).map((x) => ({ '@type': 'BlogPosting', headline: x.h1 || x.title, url: abs(`/magazine/${x.s}/`), datePublished: iso(x) })) }] })]);
    urls.push([p, 'daily', '0.8', POSTS[0] ? POSTS[0].date : '']);
  }
  // 분류
  for (const c of CATS.filter((c2) => POSTS.some((p) => p.cat === c2.id))) {
    const p = `/magazine/cat/${c.id}/`;
    const tr = [['홈', '/'], ['룰룰 매거진', '/magazine/'], [c.label, p]];
    const list = POSTS.filter((x) => x.cat === c.id);
    const body = `<section class="page-head"><div class="wrap">${crumbs(tr)}<p class="wp-kicker">룰룰 매거진</p><h1 class="page-title">${esc(c.h1 || c.label)}</h1><p class="page-lead">${esc(c.lead)}</p></div></section>
<div class="wrap mg-wrap">${pills(c.id)}<div class="mg-grid">${list.map((x, i) => card(x, i < 2)).join('')}</div></div>`;
    pages.push([`magazine/cat/${c.id}/index.html`, layout({ title: `${c.label} - 룰룰 매거진 | ${cfg.siteName}`, description: `${c.lead} 룰룰 매거진의 ${c.label} 글 ${list.length}편을 모았어요.`.slice(0, 160), path: p, body, jsonld: [crumbLD(tr), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${c.label} | 룰룰 매거진`, url: abs(p), inLanguage: 'ko', hasPart: list.map((x) => ({ '@type': 'BlogPosting', headline: x.h1 || x.title, url: abs(`/magazine/${x.s}/`), datePublished: iso(x) })) }] })]);
    urls.push([p, 'weekly', '0.5', list[0].date]);
  }
  // 전체 목록
  if (POSTS.length) {
    const p = '/magazine/all/';
    const tr = [['홈', '/'], ['룰룰 매거진', '/magazine/'], ['전체 글 목록', p]];
    const months = [...new Set(POSTS.map((x) => x.date.slice(0, 7)))];
    const body = `<section class="page-head"><div class="wrap">${crumbs(tr)}<h1 class="page-title">룰룰 매거진 전체 글 목록</h1><p class="page-lead">지금까지 올라온 글 ${POSTS.length}편을 달별로 모았어요.</p></div></section>
<div class="wrap mg-wrap">${months.map((m) => `<h2 class="sec-title">${m.slice(0, 4)}년 ${Number(m.slice(5))}월</h2><ul class="mg-list">${POSTS.filter((x) => x.date.startsWith(m)).map((x) => `<li><time datetime="${x.date}">${Number(x.date.slice(8))}일</time><a href="/magazine/${x.s}/">${esc(x.title)}</a><span>${esc(CBY[x.cat].label)}</span></li>`).join('')}</ul>`).join('')}</div>`;
    pages.push(['magazine/all/index.html', layout({ title: `룰룰 매거진 전체 글 목록 | ${cfg.siteName}`, description: `룰룰 매거진에 올라온 보드게임 글 ${POSTS.length}편을 달별로 모은 목록이에요. 게임 비교, 상황별 추천, 전략, 구매 가이드를 날짜순으로 찾아보세요.`, path: p, body, jsonld: [crumbLD(tr)] })]);
    urls.push([p, 'weekly', '0.4', POSTS[0].date]);
  }
  // 글 한 편
  POSTS.forEach((p, i) => {
    const url = `/magazine/${p.s}/`;
    const c = CBY[p.cat];
    const tr = [['홈', '/'], ['룰룰 매거진', '/magazine/'], [c.label, `/magazine/cat/${c.id}/`], [p.title, url]];
    const gs = (p.games || []).map((s) => bySlug[s]).filter(Boolean);
    const newer = POSTS[i - 1], older = POSTS[i + 1];
    const related = [...POSTS.filter((x) => x !== p && x.cat === p.cat), ...POSTS.filter((x) => x !== p && x.cat !== p.cat && (x.games || []).some((g) => (p.games || []).includes(g))), ...POSTS.filter((x) => x !== p)].filter((x, k, a) => a.indexOf(x) === k).slice(0, 3);
    const table = p.table ? `<div class="tbl-wrap"><table class="tbl mg-tbl"><caption>${esc(p.table.caption)}</caption><thead><tr>${p.table.head.map((x) => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${p.table.rows.map((r) => `<tr>${r.map((x, j) => (j === 0 ? `<th scope="row">${rich(x)}</th>` : `<td>${rich(x)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>${p.table.note ? `<p class="muted small">${esc(p.table.note)}</p>` : ''}` : '';
    const toc = [...p.sections.map((x, k) => [`s${k + 1}`, x.h]), ...(p.faq && p.faq.length ? [['faq', '자주 묻는 질문']] : [])];
    const sec = (x, k) => `<h2 class="story-h" id="s${k + 1}">${esc(x.h)}</h2>
${(x.p || []).map((t) => `<p>${rich(t)}</p>`).join('\n')}
${x.list ? `<ul class="mg-ul">${x.list.map((t) => `<li>${rich(t)}</li>`).join('')}</ul>` : ''}
${x.tip ? `<p class="mg-tip"><b>알아 두면 좋아요</b>${rich(x.tip)}</p>` : ''}
${p.table && p.table.after === k ? table : ''}`;
    const body = `<article class="story mg-post">
<header class="story-head"><div class="wrap-narrow">
${crumbs(tr)}
<p class="story-kicker mg-kicker"><a href="/magazine/">룰룰 매거진</a> · <a href="/magazine/cat/${c.id}/">${esc(c.label)}</a></p>
<h1 class="story-title">${esc(p.h1 || p.title)}</h1>
<div class="mg-answer"><p class="mg-answer-l">한눈에 보면</p><p>${esc(plainT(p.answer))}</p></div>
<p class="game-dates"><time datetime="${iso(p)}">${esc(dateText(p.date))}</time> 발행${p.updated ? ` · ${esc(dateText(p.updated))} 고침` : ''} · ${readMin(p)}분 읽기 · 참고 자료 ${p.sources.length}개</p>
${p.facts ? `<dl class="story-facts">${p.facts.map(([a, b]) => `<div><dt>${esc(b)}</dt><dd>${esc(a)}</dd></div>`).join('')}</dl>` : ''}
</div></header>
<div class="wrap-narrow story-body">
<figure class="mg-cover"><img src="${ogOf(p)}" width="1200" height="630" alt="${esc(p.title)}" loading="eager"></figure>
<nav class="mg-toc" aria-label="이 글의 차례"><p>차례</p><ol>${toc.map(([id, t]) => `<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ol></nav>
${p.intro ? `<p class="mg-intro">${rich(p.intro)}</p>` : ''}
${p.sections.map(sec).join('\n')}
${p.table && p.table.after == null ? table : ''}
${p.faq && p.faq.length ? `<section aria-labelledby="faq"><h2 class="story-h" id="faq">자주 묻는 질문</h2><div class="qa">${p.faq.map(([q, a]) => `<div class="qa-item"><p class="qa-q">${esc(q)}</p><p class="qa-a">${rich(a)}</p></div>`).join('')}</div></section>` : ''}
${gs.length ? `<section aria-labelledby="mg-g"><h2 class="story-h" id="mg-g">이 글에 나온 게임 하는법</h2><div class="grid-cards mg-games">${gs.slice(0, 6).map((g) => gameCard(g)).join('')}</div></section>` : ''}
${gs.length ? buyMulti(gs.map((g) => g.slug), `mag-${p.s}`.slice(0, 36), '이 글에 나온 게임 구매하기') : ''}
${p.tags && p.tags.length ? `<p class="mg-tags">${p.tags.map((t) => `<span>#${esc(t)}</span>`).join('')}</p>` : ''}
<section class="mg-src" aria-labelledby="mg-src"><h2 class="story-h" id="mg-src">참고한 자료</h2><ol>${p.sources.map((x) => `<li><a href="${esc(x.u)}" target="_blank" rel="noopener nofollow">${esc(x.t)}</a></li>`).join('')}</ol>
<p class="muted small">${esc(dateText(p.updated || p.date))} 기준으로 확인한 내용이에요. 판의 구성과 가격, 판매처는 바뀔 수 있어요. 고칠 곳이 보이면 <button type="button" class="link-btn" data-report="">알려 주세요</button>.</p></section>
<nav class="mg-nav" aria-label="이전 글과 다음 글">${older ? `<a href="/magazine/${older.s}/"><small>이전 글</small>${esc(older.title)}</a>` : '<span></span>'}${newer ? `<a class="next" href="/magazine/${newer.s}/"><small>다음 글</small>${esc(newer.title)}</a>` : ''}</nav>
</div>
${related.length ? `<section class="sec"><div class="wrap"><h2 class="sec-title">함께 읽기 좋은 글</h2><div class="mg-grid">${related.map((x) => card(x)).join('')}</div></div></section>` : ''}
</article>`;
    const jsonld = [crumbLD(tr), {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.h1 || p.title, name: p.title, description: p.short, abstract: plainT(p.answer),
      articleSection: c.label, keywords: (p.tags || []).join(', '), inLanguage: 'ko', datePublished: iso(p), dateModified: p.updated ? `${p.updated}T12:00:00+09:00` : iso(p),
      image: abs(ogOf(p)), mainEntityOfPage: abs(url), wordCount: plainT(textOf(p)).length,
      author: { '@type': 'Organization', name: `${cfg.siteName} 편집부`, url: abs('/about/') },
      publisher: { '@type': 'Organization', name: cfg.siteName, logo: { '@type': 'ImageObject', url: abs('/assets/img/icon-512.png') } },
      isPartOf: { '@type': 'Blog', name: '룰룰 매거진', url: abs('/magazine/') }, citation: p.sources.map((x) => x.u),
      about: gs.slice(0, 8).map((g) => ({ '@type': 'Game', name: g.name, url: abs(`/games/${g.slug}/`) })),
    }];
    if (p.faq && p.faq.length) jsonld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: plainT(a) } })) });
    pages.push([`magazine/${p.s}/index.html`, layout({ title: `${p.title} | 룰룰 매거진`, description: p.short, keywords: p.tags || [], path: url, body, jsonld, ogType: 'article', ogImage: ogOf(p), published: iso(p), modified: p.updated ? `${p.updated}T12:00:00+09:00` : iso(p) })]);
    urls.push([url, 'monthly', '0.7', p.updated || p.date, abs(ogOf(p))]);
  });

  const rss = POSTS.slice(0, 60).map((p) => ({ title: p.title, link: `/magazine/${p.s}/`, cat: `룰룰 매거진 · ${CBY[p.cat].label}`, desc: `${p.short} ${plainT(p.answer)}`, day: p.date, iso: iso(p) }));
  const llms = POSTS.length ? `## 룰룰 매거진 (매일 올라오는 보드게임 글)

- [룰룰 매거진](${abs('/magazine/')}): 게임 비교, 상황별 추천, 이기는 전략, 구매 가이드, 보드게임 소식. [전체 글 목록](${abs('/magazine/all/')})
${POSTS.slice(0, 40).map((p) => `- [${p.h1 || p.title}](${abs(`/magazine/${p.s}/`)}) (${p.date}): ${plainT(p.answer)}`).join('\n')}
` : '';
  const md = (t) => plainT(t).replace(/\*\*(.+?)\*\*/g, '$1');
  const llmsFull = POSTS.length ? `## 룰룰 매거진 글 (${POSTS.length}편)

${POSTS.map((p) => `### ${p.h1 || p.title}

주소: ${abs(`/magazine/${p.s}/`)} · ${p.date} 발행 · ${CBY[p.cat].label}

한눈에 보면: ${md(p.answer)}

${p.sections.map((x) => `#### ${x.h}\n\n${[...(x.p || []), ...(x.list || []).map((t) => '- ' + t), x.tip ? '팁: ' + x.tip : ''].filter(Boolean).map(md).join('\n\n')}`).join('\n\n')}

${p.faq && p.faq.length ? `#### 자주 묻는 질문\n\n${p.faq.map(([q, a]) => `- ${q} ${md(a)}`).join('\n')}\n\n` : ''}참고한 자료: ${p.sources.map((x) => `${x.t} (${x.u})`).join('; ')}
`).join('\n')}
` : '';
  return { pages, urls, rss, llms, llmsFull, homeCards, problems, POSTS, count: POSTS.length };
}
