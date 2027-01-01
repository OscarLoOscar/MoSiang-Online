#!/bin/bash
# 一鍵重建所有本機 generated 檔案（呢啲檔案唔入 Git）。
# 用法（喺 lanzhou/ 內）： ./build_all.sh
set -euo pipefail
cd "$(dirname "$0")"

PY="${PYTHON:-python3}"
CLIENT="$HOME/Downloads/客户端"
RESEARCH="../moxiang-format-research"
MOD3D="../moxiang-3d"

echo "== MoSiang-Online build_all =="
[ -d "$CLIENT/image/pak" ] || { echo "✗ 搵唔到客户端：$CLIENT/image/pak"; exit 1; }
[ -d "$RESEARCH" ] || { echo "✗ 搵唔到 $RESEARCH（本 chat 解碼輸出：decoded-bin / *-index.json / bin-json）"; exit 1; }
[ -d "$MOD3D" ] || { echo "✗ 搵唔到 $MOD3D（moxiang-3d：rig.py / source-samples）"; exit 1; }
"$PY" - <<'PYCHECK'
import importlib, sys
need = ['numpy', 'PIL', 'scipy']
miss = []
for m in need:
    try: importlib.import_module(m)
    except Exception: miss.append(m)
if miss:
    print('✗ 缺少 Python 套件：', ', '.join(miss), ' → 請執行: python3 -m pip install numpy pillow scipy'); sys.exit(1)
print('✓ Python 套件齊：numpy / PIL / scipy')
PYCHECK

step() { echo; echo "[$1] $2"; }

step 1/10 "build.py → world.js（蘭州 map 17 3D：HFL 高度／STM 網格／137 物件／TTB 碰撞）"
"$PY" build.py

step 2/10 "npc.py → npc-data.js（11 個蘭州 NPC 模型／動畫／對白）"
"$PY" npc.py

step 3/10 "items.py → items-data.js（4 間店 24 件貨、icon、裝備蒙皮）"
"$PY" items.py

step 4/10 "monsters.py → monster-data.js（5 種怪物模型／動作）"
"$PY" monsters.py

step 5/10 "motions.py → skill-clips.js（劍 M_gum_01–04、拳 M_kwon_01–04 招式動作 clips）"
"$PY" motions.py

step 6/10 "skillsfx.py → skill-fx.js + audio/（60 招 .beff 音效／特效對應、22 個原版 wav）"
"$PY" skillsfx.py

step 7/10 "npcdialog.py → npc-dialogue.js（11 NPC 324 頁原版分支對話）"
"$PY" npcdialog.py

step 8/10 "weaponinfo.py → school-weapons.js（6 流派武器圖示／名稱／武器特效資產檢查）"
"$PY" weaponinfo.py

step 9/10 "textures-png symlink → ../moxiang-format-research/textures-png（7,378 張貼圖）"
ln -sfn ../moxiang-format-research/textures-png textures-png

step 10/10 "art2d.py → 2d-art-manifest.js + art-gallery.html（gpt_2D_picture 2D 美術）"
ln -sfn ../gpt_2D_picture/generated_2D_mode_art 2d-art
"$PY" art2d.py

for f in assets vendor mini.png; do
  [ -e "$f" ] || echo "⚠ 缺少 $f — 需要由原離線原型資料夾複製"
done

echo
echo "✅ 完成。用 Chrome 開 index.html；進度檢查開 progress.html。"
