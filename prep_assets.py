"""Copy the loose client files single-play and later maps actually need.

Does not decode all 1,284 leftovers or convert all 12,600 PAK entries.
Rerun anytime. Safe to repeat.
"""
from pathlib import Path
import json, shutil

ROOT = Path(__file__).resolve().parent
CLIENT = Path.home() / 'Downloads/客户端'
MAPDIR = CLIENT / 'resource' / 'map'
SOUND = CLIENT / 'sound'
RESEARCH = ROOT.parent / 'moxiang-format-research'
MAP_INDEX = RESEARCH / 'map-index.json'


def hfl_ids():
    idx = json.loads(MAP_INDEX.read_text())
    ids = []
    for e in idx['entries']:
        name = Path(e['name']).stem
        if e['name'].lower().endswith('.hfl') and name.isdigit():
            ids.append(int(name))
    return sorted(ids)


def copy_if(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    if not src.exists():
        return False
    if dst.exists() and dst.stat().st_size == src.stat().st_size:
        return True
    shutil.copy2(src, dst)
    return True


def skill_wavs():
    fx = ROOT / 'skill-fx.js'
    if not fx.exists():
        return []
    text = fx.read_text()
    names = []
    for part in text.split('audio/')[1:]:
        names.append(part.split('"', 1)[0])
    return sorted(set(names))


def find_wav(name):
    local = ROOT / 'audio' / name
    if local.exists():
        return local
    low = name.lower()
    stem = Path(name).stem.lower().replace('weapon_', '').replace('character_', '').replace('effect_', '')
    for root in (SOUND, CLIENT):
        if not root.exists():
            continue
        for p in root.rglob('*.wav'):
            n = p.name.lower()
            if n == low or n == stem + '.wav' or n.endswith(stem + '.wav'):
                return p
    return None


def main():
    maps = hfl_ids()
    ttb_ok, bmhm_ok, missing = [], [], []
    out_map = ROOT / 'maps' / 'client'
    for mid in maps:
        ttb = MAPDIR / f'{mid}.ttb'
        bmhm = MAPDIR / f'map{mid}.bmhm'
        if not bmhm.exists():
            bmhm = MAPDIR / f'Map{mid}.bmhm'
        if copy_if(ttb, out_map / f'{mid}.ttb'):
            ttb_ok.append(mid)
        else:
            missing.append(f'{mid}.ttb')
        if copy_if(bmhm, out_map / f'map{mid}.bmhm'):
            bmhm_ok.append(mid)
        else:
            missing.append(f'map{mid}.bmhm')

    bgm_src = SOUND / 'bgm'
    bgm_dst = ROOT / 'audio' / 'bgm'
    bgm = []
    if bgm_src.exists():
        for src in sorted(bgm_src.glob('*.mp3')):
            copy_if(src, bgm_dst / src.name)
            bgm.append(src.name)
    copy_if(bgm_src / 'bg_17.mp3', ROOT / 'audio' / 'bg_17.mp3')

    wavs = []
    for name in skill_wavs():
        dest = ROOT / 'audio' / Path(name).name
        src = find_wav(Path(name).name)
        if dest.exists() or (src and copy_if(src, dest)):
            wavs.append(Path(name).name)
        else:
            missing.append(name)

    leftover = {'.wav': 0, '.mp3': 0, '.tif': 0, '.dds': 0, '.ttb': 0, '.bmhm': 0}
    for p in CLIENT.rglob('*'):
        if p.is_file() and p.suffix.lower() in leftover:
            leftover[p.suffix.lower()] += 1

    report = {
        'hflMaps': maps,
        'ttbCopied': ttb_ok,
        'bmhmCopied': bmhm_ok,
        'bgm': bgm,
        'skillWavs': wavs,
        'missing': missing,
        'clientLooseCounts': leftover,
        'note': 'Loose tif/dds stay unused. textures-png already has converted images. bmhm is copied for later map work; current bake reads ttb.',
    }
    (ROOT / 'asset-need.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n')
    print('maps', len(maps), 'ttb', len(ttb_ok), 'bmhm', len(bmhm_ok), 'bgm', len(bgm), 'wav', len(wavs), 'missing', len(missing))
    if missing:
        print('missing', missing[:20])


if __name__ == '__main__':
    main()
