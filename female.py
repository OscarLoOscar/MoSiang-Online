"""Bake female bind-pose meshes from woman.chx into assets/female-character.js."""
from pathlib import Path
import json, io, base64, sys, re
from PIL import Image

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent / 'moxiang-3d'))
from convert_character import read_geometry
from pak_reader import index_pak

PAK = Path.home() / 'Downloads/客户端/image/pak/character.pak'
idx = {e['name'].lower(): e for e in index_pak(PAK)['entries']}


def get(name):
    e = idx[name.lower()]
    with PAK.open('rb') as f:
        f.seek(e['data_offset'])
        return f.read(e['size'])


def png_for(texture_ref):
    stem = Path(texture_ref).stem.lower()
    for cand in (texture_ref.lower(), stem + '.dds', stem + '.tif', stem + '.tga', stem + '.png'):
        if cand in idx:
            im = Image.open(io.BytesIO(get(cand))).convert('RGBA')
            buf = io.BytesIO(); im.save(buf, 'PNG')
            return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()
    return ''


def main():
    chx = get('woman.chx').decode('latin1', 'replace')
    names = re.findall(r'\*MOD_FILE_NAME\s+(\S+)', chx)
    character = {'source': 'character.pak/woman.chx', 'pose': 'bind pose', 'parts': []}
    for name in names:
        try:
            part = read_geometry(get(name))
        except Exception as e:
            alt = name.lower().replace('.mod', '_lod0.mod')
            try:
                part = read_geometry(get(alt))
                name = alt
            except Exception:
                print('skip', name, e)
                continue
        part['source'] = name
        part['materials'] = [{'texture_ref': m['texture_ref'], 'image': png_for(m['texture_ref'])} for m in part['materials']]
        character['parts'].append(part)
        print(name, 'meshes', len(part['meshes']))
    out = ROOT / 'assets' / 'female-character.js'
    out.write_text('const ORIGINAL_CHARACTER = ' + json.dumps(character, separators=(',', ':')) + ';\n')
    print('wrote', out, round(out.stat().st_size / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
