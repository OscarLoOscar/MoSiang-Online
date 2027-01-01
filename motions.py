"""Bake original skill ANM clips (M_gum_01..04 sword, M_kwon_01..04 fist)
from character.pak into skill-clips.js for the 3D player rig.

Reuses ../moxiang-3d/rig.py (bones + pose) and convert_character.read_geometry.
Run from lanzhou/:  python3 motions.py
"""
from pathlib import Path
import sys, os, json, base64

root = Path(__file__).resolve().parent
os.chdir(root.parent / 'moxiang-3d')
sys.path.insert(0, str(Path.cwd()))
import numpy as np  # noqa: E402
import rig  # noqa: E402
from convert_character import read_geometry  # noqa: E402
from read_anm import read_anm  # noqa: E402

PAK = Path('/Users/oscarlo/Downloads/客户端/image/pak/character.pak')
IDX = root.parent / 'moxiang-format-research' / 'character-index.json'
CLIPS = ['M_gum_01.ANM', 'M_gum_03.ANM', 'M_gum_04.ANM',
         'M_kwon_01.ANM', 'M_kwon_02.ANM', 'M_kwon_03.ANM', 'M_kwon_04.ANM',
         'M_do_01.ANM', 'M_do_02.ANM', 'M_do_03.ANM', 'M_do_04.ANM',
         'M_chang_01.ANM', 'M_chang_02.ANM', 'M_chang_03.ANM', 'M_chang_04.ANM',
         'M_gung_01.ANM', 'M_gung_02.ANM', 'M_gung_03.ANM', 'M_gung_04.ANM',
         'M_amki_01.ANM', 'M_amki_02.ANM', 'M_amki_03.ANM', 'M_amki_04.ANM']
FPS_SCALE = 2.4  # same playback feel as strike-data.js m_gum_02 (30 -> 72 fps)


def load_mods(base):
    mods = []
    for path in sorted(base.glob('m*.mod')):
        mesh = read_geometry(path.read_bytes())['meshes'][0]
        vs = np.array(mesh['positions']).reshape(-1, 3)
        if 'face' in path.name:
            mods.append((mesh['name'], path, vs, None, None))
        else:
            bs, ids, weights = rig.rig(path)
            mods.append((mesh['name'], path, vs, bs, (ids, weights)))
    return mods


def bake(raw, mods):
    a = read_anm(raw)
    w = rig.pose(a, True)
    frames = {}
    for name, path, vs, bs, skin in mods:
        if 'face' in path.name:
            ps = (w[7] @ np.linalg.inv(rig.bones[7][2]) @ np.c_[vs, np.ones(len(vs))].T)[:, :3].transpose(0, 2, 1)
        else:
            ids, weights = skin
            ps = np.zeros((len(w[0]), len(vs), 3))
            for i, (count, start) in enumerate(ids):
                for k, weight, x, y, z, *_ in weights[start:start + count]:
                    ps[:, i] += weight * (w[k] @ [x, y, z, 1])[:, :3]
        assert np.isfinite(ps).all(), (name, 'non-finite')
        frames[name] = base64.b64encode(ps.astype('<f4').tobytes()).decode()
    return {'fps': int(round(a['fps'] * FPS_SCALE)), 'length': len(w[0]), 'parts': frames, 'source': a['end_frame'] + 1}


def main():
    idx = json.loads(IDX.read_text())
    by = {e['name'].lower(): e for e in idx['entries']}
    base = Path('source-samples')
    mods = load_mods(base)
    print('mods:', [m[0] for m in mods])
    lines = []
    with PAK.open('rb') as f:
        for nm in CLIPS:
            e = by[nm.lower()]
            f.seek(e['data_offset'])
            clip = bake(f.read(e['size']), mods)
            key = nm.lower()  # m_gum_01.anm ...
            print(key, 'fps', clip['fps'], 'frames', clip['length'], 'parts', {k: len(v) for k, v in clip['parts'].items()})
            lines.append("clips['%s']=%s;" % (key, json.dumps(clip, separators=(',', ':'))))
    out = root / 'skill-clips.js'
    out.write_text('\n'.join(lines) + '\n')
    print('wrote', out, round(out.stat().st_size / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
