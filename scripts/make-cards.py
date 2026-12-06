# 게임마다 '1분 룰 카드' 이미지(1080×1350)를 만들어요. 인스타그램·카톡·블로그에 올리기 좋은 크기예요.
# 실행: python3 scripts/make-cards.py  (playwright, qrcode, Pillow 필요)
# 결과: src/static/img/cards/{게임}.jpg — 원고(content/games/*.json)의 summary를 바꾸면 다시 실행해 주세요.
import asyncio, base64, glob, html, io, json, os, re
import qrcode
import qrcode.image.svg
from PIL import Image
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src', 'static', 'img', 'cards')
os.makedirs(OUT, exist_ok=True)
GROUP = {'party': ('파티 게임', '#F05B48'), 'family': ('가족 게임', '#3E9C8B'), 'strategy': ('전략 게임', '#233552'), 'traditional': ('전통놀이', '#C98A12')}

def players(p):
    a, b = p
    return f'{a}명 이상' if b >= 20 else (f'{a}명' if a == b else f'{a}–{b}명')

def md(s):
    s = html.escape(s)
    return re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)

def qr_svg(url):
    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=1)
    buf = io.BytesIO(); img.save(buf)
    return 'data:image/svg+xml;base64,' + base64.b64encode(buf.getvalue()).decode()

TPL = """<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;font-family:'Noto Sans CJK KR','Noto Sans KR',sans-serif;background:#fff;color:#233552;overflow:hidden}
.w{position:relative;width:1080px;height:1350px;padding:70px 76px 0;display:flex;flex-direction:column}
.blob{position:absolute;right:-120px;top:-140px;width:380px;height:380px;border-radius:50%;background:radial-gradient(circle at 35% 65%,%ACC% 0 48%,#FFE6A7 49% 70%,transparent 71%)}
.top{position:relative;display:flex;align-items:center;gap:14px}
.brand{display:flex;align-items:flex-start;font-weight:900;font-size:44px;letter-spacing:-0.04em}
.brand svg{width:24px;height:24px;margin-top:-2px}
.tag{padding:8px 18px;border-radius:999px;background:#233552;color:#fff;font-size:24px;font-weight:800}
.kind{margin-top:54px;font-size:28px;font-weight:900;color:%ACC%}
h1{margin-top:6px;font-size:%H1%px;line-height:1.05;font-weight:900;letter-spacing:-0.04em;word-break:keep-all}
.en{margin-top:10px;font-size:28px;color:#6c7386;font-weight:700}
.chips{display:flex;gap:10px;margin-top:22px;flex-wrap:wrap}
.chips span{padding:9px 20px;border-radius:999px;background:#FFE6A7;font-size:26px;font-weight:800}
.body{margin-top:36px;display:flex;flex-direction:column;gap:%GAP%px;font-size:%FS%px;line-height:1.5;word-break:keep-all}
.sec{border-radius:28px;padding:%PAD%px 30px;background:#FDF6EB}
.sec.goal{background:#E8F5F2}
.h{display:block;font-size:24px;font-weight:900;color:%ACC%;margin-bottom:6px;letter-spacing:.02em}
.goal .h{color:#2E8473}
ol{padding-left:0;list-style:none;counter-reset:s;display:flex;flex-direction:column;gap:8px}
ol li{counter-increment:s;display:grid;grid-template-columns:42px 1fr;gap:8px}
ol li::before{content:counter(s);display:grid;place-items:center;width:38px;height:38px;margin-top:4px;border-radius:50%;background:#233552;color:#fff;font-size:22px;font-weight:900}
b{color:#cf3f2c;font-weight:900}
.foot{margin-top:auto;display:flex;align-items:center;gap:26px;padding:34px 0 52px;border-top:3px solid #233552}
.foot img{width:150px;height:150px;border-radius:14px;border:3px solid #233552;padding:6px;background:#fff}
.foot p{font-size:26px;font-weight:700;color:#46526b;line-height:1.45}
.foot .u{font-size:34px;font-weight:900;color:#233552;letter-spacing:-0.02em}
</style><div class="w"><div class="blob"></div>
<div class="top"><div class="brand">룰룰<svg viewBox="0 0 24 24"><path d="M5 9.5 2.5 6M11 7V2.5M17 9.5l2.5-3.5" fill="none" stroke="#F05B48" stroke-width="3.2" stroke-linecap="round"/></svg></div><span class="tag">1분 룰 카드</span></div>
<p class="kind">%KIND%</p><h1>%NAME%</h1>%EN%
<div class="chips"><span>%P%</span><span>%M%</span><span>%AGE%</span></div>
<div class="body" id="b">
<div class="sec goal"><span class="h">이기는 법</span>%GOAL%</div>
<div class="sec"><span class="h">내 차례에는</span><ol>%TURN%</ol></div>
<div class="sec"><span class="h">끝나는 때</span>%END%</div>
</div>
<div class="foot"><img src="%QR%" alt=""><div><p class="u">rulerule.kr/games/%SLUG%</p><p>그림 설명, 자세한 규칙, 헷갈리는 상황은<br>QR을 찍어 룰룰에서 보세요.</p></div></div>
</div>"""

def page(d, fs):
    g = GROUP.get(d['group'], ('보드게임', '#F05B48'))
    name = d['name']
    h1 = 104 if len(name) <= 6 else 88 if len(name) <= 9 else 72
    s = d['summary']
    rep = {
        '%ACC%': g[1], '%KIND%': g[0], '%NAME%': html.escape(name), '%H1%': str(h1),
        '%EN%': f'<p class="en">{html.escape(d["original"])}</p>' if d.get('original') else '',
        '%P%': players(d['players']), '%M%': f"{d['minutes'][0]}–{d['minutes'][1]}분" if d['minutes'][0] != d['minutes'][1] else f"{d['minutes'][0]}분", '%AGE%': f"{d['age']}세 이상",
        '%GOAL%': md(s['goal']), '%TURN%': ''.join(f'<li><span>{md(t)}</span></li>' for t in s['turn']), '%END%': md(s['end']),
        '%QR%': qr_svg(f"https://rulerule.kr/games/{d['slug']}/?utm_source=card"), '%SLUG%': d['slug'],
        '%FS%': str(fs), '%GAP%': '18' if fs >= 31 else '14', '%PAD%': '24' if fs >= 31 else '18',
    }
    t = TPL
    for k, v in rep.items(): t = t.replace(k, v)
    return t

async def main():
    files = sorted(glob.glob(os.path.join(ROOT, 'content', 'games', '*.json')))
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1080, 'height': 1350})
        for f in files:
            d = json.load(open(f))
            for fs in (34, 32, 30, 28, 26, 24):
                await pg.set_content(page(d, fs))
                over = await pg.evaluate("() => { const b = document.getElementById('b').getBoundingClientRect(); const f = document.querySelector('.foot').getBoundingClientRect(); return b.bottom > f.top - 24; }")
                if not over: break
            await pg.screenshot(path='/tmp/card.png')
            Image.open('/tmp/card.png').convert('RGB').save(os.path.join(OUT, d['slug'] + '.jpg'), 'JPEG', quality=86, optimize=True, progressive=True)
            if over: print('넘침', d['slug'])
        await b.close()
    print('카드', len(files))

asyncio.run(main())
