"""Build 2d-art-manifest.js and art-gallery.html from gpt_2D_picture manifests.
Run from lanzhou/."""
from pathlib import Path
import json
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
BASE = ROOT.parent / 'gpt_2D_picture'
GEN = BASE / 'generated_2D_mode_art'

gm = json.loads((GEN / 'manifest.json').read_text(encoding='utf-8'))
rm = json.loads((BASE / 'manifest.json').read_text(encoding='utf-8'))


def q(p):
    return quote(p)


out = {'characters': [], 'monsters': [], 'npcs': [], 'backgrounds': [], 'pending': gm.get('pending', []),
       'original': [], 'reference': [], 'overview': []}
for it in gm['items']:
    if 'path' not in it or not it.get('path'):
        continue
    if it.get('status') != 'complete' and it.get('category') != 'backgrounds':
        continue
    src = '2d-art/' + q(it['path'])
    if it['category'] == 'characters':
        out['characters'].append({'name': it['name'], 'variant': it.get('variant', ''), 'src': src})
    elif it['category'] == 'monsters':
        out['monsters'].append({'name': it['name'], 'level': it.get('level'), 'region': it.get('region', ''), 'src': src})
    elif it['category'] == 'npcs':
        out['npcs'].append({'name': it['name'], 'city': it.get('city', ''), 'shop': it.get('shop', ''), 'src': src})
    elif it['category'] == 'backgrounds':
        if it.get('status') == 'complete' and (GEN / it['path']).exists():
            out['backgrounds'].append({'name': it['name'], 'src': src})

for it in rm['generated_images']:
    fn = f"{it['n']:02d}_{it['title']}.png"
    if (BASE / fn).exists():
        out['original'].append({'n': it['n'], 'title': it['title'], 'width': it.get('width'), 'height': it.get('height'),
                                'src': '../gpt_2D_picture/' + q(fn)})
for it in rm.get('reference_pngs_from_chat', []):
    fn = it['name']
    if (BASE / 'reference_pngs_from_chat' / fn).exists():
        out['reference'].append({'name': fn, 'src': '../gpt_2D_picture/reference_pngs_from_chat/' + q(fn)})
for p in sorted((GEN / 'overview').glob('*')):
    if p.suffix.lower() in ('.jpg', '.jpeg', '.png'):
        out['overview'].append({'name': p.name, 'src': '2d-art/overview/' + q(p.name)})

out['counts'] = {k: len(out[k]) for k in ('characters', 'monsters', 'npcs', 'backgrounds', 'original', 'reference', 'overview')}
out['counts']['pending_bg'] = len(out['pending'])

(ROOT / '2d-art-manifest.js').write_text('window.ART2D=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('2d-art-manifest.js', out['counts'])

# ---- gallery page ----
def cards(items, label_key, sub_keys=()):
    html = []
    for it in items:
        sub = ' · '.join(str(it[k]) for k in sub_keys if it.get(k) not in (None, ''))
        html.append('<figure class="g-card"><img loading="lazy" src="%s" alt=""><figcaption><b>%s</b>%s</figcaption></figure>' % (
            it['src'], it.get(label_key, ''), ('<small>' + sub + '</small>') if sub else ''))
    return '\n'.join(html)

pending_html = '\n'.join('<div class="g-card pending"><div class="ph">未生成</div><figcaption><b>%s</b><small>usage limit</small></figcaption></div>' % p for p in out['pending'])

html = f'''<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>墨香 2D 美術圖集 · gpt_2D_picture</title>
<style>
:root{{color-scheme:dark}}*{{box-sizing:border-box}}
body{{margin:0;background:#14110e;color:#f1e7d6;font:14px/1.55 -apple-system,"PingFang TC","Microsoft JhengHei",sans-serif}}
header{{position:sticky;top:0;z-index:5;background:#14110ef2;backdrop-filter:blur(6px);border-bottom:1px solid #3a2f25;padding:12px 18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center}}
h1{{font-size:18px;margin:0;color:#e5b567}}
nav a{{color:#8fc7a2;text-decoration:none;border:1px solid #3a2f25;padding:4px 10px;border-radius:8px;margin-left:6px}}
main{{padding:14px 18px 50px;max-width:1500px;margin:0 auto}}
h2{{font-size:16px;color:#8fc7a2;margin:24px 0 8px}}
h2 small{{color:#a6967e;font-weight:400;font-size:12px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}}
.g-card{{margin:0;background:#1f1a15;border:1px solid #3a2f25;border-radius:10px;padding:6px;display:flex;flex-direction:column;gap:5px}}
.g-card img{{width:100%;aspect-ratio:3/4;object-fit:contain;background:#0f0c09;border-radius:6px}}
.g-card.wide img{{aspect-ratio:16/10}}
.g-card figcaption{{font-size:12px;color:#ffe3a3;line-height:1.4}}
.g-card figcaption small{{display:block;color:#a6967e;font-size:10px}}
.g-card.pending .ph{{aspect-ratio:16/10;display:flex;align-items:center;justify-content:center;background:#0f0c09;border:1px dashed #5a4a38;border-radius:6px;color:#a6967e}}
</style></head><body>
<header><h1>墨香 2D 美術圖集</h1>
<nav><a href="index.html">← 3D／2D 遊戲</a><a href="progress.html">進度檢查</a></nav></header>
<main>
<h2>遊戲用 2D 素材（generated_2D_mode_art）<small>角色 {out['counts']['characters']} · 怪物 {out['counts']['monsters']} · NPC {out['counts']['npcs']} · 背景 {out['counts']['backgrounds']}（待生成 {out['counts']['pending_bg']}）</small></h2>
<h2>角色 Characters</h2><div class="grid">{cards(out['characters'], 'name', ('variant',))}</div>
<h2>背景 Backgrounds</h2><div class="grid">{cards(out['backgrounds'], 'name')}</div>
<div class="grid">{pending_html}</div>
<h2>NPC 人物（{out['counts']['npcs']}）</h2><div class="grid">{cards(out['npcs'], 'name', ('city', 'shop'))}</div>
<h2>怪物 Monsters（{out['counts']['monsters']}）</h2><div class="grid">{cards(out['monsters'], 'name', ('level', 'region'))}</div>
<h2>原始 ChatGPT 2D 圖（gpt_2D_picture 根目錄，{out['counts']['original']} 張）</h2><div class="grid">{cards(out['original'], 'title', ('width', 'height'))}</div>
<h2>對話附加圖（reference_pngs_from_chat，{out['counts']['reference']} 張）</h2><div class="grid">{cards(out['reference'], 'name')}</div>
<h2>Contact sheets（overview）</h2><div class="grid">{cards(out['overview'], 'name')}</div>
</main></body></html>'''
(ROOT / 'art-gallery.html').write_text(html, encoding='utf-8')
print('wrote art-gallery.html', len(html))
