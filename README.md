# MoSiang-Online（墨香 · 蘭州 3D／2D 離線漫遊）

本機離線版，由原客戶端資料解碼重建：Three.js 3D 蘭州（map 17）＋可切換 Canvas 2D 俯視模式，共用同一套玩家、碰撞、戰鬥、錢包、任務、HUD。

> 原始碼在 Git；generated 大檔（`world.js`、`npc-data.js`、`items-data.js`、`monster-data.js`、`strike-data.js`、`skill-clips.js`、`skill-fx.js`、`audio/`、`npc-dialogue.js`、`assets/`、`vendor/`、`mini.png`、`textures-png` symlink）只留本機，clone 後請執行 `./build_all.sh` 重建（見下）。

## 快速開始
用 Chrome 直接開 `index.html`（毋須 server／連線）。其他頁：
- `progress.html` — 合併進度檢查（即時 10 項自我檢查＋新手指南＋商店目錄＋HUD 對照）
- `textures.html` — 7,378 張 PAK 貼圖 PNG 瀏覽
- `demo.html` — 完整資料瀏覽器（物品／武功／世界／特效／任務）

## 功能
- **3D／2D 切換**：header「切換 2D／3D」。2D 用 Canvas 2D 畫 `mini.png` 蘭州地圖、玩家頭像、NPC、怪物 HP、傳送點；同 3D 共用 `player`＋`walls`＋`routeTo` A*，**唔會穿牆**。
- **墨香風格 HUD**：頭像、戰鬥力、HP／MP／EXP 條、Lv、和平／VIP／BUFF、銀兩；左側任務追蹤（任務／組隊）；右側功能圈（商城、揹包、任務、武功、世界、貼圖、進度）；右下技能輪盤（攻／藥／技／包）；左下搖桿。
- **揹包／商城**：24 件店貨（老鐵匠武器／袁裁縫衣鞋頭飾／袁大娘首飾／許善人藥品）附圖示、買賣價、效果、原版中文說明；裝備／卸下／服用／出售，存 localStorage。商城買賣要行近商人（有「前往（自動行近）」）；NPC 交易流程保留。
- **技能施放＋武功展示**：6 流派 × 5 門（基礎＋真共 60 招）原版名稱／說明／`.beff`；快捷欄 1–5；威力倍率用 `skilllist` c70–c81 12 層表（×0.6 校準）、內力用 c43–c54；真技要基礎招式 12 層領悟；演武場修練 100 兩 +1 層；3D 播原版 ANM 動作（`M_gum_01..04`／`M_kwon_01..04`，`motions.py` 烘）；施放播原版 wav（`audio/`，22 個）；2D 有衝刺＋旋轉刀光。
- **任務**：questscript DSL 引擎，自動接任務 #1「收集蘭州城外石珠」：無情(77)→老鐵匠(71)→打怪 75% 掉石珠×10→交任 +7000 兩＋60 經驗；任務日誌可接取／追蹤。
- **NPC 原版分支對話**：11 個蘭州 NPC、324 頁（`npc_script`＋`npc_msg`＋`npc_hypertext`）；交易鍵開商店、任務目錄開任務日誌；另有【交易】【演武場】【武功一覽】【任務日誌】快捷選項。
- **傳送點**：蘭州 32 個 mapchange 傳送點（3D 光圈光柱／2D 菱形）；「世界」頁「傳送到此」。
- **等級／經驗**：`characterexppoint` 頭 60 級表；升級提示。
- **資料庫 overlay**：nav「資料庫」→ 世界 92 地圖／251 傳送點／356 NPC／583 怪物、任務 238／1,460 子任務、物品 18,157、武功、特效 2,985 `.beff`、貼圖。

## 操作
- `W A S D`／方向鍵／左搖桿移動；`Shift` 快跑
- 左鍵點地面自動尋路（A*）；點 NPC 對話；點怪物攻擊
- 右鍵拖曳轉鏡頭；滾輪縮放（2D 亦可）
- `B` 揹包、`M` 商城、`J` 任務日誌、`1`–`5` 技能、`Esc` 取消／關閉

## 由原始資料重建（Setup）
需求：macOS／Linux、Python 3（`numpy`、`pillow`、`scipy`）、Node（只係跑測試）。
需要兩個相鄰資料夾（同 `lanzhou/` 同一層）：
- `../moxiang-format-research/` — 本 chat 解碼輸出：`decoded-bin/`、`*-index.json`、`bin-json/`、`textures-png/`（7,378 PNG）、`web-bundle/`
- `../moxiang-3d/` — `rig.py`、`source-samples/`（骨架蒙皮）
客戶端原始資料：`~/Downloads/客户端/`（`image/pak/*.pak`、`resource/`、`sound/`）。

