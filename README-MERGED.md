# MoSiang-Online（lanzhou 工作副本）合併版

本 chat 解碼資料（base）＋ MoSiang-Online repo（3D 蘭州玩法層）合併而成嘅可跑版本。

## 點開
- **`progress.html`** ← 合併進度檢查儀錶板（即時載入資料做 10 項自我檢查、列出已接入位置同未完成缺口）
- `index.html` — 原 MoSiang-Online 3D 蘭州 app；header nav 多咗「**資料庫**」（世界／任務／物品／武功／特效／貼圖 overlay）同「**進度檢查**」
- `textures.html` — 7,378 張 PAK 貼圖 PNG 瀏覽（可按 PAK 篩選、搜尋、放大）
- `demo.html` — 原 web-bundle 完整資料瀏覽器（物品／武功／世界／特效／任務）
- 全部用 Chrome 直接開檔案就得（毋須 server）。

## 合併來源
### Base：本 chat（`../moxiang-format-research/`）
| 資料 | 數量 | 檔案 |
|---|---:|---|
| `.bin` + `.beff` 解碼 | 3,406 / 3,408 成功（2 舊 minimap 失敗） | `decode_bin.py` → `decoded-bin/` |
| PAK 索引 | 6 PAK、20,052 項 | `*-index.json` |
| 貼圖 PNG | 7,378 張（489.5 MB） | `textures-png/`（本資料夾用 symlink） |
| JSON 表 | 418 檔 | `bin-json/` |
| 物品 | 18,157（12,189 有說明） | `moxiang-data.js` |
| 武功 | 6 流派 × 5 門 = 30（基礎＋真 60） | `moxiang-data.js` |
| 世界 | 92 地圖 / 251 傳送點 / 356 NPC / 92 類型 / 583 怪物 | `moxiang-world.js` |
| 任務 | 238 任務 / 1,460 子任務 / 2,199 triggers / 571 任務道具 / 108 任務 NPC | `moxiang-quests.js` |
| 特效 | 2,985 `.beff` / 20,315 units / 19,613 triggers / 463 物件引用 | `moxiang-beff.js` |

### 由 MoSiang-Online repo 合併入嚟（快照自 `outputs/lanzhou`，git bd4c302 + 未提交嘅 monster/combat 工作）
- `world.js`（67 MB）：蘭州 map 17 — HFL 高度、STM 1,563 靜態網格、137 物件、TTB 碰撞遮罩
- `npc-data.js`（11.7 MB）：11 個蘭州 NPC 模型／動畫／對話
- `items-data.js`（8.5 MB）：商店 24 件貨、物品 icon、裝備 MOD 蒙皮／掛點
- `monster-data.js`（7.2 MB）：5 種怪物模型／四個動作
- `strike-data.js`（1.0 MB）：武器招式打擊 clip
- `assets/`（character.js、motion.js、3D 貼圖）、`vendor/three.min.js`、`mini.png`
- 玩法 code：`game.js`、`npc.js`、`shop.js`、`trade.js`、`combat.js`、`path.js`、`collision.js`、`test.cjs` 等
- 抽取 script：`build.py`、`npc.py`、`items.py`、`monsters.py`、`objects.py`、`read_anm.py`、`pak_reader.py`

## 本 chat 加落 app 嘅接入層
- `moxiang-data.js` / `moxiang-world.js` / `moxiang-beff.js` / `moxiang-quests.js`：資料層
- `textures-manifest.js`：貼圖清單（7,378）
- `moxiang-integration.js` + `moxiang-integration.css`：nav 注入「資料庫」overlay（唔改原本玩法 code）
- `merge-manifest.js`：進度頁所有數字來源
- `index.html`：只加咗 1 個 CSS link 同 6 個 script 尾標籤

## 注意
- 本合併直接套用喺 `outputs/lanzhou`（MoSiang-Online 工作副本）：只新增資料檔／接入檔同修改 `index.html`（加 CSS link + 6 個 script 標籤），冇改動原有 `game.js`／`npc.js`／`shop.js`／`combat.js` 等玩法程式。另一份 `MoSiang-Online-merged/` 係同一內容嘅快照備份。
- `textures-png` 係 symlink 去 `../moxiang-format-research/textures-png`；搬資料夾後要重建 symlink 或複製貼圖。
- `build.py`／`npc.py`／`items.py`／`monsters.py` 嘅相對路徑假設本資料夾放喺 `moxiang-format-research` 隔籬（而家位置正確）。

## 2D / 3D 模式
- `mode2d.js` + `mode2d.css`：header「切換 2D／3D」掣。2D 用 Canvas 2D 畫 mini.png 蘭州俯視地圖、玩家頭像、NPC（金點＋名，商人有「商」）、怪物（紅點＋HP 條）；點地＝routeTo A* 尋路、點 NPC＝對話、點怪＝攻擊，WASD／搖桿用同一 walls.move 碰撞，**唔會穿牆**。同 3D 共用 wallet、任務、HUD、商城／揹包。

## 技能施放／武功展示
- `skills.js` + `skills.css`：底部技能快捷欄（目前流派 5 招，快捷鍵 1–5，顯示內力／冷卻）；「武功展示」dialog 可切換 6 流派、睇 30 門（基礎＋真共 60 招）原版名稱／說明／`.beff`／威力／冷卻／熟練層數，逐招「施放」。3D、2D 共用 DOM FX（招式名、斬擊／衝擊／投射、傷害數字）、扣內力、怪物扣血／擊殺／掉寶（8000 肉包／8007 蘭花）＋經驗＋銀兩；熟練每 5 次升 1 層（最多 12 層，每層威力 +4%）。

### 原版招式動作 clips
- `skill-clips.js`（由 `motions.py` 生成，約 5.7 MB）：從 character.pak 抽出 `M_gum_01/03/04`、`M_kwon_01..04` 用 `moxiang-3d/rig.py`＋source-samples 骨架蒙皮烘成 7 段 clips（fps ×2.4＝72，同 strike-data 手感一致）。
- `skills.js` 施放時設定 `window.mhSkillClip`，`game.js` 3D loop 會用該 clip 覆蓋玩家動作（劍流派 → m_gum_01..04；拳 → m_kwon_01..04；刀/槍/弓/暗器暫借用）。第 5 招重用第 4 段；`m_gum_02.anm` 沿用 strike-data.js。
- 2D 模式唔顯示角色骨架動作，繼續用 DOM FX。

### NPC 原版分支對話（本輪修正）
- 之前問題：每個 NPC 得 2 段固定文字，按「繼續對話」去到第二頁只有一句「想知道甚麼呀？」就冇選項／內容。
- 修正：`npcdialog.py` → `npc-dialogue.js`（由 `npc_script.txt` 每行 `#PAGE { #PAGEINFO/#DIALOGUE/#HYPERLINK }`＋`npc_msg.txt` 內文＋`npc_hypertext.txt` 選項標籤生成；11 個蘭州 NPC 共 324 頁、437 選項）。
- `dialogue.js` 取代舊 `greet()`：多頁分支、返回、告辭；type2 交易鍵開商店（武器／服飾／飾品／藥品／書籍交易）；type3 任務目錄開任務日誌；另加【交易】【演武場修練】【武功一覽】【任務日誌】快捷選項＋任務狀態提示；開對話自動 `MQuests.onTalk()`。
