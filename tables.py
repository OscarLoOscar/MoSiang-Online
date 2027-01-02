"""Generate runtime tables from decoded client bins. Run from lanzhou/."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parent
RES = ROOT.parent / 'moxiang-format-research' / 'decoded-bin' / 'resource'


def rows(path, tabs=False):
    out = []
    for line in (RES / path).read_text(errors='replace').splitlines():
        row = line.split('\t') if tabs or '\t' in line else line.split()
        if row and row[0].lstrip('-').isdigit():
            out.append(row)
    return out


def num(row, i, default=0):
    try:
        return int(float(row[i]))
    except Exception:
        return default


def items():
    table = {}
    for row in rows('itemlist.txt'):
        table[int(row[0])] = {
            'id': int(row[0]),
            'name': row[1],
            'buy': int(float(row[5] or 0)),
            'sell': int(float(row[6] or 0)),
        }
    return table


def write_js(name, expr):
    (ROOT / name).write_text(expr)
    print('wrote', name, (ROOT / name).stat().st_size)


def main():
    catalog = items()
    monsters = {}
    for line in (RES / 'monsterlist.txt').read_text(errors='replace').splitlines():
        row = line.split()
        if not row or not row[0].isdigit() or len(row) < 54:
            continue
        kind = int(row[0])
        drop = num(row, 50)
        monsters[kind] = {
            'name': row[1],
            'level': num(row, 3, 1),
            'hp': num(row, 11, 1),
            'xp': num(row, 12, 0),
            'low': num(row, 15, 1),
            'high': num(row, 16, 1),
            'sight': num(row, 24, 200),
            'chase': num(row, 25, 360),
            'leash': num(row, 26, 400),
            'coinsMin': num(row, 48, 0),
            'coinsMax': num(row, 49, 0),
            'drop': drop if drop in catalog else 0,
            'dropRate': num(row, 51, 0),
        }
    write_js('drops-data.js', 'window.MONSTER_INFO=' + json.dumps(monsters, ensure_ascii=False, separators=(',', ':')) + ';\n')

    mall = []
    for row in rows('shopitemprice.txt'):
        iid = int(row[0])
        info = catalog.get(iid, {'name': '#' + str(iid), 'buy': int(row[1]), 'sell': int(row[2])})
        mall.append({'id': iid, 'name': info['name'], 'buy': int(row[1]), 'sell': int(row[2])})
    write_js('mall-data.js', 'window.MALL_ITEMS=' + json.dumps(mall, ensure_ascii=False, separators=(',', ':')) + ';\n')

    mixes = []
    for line in (RES / 'itemmixlist.txt').read_text(errors='replace').splitlines():
        row = line.split('\t') if '\t' in line else line.split()
        if len(row) < 8 or not row[0].isdigit():
            continue
        needs = []
        i = 9
        while i + 2 < len(row) and row[i].isdigit():
            needs.append([int(row[i]), int(row[i + 2] or 1)])
            i += 3
        mixes.append({
            'from': int(row[0]),
            'to': int(row[3]),
            'cost': int(row[6] or 0) if str(row[6]).isdigit() else 0,
            'rate': int(row[7] or 10000) if len(row) > 7 and str(row[7]).isdigit() else 10000,
            'needs': needs,
        })
    write_js('mix-data.js', 'window.ITEM_MIX=' + json.dumps(mixes, ensure_ascii=False, separators=(',', ':')) + ';\n')

    reinforce = []
    for row in rows('itemreinforcelist.txt'):
        reinforce.append([int(float(x or 0)) if str(x).replace('.', '', 1).isdigit() else x for x in row[:4]])
    write_js('reinforce-data.js', 'window.ITEM_REINFORCE=' + json.dumps(reinforce, separators=(',', ':')) + ';\n')

    breaks = []
    for row in rows('itembreak.txt'):
        breaks.append([int(float(x or 0)) for x in row[:7] if str(x).replace('.', '', 1).isdigit() or str(x).isdigit()])
    write_js('break-data.js', 'window.ITEM_BREAK=' + json.dumps(breaks, separators=(',', ':')) + ';\n')

    pets = []
    for row in rows('petlist.txt'):
        if len(row) < 5:
            continue
        pets.append({'id': int(row[0]), 'name': row[1], 'item': int(float(row[3] or 0)), 'model': row[4]})
    write_js('pet-data.js', 'window.PET_LIST=' + json.dumps(pets, ensure_ascii=False, separators=(',', ':')) + ';\n')

    suryun = {}
    for line in (RES / 'suryundata.txt').read_text(errors='replace').splitlines():
        row = line.split('\t')
        if len(row) < 23 or not row[1].isdigit():
            continue
        suryun[int(row[1])] = {
            'kr': row[0],
            'stages': [
                {'upto': num(row, 2, 1), 'time': num(row, 3, 0), 'money': num(row, 6, 500)},
                {'upto': num(row, 9, 7), 'time': num(row, 10, 0), 'money': num(row, 13, 3000)},
                {'upto': num(row, 16, 12), 'time': num(row, 17, 0), 'money': num(row, 20, 5000)},
            ],
        }
    write_js('suryun-data.js', 'window.SURYUN=' + json.dumps(suryun, ensure_ascii=False, separators=(',', ':')) + ';\n')

    titans = []
    for row in rows('titanlist.txt'):
        if len(row) < 4:
            continue
        titans.append({'id': int(row[0]), 'kind': row[1], 'model': row[2], 'bone': row[3]})
    write_js('titan-data.js', 'window.TITAN_LIST=' + json.dumps(titans, ensure_ascii=False, separators=(',', ':')) + ';\n')

    rule = {}
    for line in (RES / 'titanrule.txt').read_text(errors='replace').splitlines():
        if '\t' not in line:
            continue
        k, v = line.split('\t', 1)
        rule[k.lstrip('#')] = int(float(v)) if v.replace('.', '', 1).isdigit() else v
    write_js('titan-rule.js', 'window.TITAN_RULE=' + json.dumps(rule, separators=(',', ':')) + ';\n')

    spell = {}
    for row in rows('titanspellcostpermap.txt'):
        if len(row) >= 2:
            spell[int(row[0])] = int(float(row[1]))
    write_js('titan-spell.js', 'window.TITAN_SPELL=' + json.dumps(spell, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    main()

