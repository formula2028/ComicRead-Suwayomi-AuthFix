# ComicRead Suwayomi 登入修正

給 [ComicReadScript](https://github.com/hymbz/ComicReadScript) 使用的補充 userscript，修正在新版 [Suwayomi](https://github.com/Suwayomi/Suwayomi-Server)（`ui_login` 認證模式，WebUI v2.4 測試）上看漫畫時一直出錯、讀不到圖片的問題。不需要修改 ComicRead 原腳本。

## 修正的問題

1. **偵測不到登入狀態（圖片 401）**
   ComicRead 用 `localStorage` 的 `auth-refresh-token` 判斷是否需要認證，但新版 Suwayomi WebUI 把 key 改成 `suwayomi_webui_<subpath>_auth-refresh-token`。本腳本會把 token 同步到舊 key（登出時一併移除）。

2. **`漫画加载出错 url: /api/graphql`（400 Invalid mime type）**
   ComicRead 對 `/api/graphql` 發 POST 時沒有帶 `Content-Type`，新版 Suwayomi 會拒絕。本腳本會替這些請求補上 `Content-Type: application/json`。

## 安裝

1. 先安裝 ComicRead 原腳本。
2. 在 Tampermonkey 新增腳本，貼上 `ComicRead-Suwayomi-AuthFix.user.js` 的內容。
3. 在 Suwayomi 網頁正常登入即可，腳本裡不需要寫帳號密碼。

`@match` 預設為所有網站，但腳本只在偵測到 Suwayomi 頁面時才會動作（與 ComicRead 相同，依 `<meta name="description">` 判斷）。若想縮小範圍，可把 `@match` 改成自己的 Suwayomi 網址，例如 `https://your-suwayomi.example.com/*`。
