# generated_2D_mode_art — 2D mode 專用圖（跟 `gpt_2D_picture` 指定 style）

- 生成日期：2027-01-01
- 風格參考：
  - 角色／怪物／NPC → `../13_藍衣武俠少俠九格圖.png`：舊式 pre-rendered 2.5D 武俠 MMORPG sprite 風格，色彩鮮明、手繪 3D 質感、清晰深色輪廓、略俯視三分之四鏡頭。
  - 場景背景 → `../10_蘭州古風建築四格圖集.png`：華麗細緻嘅舊式 2.5D 中國古風 MMORPG 環境美術，暖色調、豐富筆觸、等距俯視。
- 生成方式：Codex CLI built-in `image_gen`（每個 request 都附上對應 style reference 圖）。
- 全部 sprite 都係 **單一主角、透明底 RGBA PNG（真 alpha channel）**，可直接放入 2D mode；背景係不透明寬景 RGB PNG。

## 完成進度

| 類別 | 已完成 | 應有 | 狀態 |
|---|---:|---:|---|
| 角色 Characters | 3 | 3 | ✅ 完成 |
| 怪物 Monsters | 44 | 44 | ✅ 完成 |
| NPC 人物 | 22 | 22 | ✅ 完成 |
| 場景背景 Backgrounds | 3 | 13 | ⚠️ 仲差 10 張（Codex usage limit） |
| **合計** | **72** | **82** | |

## 資料夾

- `characters/` — 3 張無名少俠造型（預設藍衣、玄墨舊裝、琥珀染衣），1199×1312／1086×1448 RGBA 透明底。
- `monsters/` — 44 張，由 Lv.1 小呆呆到 Lv.84 獄牛，全部 RGBA 透明底，尺寸 1024×1536 至 1536×1024。
- `npcs/` — 22 張：蘭州 5、洛陽 13、開封 4，全部 RGBA 透明底。
- `backgrounds/` — 目前已生成 3 張寬景（1672×941 RGB）：`01_蘭州.png`、`02_鳴沙山.png`、`04_塔爾寺.png`。
- `overview/` — contact sheets（灰底只係為預覽透明 sprite，原檔內容冇灰底）。
- `manifest.json` — 每張圖嘅名稱、來源角色、尺寸、mode、SHA-256、透明度資料同未完成清單。

## 背景仲爭 10 張（quota 原因）

生成到 15:37 左右，帳戶觸發 Codex／ChatGPT usage limit：「You've hit your usage limit … try again at 7:59 PM」。當時已完成全部 69 張 sprite，背景只趕到 3 張。以下 10 張背景未生成，**冇用其他唔同 style 嘅圖充數**：

- `backgrounds/03_月牙泉.png`
- `backgrounds/05_華清池.png`
- `backgrounds/06_北京.png`
- `backgrounds/07_洛陽.png`
- `backgrounds/08_開封.png`
- `backgrounds/09_鄭州.png`
- `backgrounds/10_長安.png`
- `backgrounds/11_龍門石窟.png`
- `backgrounds/12_敦煌.png`
- `backgrounds/13_玉門關.png`

每張背景嘅完整英文 prompt 已保存喺 `manifest.json`（`status = pending_usage_limit`）。Quota 重置後（2027-01-01 19:59 HKT）可以用同一 style reference `10_蘭州古風建築四格圖集.png` 續跑。

## 備註

- Sprite 嘅透明邊緣有正常 anti-alias 半透明像素；全部檔案四個角／背景區域 alpha = 0。
- 之前用本地 SDXL 產生嘅羊皮紙插畫風草稿已全部移走，唔會同今次成品混合。
- 圖像係 AI 按遊戲設定文字描述 + 官方參考風格重新繪製，唔係原版素材嘅像素級複製。
