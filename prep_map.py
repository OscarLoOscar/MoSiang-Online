"""Bake one or more maps with the existing build.py lever.

Usage: python3 prep_map.py 1 5 12
Copies client ttb first so collision can be rebuilt later without hunting paths.
"""
from pathlib import Path
import subprocess, sys

ROOT = Path(__file__).resolve().parent


def main():
    ids = [int(x) for x in sys.argv[1:]] or [17]
    subprocess.check_call([sys.executable, str(ROOT / 'prep_assets.py')], cwd=ROOT)
    for mid in ids:
        print('bake', mid, flush=True)
        subprocess.check_call([sys.executable, str(ROOT / 'build.py'), str(mid)], cwd=ROOT)
        out = ROOT / ('world.js' if mid == 17 else f'maps/{mid}.js')
        if not out.exists() or out.stat().st_size < 1000:
            raise SystemExit(f'bake failed {mid}')
        print('ok', out, out.stat().st_size)


if __name__ == '__main__':
    main()
