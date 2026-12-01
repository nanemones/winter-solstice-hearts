# 和平實小冬至慶典閉幕「合唱點亮愛心」原型

專為和平實小冬至慶典閉幕設計的即時互動網頁原型，支援四大家族（**大地、海洋、天空、樹居**）多位長老掃描**同一個 QR Code**，以手機麥克風在**本機即時分析歌聲**，孩子用平常音量一起清唱幾秒後，臺上全螢幕投影即刻點亮該家族愛心並更新全場進度（`0 / 4` → `4 / 4`）。

## 隱私與架構特色

- **聲音完全不離開手機**：Web Audio API 僅在長老手機本機計算即時音量與持續時間，**不錄音、不儲存、不傳送音訊**。
- **系統只傳送家族亮心狀態**：當清唱持續達標時，手機僅傳送「該家族已亮心」的狀態訊號至伺服器，透過 Server-Sent Events (SSE) 即時同步到投影頁、主持人控台與其他長老手機。
- **零外部套件相依**：純 Node.js / Bun 原生實作，無需 `npm install`，內建離線 SVG QR Code 產生器，可直接部署至任何支援 HTTPS 的雲端平台。

## 三個核心頁面

| 頁面 | 路徑 | 用途 |
| --- | --- | --- |
| **老師／長老收音頁** | `/` | 四大家族統一 QR Code 掃描入口：選擇家族、開啟手機麥克風、即時看到本機音量與愛心充電進度。 |
| **全螢幕投影頁** | `/stage` | 臺上大螢幕投影：冬至星空背景、四大家族發光愛心、`0 / 4`～`4 / 4` 進度、全數點亮慶典特效。支援按 `F` 全螢幕、`Q` 顯示掃碼 QR Code，以及選配柔和音效。 |
| **主持人控台頁** | `/host` | 主持人或音控操作：單獨手動點亮／熄滅任一家族、一鍵全部點亮、兩段確認重設 `0 / 4`、即時調整全場收音門檻與清唱秒數、顯示與下載統一 QR Code。 |

---

## 如何以 HTTPS 部署（最推薦用於 iPhone + Android 彩排）

> iPhone (Safari) 與 Android (Chrome) **強制要求 HTTPS** 才能開啟手機麥克風。以下任一方式皆可獲得正式有效的 HTTPS 網址：

### 方式 A：雲端一鍵部署（Render / Zeabur / Railway）

本專案已內附 `render.yaml` 與 `Dockerfile`（無需任何 build 步驟）：

1. 將本資料夾上傳至 GitHub 儲存庫。
2. 至 [Render](https://render.com/)（或 Zeabur / Railway）新增 Web Service，連結該儲存庫。
3. 啟動指令設為 `node server.js`（Render 會自動讀取 `render.yaml`）。
4. 部署完成後即可獲得 `https://你的服務名稱.onrender.com`：
   - 臺上電腦開 `https://你的服務名稱.onrender.com/stage`
   - 主持人手機／平板開 `https://你的服務名稱.onrender.com/host`
   - 四大家族長老掃描控台或投影頁上的 QR Code（指向 `/`）

### 方式 B：本機啟動 + Cloudflare Tunnel（免設定帳號快速彩排）

```bash
# 1. 啟動本機伺服器（可用 bun 或 node）
bun server.js
# 或：node server.js

# 2. 另開終端機，透過 Cloudflare 取得臨時有效 HTTPS 網址
cloudflared tunnel --url http://localhost:3000
```

將產生的 `https://xxxx.trycloudflare.com` 開在投影電腦與主持人手機即可讓 iPhone 與 Android 直接掃碼彩排。

### 方式 C：區網自簽 HTTPS（僅限內部測試）

```bash
bash scripts/gen-cert.sh
bun server.js --https
# 或：node server.js --https
```

預設監聽 `https://<區網IP>:3443`（手機首次連線需手動信任自簽憑證）。

---

## iPhone 與 Android 彩排建議

1. **瀏覽器建議**：iPhone 請使用 **Safari**，Android 請使用 **Chrome**（避免使用 LINE 內建瀏覽器，部分內建瀏覽器會限制麥克風權限）。
2. **靈敏度調校**：彩排時請主持人打開 `/host`，可一鍵切換「安靜教室 / 一般合唱 / 熱鬧禮堂」預設值，或微調「收音音量門檻 (dB)」與「需持續清唱秒數」，所有連線中的長老手機會即時同步新設定。
3. **多位長老同家族**：同一家族可由多位長老同時開麥克風；只要任一支手機收音達標，該家族愛心即刻亮起，同家族其他長老手機也會同步顯示已點亮。
4. **備援機制**：若彩排或正式閉幕時某家族手機臨時沒電或網路不穩，主持人可直接在 `/host` 點擊「手動點亮」無縫接手。
