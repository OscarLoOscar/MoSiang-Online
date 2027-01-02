"""Build school-weapons.js: per-school representative weapon icons + names +
descriptions (from itemlist) and weapon-effect asset availability, so the
武功展示 page can show 刀／槍／弓／暗器 weapon names and icons.
Run from lanzhou/."""
from pathlib import Path
import json, io, base64, re
from PIL import Image

ROOT = Path(__file__).resolve().parent
R = ROOT.parent / 'moxiang-format-research'
CLIENT = Path.home() / 'Downloads/客户端/image'

items = {i['id']: i for i in json.loads((R / 'bin-json/items/items.json').read_text(encoding='utf-8'))['items']}


def table(path):
    out = {}
    for ln in (R / 'decoded-bin' / path).read_text(encoding='utf-8').replace('\r', '').split('\n'):
        p = ln.split('\t')
        if len(p) >= 2 and p[0].strip().isdigit():
            out[int(p[0])] = p
    return out


icons = table('image/image_item_path.txt')
sheets = table('image/image_path.txt')
idx_cache = {}


def icon_png(item_id):
    r = items[item_id]['row']
    row = icons[int(r[3])]
    sheet = int(row[1]); x, y, X, Y = map(int, row[2:6])
    name = Path(sheets[sheet][1]).name.lower()
    p = CLIENT / '2d' / name
    if not p.exists():
        # try alternative case/extension
        cands = list((CLIENT / '2d').glob(Path(name).stem + '.*'))
        if not cands:
            return None
        p = cands[0]
    if p not in idx_cache:
        idx_cache[p] = Image.open(p).convert('RGBA')
    im = idx_cache[p].crop((x, y, X, Y))
    buf = io.BytesIO(); im.save(buf, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


ci = json.loads((R / 'character-index.json').read_text(encoding='utf-8'))
cn = {e['name'].lower(): e['size'] for e in ci['entries']}
ei = json.loads((R / 'effect-index.json').read_text(encoding='utf-8'))
en = {e['name'].lower(): e['size'] for e in ei['entries']}

SCHOOLS = {
    'sword': ('劍術', 'gum', [11000, 11050]),
    'fist': ('拳術', 'kwon', [13000, 13050]),
    'saber': ('刀術', 'do', [15000, 15050]),
    'spear': ('槍術', 'chang', [17000, 17050]),
    'bow': ('弓術', 'gung', [19000, 19050]),
    'dart': ('暗器術', 'amki', [21000, 21050]),
}
out = {}
for key, (name, alias, ids) in SCHOOLS.items():
    ws = []
    for i in ids:
        it = items.get(i)
        if not it:
            continue
        icon = None
        try:
            icon = icon_png(i)
        except Exception as e:
            print('icon fail', i, e)
        fx_assets = [n for n in [f'm_{alias}+10.mod', f'm_{alias}+10.chx', f'm_{alias}+10.anm',
                                 f'w_{alias}+10.mod', f'w_{alias}+10.chx', f'w_{alias}+10.anm'] if n in en]
        char_fx = [n for n in cn if n.startswith(f'w_weapon_0') and f'_{alias}' in n]
        ws.append({'id': i, 'name': it['name'], 'desc': it.get('description') or '',
                   'icon': icon,
                   'mod': (f'{i}.mod' in cn), 'modSize': cn.get(f'{i}.mod'),
                   'fxAssets': fx_assets, 'charFxAssets': sorted(char_fx)[:8]})
    out[key] = {'name': name, 'alias': alias, 'weapons': ws,
                'hasFx': bool(ws and (ws[0]['fxAssets'] or ws[0]['charFxAssets']))}
    print(key, name, [(w['id'], w['name'], 'icon' if w['icon'] else 'NOICON', 'mod' if w['mod'] else 'nomod', len(w['fxAssets']), len(w['charFxAssets'])) for w in ws])

(ROOT / 'school-weapons.js').write_text('window.SCHOOL_WEAPONS=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('wrote school-weapons.js', (ROOT / 'school-weapons.js').stat().st_size)
