// 룰룰 보드게임 백서(제1권)와 전국 보드게임 공간 페이지를 만들어요.
// 원고: content/whitepaper.json (Word 원고에서 옮김), content/places.json (전국 매장·공간 조사, 2026-12-04 기준)
import fs from 'node:fs';
import path from 'node:path';

export function makeWhitepaper(h) {
  const { ROOT, layout, esc, abs, cfg, icon, bySlug, buyBox, bare } = h;
  const W = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'whitepaper.json'), 'utf8'));
  const P = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'places.json'), 'utf8'));
  const pages = [];
  const urls = [];
  const rss = [];
  const DAY = '2026-12-05';
  const PDF = '/assets/files/rulerule-boardgame-whitepaper-vol1.pdf';
  const PART = { korea: '한국 편', world: '세계 편' };
  const LV = { 입문: 'easy', 보통: 'normal', 심화: 'hard' };
  const E = W.entries;
  const bySlugW = Object.fromEntries(E.map((e) => [e.slug, e]));
  const byGame = Object.fromEntries(E.filter((e) => e.game).map((e) => [e.game, e]));
  const crumbs = (list) => `<nav class="crumbs" aria-label="현재 위치">${list.map(([t, u], i) => (u && i < list.length - 1 ? `<a href="${u}">${esc(t)}</a>` : `<span>${esc(t)}</span>`)).join('<span aria-hidden="true">/</span>')}</nav>`;
  const crumbLD = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([t, u], i) => ({ '@type': 'ListItem', position: i + 1, name: t, item: abs(u) })) });
  const ext = (r) => `<a href="${esc(r.u)}" target="_blank" rel="noopener nofollow">${esc(r.t)}</a>`;
  const table = (rows, cap) => `<div class="tbl-wrap"><table class="tbl wp-tbl">${cap ? `<caption class="sr">${esc(cap)}</caption>` : ''}<thead><tr>${rows[0].map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<th scope="row">${esc(c)}</th>` : `<td>${esc(c)}</td>`)).join('')}</tr>`).join('')}</tbody></table></div>`;
  // 본문에 나오는 다른 해설 이름을 링크로
  const NAMES = E.map((e) => [e.title.replace(/[?!]$/, ''), e.slug]).sort((a, b) => b[0].length - a[0].length);
  const linkify = (text, self) => {
    let s = esc(text);
    const done = new Set();
    for (const [n, slug] of NAMES) {
      if (slug === self || done.has(slug) || n.length < 2) continue;
      const re = new RegExp(`(?<![가-힣>])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
      if (re.test(s)) { s = s.replace(re, `<a href="/whitepaper/${slug}/">${n}</a>`); done.add(slug); }
    }
    return s;
  };
  const card = (e) => `<a class="wp-card" href="/whitepaper/${e.slug}/" data-lv="${LV[e.facts['체감 난도']] || ''}" data-part="${e.part}" data-rule="${e.game ? 1 : 0}">
<span class="wp-card-no">${PART[e.part]} ${String(e.no).padStart(2, '0')}</span>
<b>${esc(e.title)}</b><small class="wp-card-en">${esc(e.orig)}</small>
<span class="wp-card-meta">${esc(e.facts['인원'])} · ${esc(e.facts['주요 구조'])}</span>
<span class="wp-card-foot"><span class="wp-lv lv-${LV[e.facts['체감 난도']] || 'easy'}">${esc(e.facts['체감 난도'])}</span>${e.game ? '<span class="wp-has">룰 보기 있음</span>' : ''}</span></a>`;

  // ---------- 해설 한 편 ----------
  for (const [i, e] of E.entries()) {
    const list = E.filter((x) => x.part === e.part);
    const idx = list.indexOf(e);
    const prev = list[idx - 1], next = list[idx + 1];
    const g = e.game ? bySlug[e.game] : null;
    const rel = (e.related || []).map((s) => bySlug[s]).filter(Boolean);
    const S = e.sections;
    const sec = (title, id) => (S[title] ? `<section class="wp-sec" id="${id}"><h2 class="h2">${esc(title)}</h2>${S[title].map((p) => `<p>${linkify(p, e.slug)}</p>`).join('')}</section>` : '');
    const p = `/whitepaper/${e.slug}/`;
    const trail = [['홈', '/'], ['보드게임 백서', '/whitepaper/'], [PART[e.part], `/whitepaper/#${e.part}`], [e.title, p]];
    const desc = `${e.title}(${e.orig}) 해설. ${S['어디서 시작됐나요'] ? S['어디서 시작됐나요'][0].slice(0, 70) : ''}… 인원 ${e.facts['인원']}, ${e.facts['주요 구조']}, 구매 전에 확인할 점까지 정리했어요.`;
    const body = `<section class="page-head wp-head">
<div class="wrap">
${crumbs(trail)}
<p class="wp-kicker">룰룰 보드게임 백서 제1권 · ${PART[e.part]} ${String(e.no).padStart(2, '0')}</p>
<h1 class="page-title">${esc(e.title)} <span class="wp-orig" lang="en">${esc(e.orig)}</span></h1>
<p class="wp-origin">${[e.origin, e.year, e.by].filter(Boolean).map(esc).join('<span aria-hidden="true"> · </span>')}</p>
<dl class="wp-facts">${Object.entries(e.facts).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
${g ? `<p class="row-btns"><a class="btn btn-main" href="/games/${g.slug}/">${icon('i-book')}${esc(bare(g.name))} 룰·하는법 보기</a><a class="btn btn-sub" href="/games/${g.slug}/#table">테이블 모드</a></p>` : ''}
</div>
</section>
<article class="wrap wp-article">
<div class="wp-main">
${sec('어디서 시작됐나요', 'origin')}
${sec('어떻게 진행하나요', 'play')}
${sec('구매 전에', 'buy-before')}
<div class="wp-fitcheck">
${e.fit ? `<div class="wp-fit"><h2 class="h3">${icon('i-people')}이런 자리에 어울립니다</h2><p>${linkify(e.fit, e.slug)}</p></div>` : ''}
${e.check ? `<div class="wp-check"><h2 class="h3">${icon('i-check')}이 점은 확인합니다</h2><p>${linkify(e.check, e.slug)}</p></div>` : ''}
</div>
<section class="wp-src"><h2 class="h3">자료와 판본 확인</h2><ul class="list">${e.sources.map((r) => `<li>${ext(r)}</li>`).join('')}${g ? `<li><a href="/games/${g.slug}/">룰룰 — ${esc(bare(g.name))} 빠른 규칙 보기</a></li>` : ''}</ul>
<p class="muted small">인원과 시간은 해설이 다루는 판본 기준이에요. 실제로 사려는 상품의 제목, 인원, 구성품, 언어를 한 번 더 확인해 주세요.</p></section>
${rel.length ? `<p class="tip">${icon('i-book')} 룰룰에서 비슷한 놀이의 규칙도 볼 수 있어요: ${rel.map((x) => `<a href="/games/${x.slug}/">${esc(bare(x.name))}</a>`).join(', ')}</p>` : ''}
${g ? buyBox(g) : ''}
<nav class="wp-pn" aria-label="이전·다음 해설">${prev ? `<a href="/whitepaper/${prev.slug}/"><small>이전 해설</small><b>${esc(prev.title)}</b></a>` : '<span></span>'}${next ? `<a class="wp-next" href="/whitepaper/${next.slug}/"><small>다음 해설</small><b>${esc(next.title)}</b></a>` : `<a class="wp-next" href="/whitepaper/#${e.part === 'korea' ? 'world' : 'method'}"><small>${e.part === 'korea' ? '이어서' : '마지막으로'}</small><b>${e.part === 'korea' ? '세계 편 보기' : '수록 기준과 출처'}</b></a>`}</nav>
</div>
<aside class="wp-side">
<div class="wp-side-box"><p class="wp-side-t">이 해설의 차례</p><ol>${S['어디서 시작됐나요'] ? '<li><a href="#origin">어디서 시작됐나요</a></li>' : ''}${S['어떻게 진행하나요'] ? '<li><a href="#play">어떻게 진행하나요</a></li>' : ''}${S['구매 전에'] ? '<li><a href="#buy-before">구매 전에</a></li>' : ''}</ol></div>
<div class="wp-side-box"><p class="wp-side-t">${PART[e.part]} 다른 해설</p><ul class="wp-side-list">${list.filter((x) => x !== e).slice(Math.max(0, idx - 3), Math.max(0, idx - 3) + 7).map((x) => `<li><a href="/whitepaper/${x.slug}/">${esc(x.title)}</a></li>`).join('')}</ul><a class="more-link" href="/whitepaper/#${e.part}">${PART[e.part]} 전체</a></div>
<div class="wp-side-box wp-pdf"><p class="wp-side-t">백서 PDF</p><p class="small muted">한국 18종 · 세계 28종 해설을 한 권으로 내려받아 볼 수 있어요.</p><a class="btn btn-sub btn-sm" href="${PDF}" download>${icon('i-down')}PDF 받기</a></div>
<div class="wp-side-box"><p class="wp-side-t">가까운 보드게임 공간</p><p class="small muted">한 판 해 보고 사고 싶다면 근처 보드게임카페부터 찾아보세요.</p><a class="more-link" href="/places/">전국 보드게임 공간 ${P.places.length}곳</a></div>
</aside>
</article>`;
    pages.push([`whitepaper/${e.slug}/index.html`, layout({
      title: `${e.title} 유래와 구매 가이드 | ${e.orig} - ${cfg.siteName} 보드게임 백서`,
      description: desc,
      keywords: [`${e.title}`, `${e.title} 유래`, `${e.title} 보드게임`, `${e.title} 구매`, e.orig],
      path: p, body, ogType: 'article', published: `${DAY}T09:00:00+09:00`, modified: `${DAY}T09:00:00+09:00`,
      jsonld: [
        { '@context': 'https://schema.org', '@type': 'Article', headline: `${e.title} — 어디서 시작됐고, 누구와 하면 좋을까`, about: { '@type': 'Game', name: e.title, alternateName: e.orig }, inLanguage: 'ko', datePublished: DAY, dateModified: DAY, author: { '@type': 'Organization', name: cfg.siteName }, publisher: { '@type': 'Organization', name: cfg.siteName, url: abs('/') }, isPartOf: { '@type': 'Book', name: `${W.title} ${W.vol}`, url: abs('/whitepaper/') }, mainEntityOfPage: abs(p), citation: e.sources.map((r) => r.u) },
        crumbLD(trail),
      ],
    })]);
    urls.push([p, 'monthly', '0.7', DAY]);
    rss.push({ title: `${e.title}(${e.orig}) 유래와 구매 가이드 — 룰룰 보드게임 백서`, link: p, cat: '보드게임 백서', desc, day: DAY });
    void i;
  }

  // ---------- 장 페이지 (게임을 보는 눈, 구조, 그림 규칙, 구매 가이드, 수록 기준) ----------
  const F = W.front;
  const chap = (slug, kicker, title, inner, desc, extraLD = []) => {
    const p = `/whitepaper/${slug}/`;
    const trail = [['홈', '/'], ['보드게임 백서', '/whitepaper/'], [title, p]];
    pages.push([`whitepaper/${slug}/index.html`, layout({
      title: `${title} - ${cfg.siteName} 보드게임 백서`, description: desc, path: p, ogType: 'article',
      body: `<section class="page-head wp-head"><div class="wrap">${crumbs(trail)}<p class="wp-kicker">${esc(kicker)}</p><h1 class="page-title">${esc(title)}</h1></div></section>
<article class="wrap wp-chapter">${inner}
<nav class="wp-chap-nav" aria-label="백서 장 목록">${CHAPS.map(([s, k, t]) => `<a class="${s === slug ? 'on' : ''}" href="/whitepaper/${s}/"><small>${esc(k)}</small><b>${esc(t)}</b></a>`).join('')}</nav>
</article>`,
      jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: title, inLanguage: 'ko', datePublished: DAY, author: { '@type': 'Organization', name: cfg.siteName }, isPartOf: { '@type': 'Book', name: `${W.title} ${W.vol}`, url: abs('/whitepaper/') } }, crumbLD(trail), ...extraLD],
    })]);
    urls.push([p, 'monthly', '0.6', DAY]);
  };
  const CHAPS = [['history', '01 게임을 보는 눈', F.history.title], ['mechanisms', '02 게임의 구조', F.mechanisms.title], ['visual', '그림으로 보는 규칙', F.visual.title], ['buying', '03 구매 가이드', F.buying.title], ['method', '부록 B', F.method.title]];
  const refsHTML = (refs) => `<ol class="wp-refs">${refs.map((r) => `<li>${/rulerule\.kr/.test(r.u) ? `<a href="${esc(r.u.replace(/^https:\/\/rulerule\.kr/, ''))}">${esc(r.t)}</a>` : ext(r)}</li>`).join('')}</ol>`;
  chap('history', F.history.kicker, F.history.title, `${F.history.p.map((x) => `<p class="wp-lead">${esc(x)}</p>`).join('')}
<ol class="wp-timeline">${F.history.table.slice(1).map((r) => `<li><span class="wp-tl-when">${esc(r[0])}</span><b>${linkify(r[1])}</b><p>${esc(r[2])}</p></li>`).join('')}</ol>
<p class="muted small">${esc(F.history.note)}</p>${refsHTML(F.history.refs)}`, '보드게임의 역사를 우르의 게임판, 윷놀이, 독일 올해의 게임상, 현대 가족·전략 게임, 한국 작가의 2020년대 작품까지 다섯 장면으로 짚어요.');
  const GLOSS = { '타일 놓기': '타일 놓기', '덱 만들기': '덱 빌딩', '일꾼 놓기': '일꾼 놓기', '트릭테이킹': '트릭 테이킹', '블러핑': '블러핑', '세트 모으기': '세트 컬렉션' };
  chap('mechanisms', F.mechanisms.kicker, F.mechanisms.title, `${F.mechanisms.p.map((x) => `<p class="wp-lead">${esc(x)}</p>`).join('')}
<div class="wp-mech">${F.mechanisms.table.slice(1).map((r) => `<div class="wp-mech-card"><h2 class="h3">${esc(r[0])}</h2><p>${esc(r[1])}</p><p class="wp-mech-check"><b>매장에서 확인할 점</b> ${esc(r[2])}</p></div>`).join('')}</div>
<h2 class="h2">한 차례를 기억하는 법</h2>
<ol class="wp-steps">${F.mechanisms.steps.map((x) => `<li>${esc(x.replace(/^0\d\s+/, ''))}</li>`).join('')}</ol>
<p class="tip">${icon('i-book')} 용어의 뜻과 그 말이 나오는 게임은 <a href="/glossary/">보드게임 용어 사전</a>에서 더 볼 수 있어요.${Object.values(GLOSS).length ? '' : ''}</p>`, '타일 놓기, 세트 모으기, 덱 만들기, 일꾼 놓기, 트릭테이킹, 협력과 추리, 블러핑까지 보드게임을 고를 때 알아 두면 좋은 구조를 한 차례의 결정으로 설명해요.');
  chap('visual', F.visual.kicker, F.visual.title, `${F.visual.p.map((x) => `<p class="wp-lead">${esc(x)}</p>`).join('')}
<figure class="wp-fig"><img src="/assets/img/whitepaper/baduk-capture.webp" width="1480" height="570" alt="왼쪽: 흰 돌 하나를 검은 돌 셋이 둘러싸고 아래쪽 빈 교차점 하나만 남은 모습. 오른쪽: 검은 돌이 그 자리를 채워 흰 돌을 들어낸 모습." loading="lazy"><figcaption>${esc(F.visual.caption)}</figcaption></figure>
<ol class="wp-steps wp-steps3">${F.visual.table[0].map((t, i) => `<li><b>${esc(t)}</b><span>${esc(F.visual.table[1][i])}</span></li>`).join('')}</ol>
<p>${linkify(F.visual.after)}</p>${refsHTML(F.visual.refs)}`, '바둑에서 돌이 잡히는 원리(활로)를 그림 두 장으로 설명하고, 다른 게임을 읽을 때도 쓸 수 있는 살피기·고르기·판의 변화 순서를 정리했어요.');
  chap('buying', F.buying.kicker, F.buying.title, `${F.buying.p.map((x) => `<p class="wp-lead">${esc(x)}</p>`).join('')}
<div class="wp-buy">${F.buying.table.slice(1).map((r) => `<div class="wp-buy-row"><h2 class="h3">${esc(r[0])}</h2><p><b>먼저 확인할 조건</b> ${esc(r[1])}</p><p><b>본문에서 찾아볼 후보</b> ${linkify(r[2])}</p></div>`).join('')}</div>
${F.buying.subs.map((x) => `<h2 class="h2">${esc(x.h)}</h2><p>${esc(x.p)}</p>`).join('')}
<p class="row-btns"><a class="btn btn-main" href="/places/">${icon('i-store')}가까운 보드게임 공간 찾기</a><a class="btn btn-sub" href="/recommend/">상황별 보드게임 추천</a><a class="btn btn-sub" href="/plan/">모임 게임 짜기</a></p>`, '보드게임을 사기 전에 자주 만드는 자리(둘이서, 친구 셋·넷, 처음 만난 다섯 명 이상, 오래 즐길 취미, 가족)와 장바구니 앞에서 확인할 항목을 정리했어요.');
  chap('method', '부록 B', F.method.title, `${F.method.subs.map((x) => `<h2 class="h2">${esc(x.h)}</h2><p>${esc(x.p)}</p>`).join('')}${refsHTML(F.method.refs)}`, '룰룰 보드게임 백서의 수록 기준, 연도·인원·시간을 읽는 법, 판본 확인 방법과 주요 출처를 밝혀요.');

  // ---------- 백서 첫 화면 ----------
  {
    const p = '/whitepaper/';
    const KO = E.filter((e) => e.part === 'korea'), WO = E.filter((e) => e.part === 'world');
    const body = `<section class="wp-cover">
<div class="wrap wp-cover-grid">
<div>
${crumbs([['홈', '/'], ['보드게임 백서', p]])}
<p class="wp-kicker">${esc(W.vol)} · 2026년 12월</p>
<h1 class="wp-cover-t">${esc(W.title)}</h1>
<p class="wp-cover-sub">${esc(W.subtitle)}</p>
<p class="wp-cover-count"><span><b>${KO.length}</b>한국 편</span><span><b>${WO.length}</b>세계 편</span><span><b>100</b>룰룰 색인</span></p>
<p class="row-btns"><a class="btn btn-main" href="${PDF}" download>${icon('i-down')}PDF로 받기</a><a class="btn btn-sub" href="#korea">해설 읽기</a></p>
</div>
<img class="wp-cover-art" src="/assets/img/whitepaper/cover.webp" width="900" height="315" alt="" aria-hidden="true">
</div>
</section>
<section class="wrap wp-hub">
<div class="wp-intro">
<p class="wp-kicker">들어가며</p>
<h2 class="h2">${esc(F.intro.title)}</h2>
${F.intro.p.map((x) => `<p>${esc(x)}</p>`).join('')}
<h3 class="h3">${esc(F.intro.h2)}</h3>
<p>${esc(F.intro.p2)}</p>
${table(F.intro.order, '읽는 순서')}
</div>
<h2 class="h2">먼저 읽어 두면 좋은 장</h2>
<div class="wp-chaps">${CHAPS.map(([s, k, t]) => `<a href="/whitepaper/${s}/"><small>${esc(k)}</small><b>${esc(t)}</b></a>`).join('')}</div>
<div class="wp-filter" data-wpfilter>
<div class="chips" role="radiogroup" aria-label="체감 난도">${[['', '전체'], ['easy', '입문'], ['normal', '보통'], ['hard', '심화']].map(([v, t]) => `<button type="button" class="chip" role="radio" aria-checked="${v === ''}" data-lv="${v}">${t}</button>`).join('')}</div>
<button type="button" class="chip" aria-pressed="false" data-rulef>룰룰에 룰 보기가 있는 게임</button>
</div>
<h2 class="h2 wp-part-h" id="korea">04 한국 편 <small>전통놀이와 한국 창작 보드게임 ${KO.length}종</small></h2>
<p class="muted">윷놀이, 고누, 장기, 승경도놀이 같은 전통놀이와 김건희, 오준원, 한의진, 주봉환 등 한국 작가의 현대 보드게임이에요.</p>
<div class="wp-cards" data-wpcards>${KO.map(card).join('')}</div>
<h2 class="h2 wp-part-h" id="world">05 세계 편 <small>고전과 현대 보드게임 ${WO.length}종</small></h2>
<p class="muted">우르의 왕실 게임과 체스, 바둑 같은 고전부터 2026년 독일 올해의 게임 디토!까지예요.</p>
<div class="wp-cards" data-wpcards>${WO.map(card).join('')}</div>
<div class="tip-box" id="method"><h2 class="h2">부록 A · B</h2><p>룰룰에서 바로 읽는 게임·놀이 100편은 <a href="/rules/">보드게임 룰 모음</a>에, 백서의 수록 기준과 출처는 <a href="/whitepaper/method/">수록 기준과 출처</a>에 정리했어요. 오탈자나 사실과 다른 곳을 발견하면 <a href="/contact/?kind=etc">알려 주세요</a>.</p></div>
</section>`;
    pages.push(['whitepaper/index.html', layout({
      title: `룰룰 보드게임 백서 제1권 | 한국 ${KO.length}종·세계 ${WO.length}종 유래와 구매 가이드 - ${cfg.siteName}`,
      description: `윷놀이, 장기, 커피 러시, 오딘부터 카탄, 아줄, 스카이 팀, 디토!까지. 한국과 세계의 보드게임 ${E.length}종이 어디서 시작됐고 어떻게 진행되며 누구와 하면 좋은지, 사기 전에 무엇을 확인할지 정리한 룰룰 보드게임 백서예요. PDF로도 받을 수 있어요.`,
      keywords: ['보드게임 백서', '보드게임 역사', '보드게임 유래', '보드게임 구매 가이드', '한국 보드게임', '한국 창작 보드게임', '독일 올해의 게임'],
      path: p, body, scripts: ['wp.js'],
      jsonld: [
        { '@context': 'https://schema.org', '@type': 'Book', name: `${W.title} ${W.vol}`, alternateName: W.subtitle, inLanguage: 'ko', datePublished: '2026-12', bookEdition: W.vol, author: { '@type': 'Organization', name: cfg.siteName }, publisher: { '@type': 'Organization', name: cfg.siteName, url: abs('/') }, url: abs(p), encoding: { '@type': 'MediaObject', contentUrl: abs(PDF), encodingFormat: 'application/pdf' }, hasPart: E.map((e) => ({ '@type': 'Article', name: e.title, url: abs(`/whitepaper/${e.slug}/`) })) },
        crumbLD([['홈', '/'], ['보드게임 백서', p]]),
      ],
    })]);
    urls.push([p, 'monthly', '0.8', DAY]);
  }

  // ---------- 전국 보드게임 공간 ----------
  const PL = P.places;
  const REG = P.regions;
  const REG_ORDER = Object.keys(REG);
  const GROUPN = { cafe: '보드게임카페', public: '공공 공간', etc: '판매점·모임 공간' };
  const q = (s) => encodeURIComponent(s);
  const nv = (x) => x.nv || `https://map.naver.com/p/search/${q(`${x.n} ${x.a}`)}`;
  const kk = (x) => x.kk || `https://map.kakao.com/link/search/${q(`${x.n} ${x.a}`)}`;
  const gg = (x) => x.gg || `https://www.google.com/maps/search/?api=1&query=${q(`${x.n} ${x.a}`)}`;
  const placeLi = (x) => `<li class="pl-item" data-n="${esc(`${x.n} ${x.a} ${x.b}`.toLowerCase())}" data-g="${x.g}" data-pid="${esc(x.id)}">
<div class="pl-top"><b class="pl-n">${esc(x.n)}</b><span class="pl-k pl-k-${x.g}">${esc(x.k)}</span></div>
<p class="pl-a">${icon('i-pin')}${esc(x.a)}</p>
${x.m ? `<p class="pl-m">${esc(x.m)}</p>` : ''}
<p class="pl-links">${x.t ? `<a href="tel:${esc(x.t.replace(/[^0-9]/g, ''))}">${esc(x.t)}</a>` : ''}<a href="${esc(nv(x))}" target="_blank" rel="noopener nofollow">네이버지도</a><a href="${esc(kk(x))}" target="_blank" rel="noopener nofollow">카카오맵</a><a href="${esc(gg(x))}" target="_blank" rel="noopener nofollow">구글지도</a>${x.src ? `<a class="pl-src" href="${esc(x.src)}" target="_blank" rel="noopener nofollow">근거: ${esc(x.basis)}</a>` : ''}<button type="button" class="link-btn pl-fix" data-pfix>정보가 달라요</button></p>
</li>`;
  const counts = Object.fromEntries(REG_ORDER.map((r) => [r, PL.filter((x) => x.r === r).length]));
  const brands = {};
  PL.forEach((x) => { if (x.b) brands[x.b] = (brands[x.b] || 0) + 1; });
  const notice = `<p class="pl-notice">${icon('i-check')}<span>브랜드 공식 매장 안내나 운영기관 자료로 상호와 주소를 확인한 곳이에요(${P.checked.slice(0, 4)}년 ${Number(P.checked.slice(5, 7))}월 ${Number(P.checked.slice(8))}일 기준). 영업시간과 휴무, 폐업·이전은 바뀔 수 있으니 방문 전에 지도나 전화로 꼭 확인해 주세요. 전국의 모든 매장을 담은 목록은 아니에요.</span></p>`;
  const cityPath = (r, c) => (PL.filter((x) => x.r === r && x.c === c).length >= 3 ? `/places/${REG[r]}/${encodeURIComponent(c.replace(/\s+/g, '-'))}/` : '');
  for (const r of REG_ORDER) {
    const list = PL.filter((x) => x.r === r);
    if (!list.length) continue;
    const cities = [...new Set(list.map((x) => x.c))].sort((a, b) => a.localeCompare(b, 'ko'));
    const p = `/places/${REG[r]}/`;
    const trail = [['홈', '/'], ['보드게임 공간 찾기', '/places/'], [`${r}`, p]];
    const cafes = list.filter((x) => x.g === 'cafe').length;
    const body = `<section class="page-head"><div class="wrap">${crumbs(trail)}
<h1 class="page-title">${esc(r)} 보드게임카페·보드게임 공간 ${list.length}곳</h1>
<p class="page-lead">${esc(r)}에서 보드게임을 할 수 있는 곳을 시·군·구별로 모았어요. 보드게임카페 ${cafes}곳${list.length - cafes ? `, 도서관·청소년 시설과 판매점·모임 공간 ${list.length - cafes}곳` : ''}이에요.</p>
<nav class="pl-jump" aria-label="시·군·구">${cities.map((c) => `<a class="pill pill-sm" href="#c-${esc(c.replace(/\s+/g, '-'))}">${esc(c)} ${list.filter((x) => x.c === c).length}</a>`).join('')}</nav>
</div></section>
<section class="wrap pl-page" data-plpage>
${notice}
<label class="pl-search"><span class="sr">${esc(r)} 안에서 찾기</span><input type="search" placeholder="매장 이름, 동네, 브랜드로 찾기" data-plq></label>
${cities.map((c) => `<h2 class="h2 pl-city" id="c-${esc(c.replace(/\s+/g, '-'))}">${cityPath(r, c) ? `<a href="${cityPath(r, c)}">${esc(r)} ${esc(c)}</a>` : `${esc(r)} ${esc(c)}`} <small>${list.filter((x) => x.c === c).length}곳</small></h2>
<ul class="pl-list">${list.filter((x) => x.c === c).map(placeLi).join('')}</ul>`).join('\n')}
<p class="pl-empty muted" data-plempty hidden>찾는 곳이 없어요. 다른 이름으로 찾아보세요.</p>
<div class="tip-box"><h2 class="h2">매장을 운영하고 계신가요?</h2><p>목록의 정보가 바뀌었거나 빠진 곳이 있으면 <a href="/contact/?kind=etc">알려 주세요</a>. 룰룰 회원이라면 <a href="/stores/apply/">룰룰 매장으로 등록</a>해서 보유 게임과 번개 일정을 직접 올릴 수 있어요.</p></div>
<h2 class="h2">다른 지역</h2>
<div class="trad-links">${REG_ORDER.filter((x) => x !== r && counts[x]).map((x) => `<a class="pill" href="/places/${REG[x]}/">${esc(x)} ${counts[x]}</a>`).join('')}</div>
</section>`;
    pages.push([`places/${REG[r]}/index.html`, layout({
      title: `${r} 보드게임카페 ${list.length}곳 | ${cities.slice(0, 4).join('·')} 보드게임 공간 찾기 - ${cfg.siteName}`,
      description: `${r} 보드게임카페와 보드게임을 할 수 있는 공간 ${list.length}곳을 ${cities.slice(0, 6).join(', ')} 등 시·군·구별로 정리했어요. 주소, 전화, 네이버지도·카카오맵 링크와 확인 근거를 함께 볼 수 있어요.`,
      keywords: [`${r} 보드게임카페`, `${r} 보드게임`, ...cities.slice(0, 6).map((c) => `${c.split(' ')[0]} 보드게임카페`)],
      path: p, body, scripts: ['wp.js'],
      jsonld: [crumbLD(trail), { '@context': 'https://schema.org', '@type': 'ItemList', name: `${r} 보드게임카페·보드게임 공간`, numberOfItems: list.length, itemListElement: list.slice(0, 100).map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': x.g === 'cafe' ? 'EntertainmentBusiness' : 'Place', name: x.n, address: { '@type': 'PostalAddress', streetAddress: x.a, addressRegion: r, addressCountry: 'KR' }, ...(x.t ? { telephone: x.t } : {}) } })) }],
    })]);
    urls.push([p, 'weekly', '0.7', P.checked]);
  }
  // 시·군·구 페이지 (3곳 이상)
  const cityUrl = {};
  for (const r of REG_ORDER) {
    const list = PL.filter((x) => x.r === r);
    const cities = [...new Set(list.map((x) => x.c))];
    for (const c of cities) {
      const items = list.filter((x) => x.c === c);
      if (items.length < 3) continue;
      const p = `/places/${REG[r]}/${encodeURIComponent(c.replace(/\s+/g, '-'))}/`;
      cityUrl[`${r}|${c}`] = p;
      const trail = [['홈', '/'], ['보드게임 공간 찾기', '/places/'], [r, `/places/${REG[r]}/`], [c, p]];
      const short = c.split(' ').pop();
      const brandsHere = [...new Set(items.map((x) => x.b).filter(Boolean))].slice(0, 4);
      const body = `<section class="page-head"><div class="wrap">${crumbs(trail)}
<h1 class="page-title">${esc(r)} ${esc(c)} 보드게임카페 ${items.length}곳</h1>
<p class="page-lead">${esc(c)}에서 보드게임을 할 수 있는 곳이에요.${brandsHere.length ? ` ${brandsHere.map(esc).join(', ')} 같은 매장이 있어요.` : ''} 지도 링크로 위치를 보고, 가기 전에 전화로 영업 여부를 확인해 주세요.</p>
</div></section>
<section class="wrap pl-page" data-plpage>
${notice}
<label class="pl-search"><span class="sr">${esc(c)} 안에서 찾기</span><input type="search" placeholder="매장 이름, 동, 브랜드로 찾기" data-plq></label>
<h2 class="h2 pl-city">${esc(c)} <small>${items.length}곳</small></h2>
<ul class="pl-list">${items.map(placeLi).join('')}</ul>
<p class="pl-empty muted" data-plempty hidden>찾는 곳이 없어요.</p>
<div class="tip-box"><h2 class="h2">보드게임카페에서 무엇을 할까요?</h2><p>처음 만난 사람들과는 <a href="/collections/first-meeting/">처음 만난 사이 추천 게임</a>, 둘이라면 <a href="/collections/two-players/">2인 보드게임</a>을 보세요. 모임 시간에 맞춰 <a href="/plan/">게임 순서를 짜 주는 기능</a>도 있어요. ${esc(short)}에서 같이 할 사람을 찾는다면 <a href="/community/events/?region=${encodeURIComponent(r)}">${esc(r)} 정모·번개</a>를 둘러보세요.</p></div>
<p><a class="more-link" href="/places/${REG[r]}/">${esc(r)} 전체 ${list.length}곳 보기</a></p>
</section>`;
      pages.push([`places/${REG[r]}/${c.replace(/\s+/g, '-')}/index.html`, layout({
        title: `${short} 보드게임카페 ${items.length}곳 | ${r} ${c} 보드게임 공간 - ${cfg.siteName}`,
        description: `${r} ${c} 보드게임카페와 보드게임 공간 ${items.length}곳의 주소, 전화, 지도 링크를 모았어요. ${items.slice(0, 3).map((x) => x.n).join(', ')} 등.`,
        keywords: [`${short} 보드게임카페`, `${short} 보드게임`, `${r} ${short} 보드게임카페`],
        path: p, body, scripts: ['wp.js'],
        jsonld: [crumbLD(trail), { '@context': 'https://schema.org', '@type': 'ItemList', name: `${c} 보드게임카페`, numberOfItems: items.length, itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': x.g === 'cafe' ? 'EntertainmentBusiness' : 'Place', name: x.n, address: { '@type': 'PostalAddress', streetAddress: x.a, addressRegion: r, addressCountry: 'KR' }, ...(x.t ? { telephone: x.t } : {}) } })) }],
      })]);
      urls.push([p, 'monthly', '0.6', P.checked]);
    }
  }
  // 많이 찾는 동네 (상권) 페이지
  const AREAS = [
    ['hongdae', '홍대·합정·연남', '서울', ['홍대', '합정', '연남', '상수'], ['서교동', '동교동', '연남동', '합정동', '홍익로', '어울마당로', '와우산로', '잔다리로', '양화로'], '홍대입구역, 합정역, 연남동 주변'],
    ['gangnam', '강남역·신논현', '서울', ['강남역', '신논현', '강남점', '강남2호', '강남대로'], ['강남대로', '테헤란로1', '서초대로77'], '강남역, 신논현역, 역삼역 주변'],
    ['konkuk', '건대입구', '서울', ['건대', '건국대'], ['화양동', '아차산로', '능동로'], '건대입구역과 어린이대공원 주변'],
    ['sinchon', '신촌·이대', '서울', ['신촌', '이대'], ['창천동', '대현동', '연세로', '신촌로', '명물길'], '신촌역, 이대역 주변'],
    ['daehakro', '대학로·혜화', '서울', ['대학로', '혜화'], ['명륜', '동숭동', '혜화동', '대학로'], '혜화역과 마로니에공원 주변'],
    ['jamsil', '잠실·송파', '서울', ['잠실', '송파'], ['잠실', '올림픽로', '석촌'], '잠실역, 석촌호수 주변'],
    ['suwon', '수원역·인계동', '경기', ['수원역', '인계'], ['인계동', '매산로', '팔달구'], '수원역, 인계동, 나혜석거리 주변'],
    ['bundang', '분당 서현·야탑·정자', '경기', ['서현', '야탑', '정자', '분당'], ['서현동', '야탑동', '정자동', '분당구'], '서현역, 야탑역, 정자역 주변'],
    ['bupyeong', '부평', '인천', ['부평'], ['부평동', '부평문화로', '부평구'], '부평역과 부평 문화의거리 주변'],
    ['seomyeon', '부산 서면', '부산', ['서면'], ['부전동', '서면로'], '서면역과 전포카페거리 주변'],
    ['dongseongro', '대구 동성로', '대구', ['동성로', '대구중앙'], ['동성로', '삼덕동', '동인동'], '동성로와 반월당 주변'],
    ['dunsan', '대전 둔산·은행동', '대전', ['둔산', '은행동'], ['둔산동', '은행동', '대흥동'], '둔산동 시청 주변과 은행동 으능정이거리'],
    ['chungjangro', '광주 충장로·상무지구', '광주', ['충장', '상무'], ['충장로', '상무', '치평동', '동명동'], '충장로, 동명동, 상무지구'],
  ];
  const areaLinks = [];
  for (const [slug, name, r, nk, ak, where] of AREAS) {
    const items = PL.filter((x) => x.r === r && (nk.some((k) => x.n.includes(k)) || ak.some((k) => x.a.includes(k))));
    if (items.length < 3) continue;
    const p = `/places/area/${slug}/`;
    areaLinks.push([p, name, items.length]);
    const trail = [['홈', '/'], ['보드게임 공간 찾기', '/places/'], [name, p]];
    const body = `<section class="page-head"><div class="wrap">${crumbs(trail)}
<h1 class="page-title">${esc(name)} 보드게임카페 ${items.length}곳</h1>
<p class="page-lead">${esc(where)}에서 보드게임을 할 수 있는 곳을 모았어요. 모임 전에 위치와 영업시간을 확인해 보세요.</p>
</div></section>
<section class="wrap pl-page" data-plpage>
${notice}
<ul class="pl-list">${items.map(placeLi).join('')}</ul>
<div class="tip-box"><h2 class="h2">${esc(name)}에서 보드게임 모임을 연다면</h2><p>인원과 시간을 넣으면 <a href="/plan/">모임 게임 순서</a>를 짜 줘요. 처음 보는 사람들과는 <a href="/collections/first-meeting/">처음 만난 사이 추천 게임</a>부터, 같이 할 사람이 필요하면 <a href="/community/write/?t=event&quick=1">번개를 열어</a> 보세요.</p></div>
<h2 class="h2">다른 동네</h2>
<div class="trad-links">${AREAS.filter((a) => a[0] !== slug).map((a) => `<a class="pill" href="/places/area/${a[0]}/">${esc(a[1])}</a>`).join('')}</div>
</section>`;
    pages.push([`places/area/${slug}/index.html`, layout({
      title: `${name} 보드게임카페 ${items.length}곳 | 위치·전화·지도 - ${cfg.siteName}`,
      description: `${where}의 보드게임카페 ${items.length}곳을 모았어요. ${items.slice(0, 3).map((x) => x.n).join(', ')} 등 주소와 전화, 네이버지도·카카오맵 링크를 함께 볼 수 있어요.`,
      keywords: [`${name.split('·')[0]} 보드게임카페`, ...name.split(/[·\s]/).filter((x) => x.length > 1).map((x) => `${x} 보드게임카페`)],
      path: p, body, scripts: ['wp.js'],
      jsonld: [crumbLD(trail), { '@context': 'https://schema.org', '@type': 'ItemList', name: `${name} 보드게임카페`, numberOfItems: items.length, itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'EntertainmentBusiness', name: x.n, address: { '@type': 'PostalAddress', streetAddress: x.a, addressRegion: r, addressCountry: 'KR' }, ...(x.t ? { telephone: x.t } : {}) } })) }],
    })]);
    urls.push([p, 'monthly', '0.7', P.checked]);
  }
  {
    const p = '/places/';
    const trail = [['홈', '/'], ['보드게임 공간 찾기', p]];
    const top = Object.entries(brands).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const body = `<section class="page-head"><div class="wrap">${crumbs(trail)}
<h1 class="page-title">전국 보드게임카페·보드게임 공간 ${PL.length}곳</h1>
<p class="page-lead">사기 전에 한 판 해 보고 싶을 때, 모임 장소를 찾을 때 쓰세요. 17개 시·도의 보드게임카페와 도서관 보드게임 대출, 청소년 시설, 판매점을 지역별로 모았어요.</p>
</div></section>
<section class="wrap pl-hub" data-plhub>
${notice}
<div class="pl-tools"><label class="pl-search"><span class="sr">전국에서 찾기</span><input type="search" placeholder="동네, 역 이름, 매장 이름, 브랜드 (예: 홍대, 강남, 분당)" data-plq></label>
<div class="chips" role="radiogroup" aria-label="종류">${[['', '전체'], ...Object.entries(GROUPN)].map(([v, t]) => `<button type="button" class="chip" role="radio" aria-checked="${v === ''}" data-plg="${v}">${t}</button>`).join('')}</div></div>
<div data-plres hidden><p class="muted small" data-plcount></p><ul class="pl-list" data-pllist></ul></div>
<div data-plregions>
<h2 class="h2">많이 찾는 동네</h2>
<div class="trad-links pl-areas">${areaLinks.map(([u, n, c]) => `<a class="pill" href="${u}">${esc(n)} ${c}</a>`).join('')}</div>
<h2 class="h2">지역별로 보기</h2>
<div class="pl-regions">${REG_ORDER.filter((r) => counts[r]).map((r) => `<a href="/places/${REG[r]}/"><b>${esc(r)}</b><span>${counts[r]}곳</span></a>`).join('')}</div>
<h2 class="h2">공공 공간과 판매점</h2>
<p class="muted">도서관 보드게임 대출, 청소년 시설의 보드게임 체험, 보드게임 판매점처럼 카페가 아닌 곳이에요.</p>
<ul class="pl-list">${PL.filter((x) => x.g !== 'cafe').map(placeLi).join('')}</ul>
<h2 class="h2">많이 보이는 브랜드</h2>
<p class="muted">${top.map(([b, n]) => `${esc(b)} ${n}곳`).join(', ')}. 브랜드 이름으로 찾으면 지점을 모아 볼 수 있어요.</p>
</div>
<div class="tip-box"><h2 class="h2">보드게임카페에서 하기 좋은 게임</h2><p>처음 가는 모임이라면 <a href="/collections/party-room/">파티룸·모임 장소 추천 게임</a>, 사기 전에 해 보고 싶은 게임이라면 <a href="/whitepaper/">보드게임 백서</a>의 ‘구매 전에’를 함께 보세요. 매장을 운영한다면 <a href="/stores/apply/">룰룰 매장 등록</a>으로 보유 게임과 번개 일정을 올릴 수 있어요.</p></div>
</section>`;
    pages.push(['places/index.html', layout({
      title: `전국 보드게임카페 ${PL.length}곳 | 지역별 보드게임 공간 찾기 - ${cfg.siteName}`,
      description: `서울 ${counts['서울']}곳, 경기 ${counts['경기']}곳, 부산 ${counts['부산']}곳 등 전국 보드게임카페와 도서관·청소년 시설의 보드게임 공간 ${PL.length}곳을 지역별로 찾아보세요. 주소와 전화, 지도 링크, 확인 근거를 함께 정리했어요.`,
      keywords: ['보드게임카페', '보드게임카페 찾기', '근처 보드게임카페', '보드게임 공간', '보드게임 대출 도서관', ...REG_ORDER.slice(0, 6).map((r) => `${r} 보드게임카페`)],
      path: p, body, scripts: ['wp.js'],
      jsonld: [crumbLD(trail), { '@context': 'https://schema.org', '@type': 'ItemList', name: '지역별 보드게임카페·보드게임 공간', itemListElement: REG_ORDER.filter((r) => counts[r]).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/places/${REG[r]}/`), name: `${r} 보드게임카페 ${counts[r]}곳` })) }],
    })]);
    urls.push([p, 'weekly', '0.8', P.checked]);
  }
  // 검색용 데이터 (지도 링크는 화면에서 만들어요)
  void cityUrl;
  const data = JSON.stringify({ checked: P.checked, regions: REG, places: PL.map((x) => ({ id: x.id, r: x.r, c: x.c, k: x.k, g: x.g, n: x.n, a: x.a, b: x.b, t: x.t, nv: x.nv, kk: x.kk, gg: x.gg, src: x.src, basis: x.basis, m: x.m })) });

  // 게임 페이지에 붙이는 백서 상자
  const gameBox = (g) => {
    const e = byGame[g.slug] || E.find((x) => (x.related || []).includes(g.slug));
    if (!e) return '';
    const first = (e.sections['어디서 시작됐나요'] || [''])[0];
    return `<aside class="wp-gamebox"><p class="wp-kicker">룰룰 보드게임 백서 · ${PART[e.part]} ${String(e.no).padStart(2, '0')}</p><h2 class="h3">${esc(e.title)}, 어디서 시작됐고 누구와 하면 좋을까</h2><p>${esc(first.length > 150 ? `${first.slice(0, 148)}…` : first)}</p><p class="row-btns"><a class="btn btn-sub btn-sm" href="/whitepaper/${e.slug}/">백서 해설 읽기</a><a class="more-link" href="/whitepaper/">백서 전체 ${E.length}편</a></p></aside>`;
  };
  const llms = `## 룰룰 보드게임 백서 제1권 (${abs('/whitepaper/')})
${E.map((e) => `- [${e.title} (${e.orig})](${abs(`/whitepaper/${e.slug}/`)}): ${[e.origin, e.year, e.by].filter(Boolean).join(', ')}. ${e.facts['인원']}, ${e.facts['주요 구조']}, 체감 난도 ${e.facts['체감 난도']}.`).join('\n')}
- PDF: ${abs(PDF)}

## 전국 보드게임카페·보드게임 공간 (${abs('/places/')})
${REG_ORDER.filter((r) => counts[r]).map((r) => `- [${r} ${counts[r]}곳](${abs(`/places/${REG[r]}/`)})`).join('\n')}
`;
  return { pages, urls, rss, data, gameBox, llms, count: { entries: E.length, places: PL.length }, PDF, bySlugW };
}
