# CAMIA'朵 AI 團隊小鎮

一個不用安裝、不用打包的靜態小頁。用 Three.js **0.187.0**（在 `index.html` 的 importmap 鎖定 `three@0.187.0`）畫出馬卡龍色的黏土小鎮：五位夥伴、三座靠山、小河與木橋。用瀏覽器直接打開即可，適合免費放在 GitHub Pages。

## 在自己電腦上看

需要一個靜態檔案伺服器（ES module 不能用 `file://` 直接開）。

```bash
python3 -m http.server 47321
```

然後打開 [http://127.0.0.1:47321](http://127.0.0.1:47321)。第一個畫面請按 **點一下開始**，iPhone 才會允許播放聲音。

手機直向與電腦寬螢幕都會自動取景。可以用手指拖曳轉動、雙指捏合放大，鏡頭不會翻到島的下面。

## 改任務：tasks.json

跟 `index.html` 放在一起的 `tasks.json` 就是任務來源。改完存檔、重新整理頁面即可。頁面也會每 60 秒再讀一次。

```json
{
  "tasks": [
    { "character": "grok", "text": "整理本週團隊目標", "progress": 72, "status": "ok" }
  ],
  "notifications": [
    { "character": "tiesuan", "text": "有一筆款項待總裁裁示。" }
  ]
}
```

| 欄位 | 說明 |
| --- | --- |
| `character` | `grok`、`tingyu`、`fabao`、`douhua`、`tiesuan` |
| `text` | 小屋上方那一行任務 |
| `progress` | 0 到 100 |
| `status` | `ok` 綠燈、`stuck` 黃燈、`overdue` 紅燈 |

`notifications` 只在**打開頁面時**讀一次，放進右上角鈴鐺。鐵算盤（`tiesuan`）會排到最前面，樣式也比較醒目。

每間小屋上方會顯示最緊急的一筆（逾期優先於卡住，再來是進度較低的）。點小屋或人物會打開任務卡，並播放那位夥伴的聲音。

## 改用 Google 試算表

1. 試算表第一列標題請用：`character,text,progress,status`。想一併帶訊息時，再加一欄 `kind`，那一列填 `notification`。
2. 選單「檔案」→「共用」→「發布到網路」，格式選 CSV，複製網址。
3. 打開 `config.js`，把網址貼進 `sheetsCsvUrl`（預設是空字串，空的就只用 `tasks.json`）。

```js
window.CAMIA_CONFIG = {
  sheetsCsvUrl: "https://docs.google.com/spreadsheets/d/e/……/pub?output=csv",
  refreshMs: 60000,
};
```

頁面每 60 秒重讀。若瀏覽器因跨網域擋住試算表，會改顯示 `tasks.json`，並跳出提示。這種情況請把 CSV 下載下來，覆蓋 `tasks.json`。

## 叫夥伴走過來

- 有語音的瀏覽器（含 iPhone Safari）會出現圓形麥克風，語言是 `zh-TW`。
- 沒有語音時，下方改成文字框。有語音時也可以按「改用文字」。
- 句子裡出現誰的名字，誰就沿著小路走到「總裁的山上小屋」，頭上顯示你說的話，過一會兒走回去。
- 對應：`Grok` / `COO` / `執行長` → Grok Bot；`聽語` / `秘書` → 聽語秘書；`法寶`；`豆花`；`鐵算盤`。都沒點名時，由 Grok Bot 走過去。

## 新訊息

右上角鈴鐺有數字。按 **模擬新訊息** 會先排進一則豆花、再排進一則鐵算盤；鐵算盤會插到最前面，並先播放銅板聲。

自己的網頁也可以呼叫：

```js
notify("tiesuan", "camia2 帳戶有一筆待裁示的款項");
notify("douhua", "小蛋糕出爐了");
```

## 設定與音效

齒輪可以關掉聲音，或把 Grok Bot 的音效從「一般」換成「大聲」。設定會記在這台瀏覽器裡。

音效都在 `assets/sounds/`，檔名不要改：

- `soft_keyboard_notify.wav`、`soft_keyboard_notify_loud.wav`（Grok Bot）
- `tingyu_windchime.wav`（聽語秘書）
- `fabao_bell.wav`（法寶）
- `douhua_marble.wav`（豆花）
- `money_coin_drop_desk.wav`（鐵算盤）

想換成自己的錄音，用同檔名的 wav 蓋過去即可。

## 免費放到 GitHub Pages

不需要買網域，也不要在 Pages 設定裡填自訂網域。

1. 把這個資料夾推上一個 GitHub 儲存庫（這個工作階段可以用畫面上的建立儲存庫；或用你自己的 GitHub 帳號開一個新的 public repo）。
2. 到儲存庫的 Settings → Pages。
3. Source 選 Deploy from a branch，Branch 選 `main`，資料夾選 `/ (root)`，儲存。
4. 等一兩分鐘，網址會是 `https://<帳號>.github.io/<儲存庫名稱>/`。

頁面裡的路徑都是相對的，放在專案子路徑下也找得到 `tasks.json` 和音效。Three.js 本體是從 jsDelivr 載入的 0.187.0，開頁時需要網路。
