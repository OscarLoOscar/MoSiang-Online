"""Build skill-fx.js (beff -> sounds/objects/motions) and copy the 22 skill
sound WAVs from the client into lanzhou/audio/. Run from lanzhou/."""
from pathlib import Path
import json, re, shutil

ROOT = Path(__file__).resolve().parent
R = ROOT.parent / 'moxiang-format-research'
SOUND_ROOT = Path('/Users/oscarlo/Downloads/客户端/sound')

# soundlist id -> relative wav path
snd = {}
for ln in (R / 'decoded-bin/sound/soundlist.txt').read_text(encoding='utf-8').replace('\r', '').split('\n')[1:]:
    p = ln.split('\t')
    if len(p) >= 2 and p[0].strip().isdigit():
        snd[int(p[0])] = p[1].strip()

schools = json.loads((R / 'bin-json/skills/skill-schools.json').read_text(encoding='utf-8'))
beffs = set()
for sc in schools['schools']:
    for b in sc['branches']:
        for k in ('base', 'true'):
            if b[k].get('beff_anim'):
                beffs.add(b[k]['beff_anim'])

out_dir = ROOT / 'audio'
out_dir.mkdir(exist_ok=True)
fx = {}
copied = {}
for bf in sorted(beffs):
    p = R / 'decoded-bin/resource/effectscript' / (bf[:-5] + '.txt')
    if not p.exists():
        continue
    t = p.read_text(encoding='utf-8')
    sids = [int(x) for x in re.findall(r'#SOUNDNUM\s+(\d+)', t)]
    objs = [x.strip() for x in re.findall(r'#OBJECTNAME\s+(\S+)', t)]
    motions = [int(x) for x in re.findall(r'#MOTION\s+(\d+)', t)]
    sounds = []
    for sid in sids:
        name = snd.get(sid)
        if not name:
            continue
        rel = name.replace('\\', '/')
        src = SOUND_ROOT / rel
        if not src.exists():
            # soundlist has one entry without extension: weapon\WP_Gum_swing1
            cand = src.with_suffix('.wav')
            if cand.exists():
                src = cand
            else:
                continue
        flat = rel.replace('/', '_')
        if not flat.lower().endswith('.wav'):
            flat += '.wav'
        dst = out_dir / flat
        if not dst.exists():
            shutil.copyfile(src, dst)
        copied[flat] = dst.stat().st_size
        sounds.append('audio/' + flat)
    fx[bf] = {'sounds': sounds, 'objects': objs, 'motions': motions}

(ROOT / 'skill-fx.js').write_text('window.SKILL_FX=' + json.dumps(fx, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print('beffs', len(fx), 'audio files', len(copied), 'total bytes', sum(copied.values()))
print('sample', sorted(fx.items())[:1])
