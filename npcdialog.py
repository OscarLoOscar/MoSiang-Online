"""Build npc-dialogue.js from decoded npc_script.txt + npc_msg.txt for all
Lanzhou NPC kinds. Run from lanzhou/."""
from pathlib import Path
import json, re, collections

ROOT = Path(__file__).resolve().parent
R = ROOT.parent / 'moxiang-format-research' / 'decoded-bin'
KINDS = [71, 72, 73, 74, 75, 77, 79, 81, 235, 251, 270]  # staticnpc placement ids = npc_script #NPCID

# ---- npc_msg: #Msg N { text } ----
msg_text = (R / 'image/npc_msg.txt').read_text(encoding='utf-8').replace('\r', '')
msgs = {}
for m in re.finditer(r'#Msg\s+(\d+)\s*\r?\n\s*\{(.*?)\r?\n\s*\}', msg_text, re.S):
    msgs[int(m.group(1))] = m.group(2).strip('\n').strip()

# ---- npc_hypertext: 選項標籤（hyperlink msg id → 文字）----
hyper = {}
for ln in (R / 'image/npc_hypertext.txt').read_text(encoding='utf-8').replace('\r', '').split('\n'):
    p = ln.split('\t', 1)
    if len(p) == 2 and p[0].strip().isdigit():
        hyper[int(p[0])] = p[1].strip().strip('"')

# ---- npc_script ----
script = (R / 'image/interfacescript/npc_script.txt').read_text(encoding='utf-8').replace('\r', '')
blocks = re.split(r'#NPCID\s+(\d+)', script)
by_id = dict(zip(blocks[1::2], blocks[2::2]))
out = {}
types = collections.Counter()
missing_msgs = set()
for k in KINDS:
    body = by_id.get(str(k))
    if not body:
        print('missing npc script', k); continue
    pages = {}
    for pm in re.finditer(r'\$PAGE\s*\{([^}]*)\}', body, re.S):
        pb = pm.group(1)
        pi = re.search(r'#PAGEINFO\s+(\d+)', pb)
        if not pi:
            continue
        pno = int(pi.group(1))
        d = re.search(r'#DIALOGUE\s+([^\n]*)', pb)
        d_ids = [int(x) for x in d.group(1).split()] if d else []
        for did in d_ids:
            if did not in msgs:
                missing_msgs.add(did)
        dialogue = '\n'.join(msgs.get(x, '') for x in d_ids).strip()
        links = []
        for hm in re.finditer(r'#HYPERLINK\s+(\d+)\s+(\d+)\s+(\d+)', pb):
            mid, typ, tgt = int(hm.group(1)), int(hm.group(2)), int(hm.group(3))
            if mid not in msgs:
                missing_msgs.add(mid)
            types[typ] += 1
            label = (msgs.get(mid) or '').strip() or hyper.get(mid, '')
            links.append({'m': mid, 't': typ, 'p': tgt, 'label': label})
        pages[str(pno)] = {'d': dialogue, 'l': links}
    out[str(k)] = {'pages': pages, 'count': len(pages)}

print('kinds', {k: v['count'] for k, v in out.items()})
print('link types', types)
print('missing msgs', len(missing_msgs), sorted(missing_msgs)[:20])
# link target validity
for k, v in out.items():
    pages = v['pages']
    bad = []
    for pno, pg in pages.items():
        for l in pg['l']:
            if l['t'] != 3 and str(l['p']) not in pages and l['p'] != 0:
                bad.append((pno, l['label'][:18], l['t'], l['p']))
    if bad:
        print('NPC', k, 'links with missing target pages:', len(bad), bad[:6])
# show sample page 1 links for kind 8 (无情)
print('kind8 p1:', json.dumps(out.get('8', {}).get('pages', {}).get('1'), ensure_ascii=False)[:500])

(ROOT / 'npc-dialogue.js').write_text('window.NPC_DIALOGUE=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('wrote npc-dialogue.js', (ROOT / 'npc-dialogue.js').stat().st_size)