然後：
```sh
cd lanzhou
./build_all.sh
```
`build_all.sh` 會依次執行：
1. `build.py` → `world.js`（HFL 高度／STM 網格／137 物件／TTB 碰撞）
2. `npc.py` → `npc-data.js`（11 NPC 模型／動畫）
3. `items.py` → `items-data.js`（24 件貨＋裝備蒙皮）
4. `monsters.py` → `monster-data.js`（5 怪）
5. `motions.py` → `skill-clips.js`（劍／拳招式 ANM clips）
6. `skillsfx.py` → `skill-fx.js`＋`audio/`（音效）
7. `npcdialog.py` → `npc-dialogue.js`（NPC 分支對話）
7. `weaponinfo.py` → `school-weapons.js`（6 流派武器圖示／名稱／武器特效資產）
8. `textures-png` symlink

另外 `assets/`、`vendor/three.min.js`、`mini.png`、`strike-data.js`、`moxiang-*.js`、`textures-manifest.js`、`merge-manifest.js` 屬隨包資料／執行期（部分已入 Git）。

## 檔案一覽（主要）
| 檔案 | 作用 |
|---|---|
| `index.html` | 主頁（3D／2D 遊戲） |
| `game.js` | 3D 場景／玩家／鏡頭／動畫 |
| `mode2d.js`／`mode2d.css` | 2D 模式 |
| `hud.js`／`hud.css`／`skills.js`／`skills.css` | HUD、揹包／商城／任務日誌、技能快捷欄／展示 |
| `quests.js` | 任務引擎 |
| `dialogue.js`＋`npc-dialogue.js` | NPC 分支對話 |
| `portals.js` | 傳送點 |
| `progression.js` | 經驗／等級表 |
| `shop.js`／`trade.js`／`combat.js`／`npc.js`／`path.js`／`collision.js` | 商店／揹包／戰鬥／NPC／A*／碰撞 |
| `moxiang-data.js`／`moxiang-world.js`／`moxiang-beff.js`／`moxiang-quests.js` | 解碼資料層 |
| `moxiang-integration.js`／`.css` | 「資料庫」overlay |
| `progress.html`／`textures.html`／`demo.html` | 進度／貼圖庫／資料 demo |
| `build_all.sh`＋`*.py` | 重建 generated 資料 |

## 測試
```sh
node test.cjs     # 碰撞／A*／商店／揹包／技能動作 clips／怪物戰鬥邏輯
```
（UI 用 headless Chrome 手動／腳本驗證。）

## 已知限制
- 3D 只有蘭州 map 17；其餘 70 個地圖未解 HFL／STM／TTB。
- 招式動作只有劍（M_gum_01–04）／拳（M_kwon_01–04）；刀／槍／弓／暗器借用。
- `.beff` 引用嘅 `.chx` 特效模型未 3D 渲染（音效已播）；2D 唔播骨架動作。
- 怪物無主動 AI（企定捱打）；組隊／擺攤／寵物／錢莊離線未開放。
- 物品系統只有 24 件店貨可買賣裝備；合成／強化／分解／套裝未做。
- 女角色、其他裝備外觀、音效背景音樂未接入。
- 任務引擎完整支援任務 #1；其他任務部分 action（`@MAPCHANGE`／`*ENDOTHERSUB`／`*REGENMONSTER` 等）未實作。
- `lanzhou` 以外嘅快照 `../MoSiang-Online-merged/` 係備份副本。

## 繁體中文化
- 所有已解碼文字／JSON／網頁資料已由簡體轉繁體（OpenCC `s2t`）：`decoded-bin/`、`bin-json/`、`web-bundle/`、`lanzhou/` 資料檔（`moxiang-*.js`、`items-data.js`、`npc-data.js`、`npc-dialogue.js`、`merge-manifest.js` 等）。
- 重跑轉換：`python3 translate_to_traditional.py`（在 `moxiang-format-research/`，需 `opencc-python-reimplemented`）。
- 注意：`~/Downloads/客户端/` 資料夾路徑保持原本簡體名稱，build scripts 路徑已還原。

## 刀／槍／弓／暗器 武器／特效資產（已核實存在）
- 每流派都有基礎武器（itemlist，c4=2049、c31=5；拳 c31=3）同原版圖示：
  劍 11000 桃木／11050 長袖；拳 13000 綿掌／13050 皮拳；刀 15000 木刀／15050 倭刀；槍 17000 竹刺／17050 紅櫻；弓 19000 木胎／19050 短弧；暗器 21000 飛鏢／21050 梅花（全部有 `itemid.mod` 3D 模型）。
- effect.pak 有全部流派武器特效：`m_{gum,kwon,do,chang,gung,amki}+10` 同 `w_*+10` 各 `.mod/.chx/.anm`；character.pak 另有 `w_weapon_01/02_{kwon,chang,...}_*`。
- 武功展示頁已加武器圖示＋繁體名稱＋說明＋資產提示；弓／暗器武器暫時未加入商店 24 件貨（但 itemlist／MOD／圖示齊全）。
