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
- **任務**：questscript DSL 引擎，自動接任務 #1「收集蘭州城外石珠」：無情(77)→老鐵匠(71)→打怪 75% 掉石珠×10→交任 +7000 兩＋60 經驗；任務日誌可接取／追蹤。任務 #24「為江湖新手準備的旅行之一」可喺蘭州完成：香香(250)→向袁裁縫買土布頭飾(25000)→交付，並用 `*ENDOTHERSUB`／`*STARTSUB` 開任務 #27。傳送點會觸發 `@MAPCHANGE`；`*REGENMONSTER` 會喺東門外刷出對應任務怪。其他地圖 3D 仍未載入。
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
- 任務引擎已支援任務 #1 同蘭州任務 #24（含 `*ENDOTHERSUB`）。`@MAPCHANGE` 只改任務地圖狀態，唔載入其他 3D 地圖。`*REGENMONSTER` 用現有怪物模型代替未轉檔嘅任務怪。其餘任務仍可能卡喺未放置 NPC、未載入地圖或未實作 action（`*CHANGESTAGE`／`*REGISTTIME` 等）。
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

## 2D 美術（gpt_2D_picture／generated_2D_mode_art）
2D 模式用 `../gpt_2D_picture/generated_2D_mode_art`（經 `2d-art` symlink）全部 72 張圖：
- **背景 3 張**：`01_蘭州` 係遊玩地圖（世界座標校準到城內廣場）；`02_鳴沙山`、`04_塔爾寺` 可用 2D 工具列「背景」掣作預覽（水印標明未開放地圖，玩法位置仍為蘭州）。
- **角色 3 造型**：藍衣（預設）／玄墨舊裝／琥珀染衣，用「造型」掣切換（存 localStorage `mh.2dSkin`）。
- **怪物 44 張**：蘭州東門外 5 種出沒怪（小呆呆／食人花／雙雙／大蝸牛／大呆呆）用 01–05 原圖 sprite（HP 條、受擊閃白、死亡淡出）；其餘 39 張喺「2D 圖鑑」列出（Lv／區域）。
- **NPC 22 張**：11 個蘭州 NPC 用對應或同類型替代 sprite（老鐵匠 01、袁裁縫 03、許善人 05、戴震 02、林秀菊 04、追命(刑部) 10 代替無情、洛陽府衙役 11 代替蘭州府衙役、秀珠 06 代替袁大娘、尤天姿 15 代替慕容花、天機老者 13 代替風青羊、趙虎 12 代替張保）；其餘喺「2D 圖鑑」列出。
- **傳送門圖示**：用 `reference_pngs_from_chat/蘭州傳送門圖示_放大.png` 畫 32 個傳送點（近距離顯示目的地名）。
- **2D 工具列**（2D 模式底部中央）：造型／背景／2D 圖鑑（角色 3、怪物 44、NPC 22、背景 3＋待生成 10、原始圖集 17＋reference 3＋overview 6）／原畫集。
- **`art-gallery.html`**：展示 gpt_2D_picture 全部圖（curated 72 張＋根目錄 17 張 ChatGPT 2D 圖＋3 張 reference＋6 張 contact sheet），由 `art2d.py` → `2d-art-manifest.js` 生成；`build_all.sh` 第 10 步會建立 `2d-art` symlink 同跑 `art2d.py`。
- 未生成背景 10 張（03 月牙泉、05 華清池、06 北京、07 洛陽、08 開封、09 鄭州、10 長安、11 龍門石窟、12 敦煌、13 玉門關）只喺圖鑑顯示「未生成」。
- 2D 移動／尋路／碰撞／點擊 NPC／戰鬥／技能／HUD／商城全部沿用原本同 3D 共用 logic，冇改動。

## 2D 模式 Alpha 風格介面（alpha2d.js / alpha2d.css）
- 對照 https://moying-jianghu-alpha.validcarrot128.chatgpt.site/ 實測後，2D 模式改用同款深藍金屬 UI（素材下載自 alpha licensed-ui classic 主題，放 `alpha-ui/`，36 個檔 308 KB）：
  - 全螢幕 2D 畫布（2D 模式隱藏原本頁首／頁尾／金色 HUD）
  - 左上狀態卡：Lv／無名少俠／生命／護體／內力／經驗條＋銀兩／流派，點擊開背包
  - 右上小地圖面板：蘭州標題、迷你地圖（mini.png＋玩家／NPC／怪物點）、座標、怪物 x/5、任務進度、◎鎖定、⟳自動練功、頁籤 1–4＋2 欄 10 格技能／功能格
    - 頁 1 技能：普攻＋目前流派 5 招（MP／層數／冷卻倒數／點擊施放）＋金創藥（×N）＋商城／背包／鎖定
    - 頁 2 流派：6 流派切換＋武功展示／商城／背包／任務
    - 頁 3 功能：造型／背景／2D 圖鑑／原畫集／資料庫／世界地圖／進度檢查／貼圖庫／商城／任務
    - 頁 4 系統：切換 3D／全畫面／回起點／自動練功／鎖定／造型／背景／圖鑑／原畫集／進度
  - 左下訊息記錄：監聽 #battle／#mhToast，分類 全部／系統／戰鬥／掉落、清除、收合，底行「單機模式　已儲存 · 時間」
  - 右下 8 個圓圖示按鈕：角色／行囊／裝備／任務／武功／地圖／全畫面／設定（設定選單可切換 3D、2D 圖鑑、原畫集、資料庫、進度、回起點）
  - 2D 模式下所有現有 dialog（背包／商城／任務／武功展示／NPC 對話／資料庫）都換成 Alpha 藍金屬風；3D 模式完全不變
- 全部按鈕接返原本 logic（MSkills／MHud／MQuests／M2D／visit）；自動練功＝每秒用現有 visit() 行去最近活怪攻擊，冇改核心戰鬥。
- 限制：角色／行囊／裝備三個掣都係開現有背包 dialog；地圖開現有世界 overlay；護體用 stamina 顯示；冇 alpha 嘅回氣訣／吐納法／打坐。
