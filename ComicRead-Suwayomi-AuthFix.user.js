// ==UserScript==
// @name         ComicRead Suwayomi 登入修正
// @namespace    ComicRead-Suwayomi-AuthFix
// @version      1.2.0
// @description  修正 ComicRead 在新版 Suwayomi（ui_login 模式）上讀不到圖片、GraphQL 請求失敗的問題
// @match        *://*/*
// @run-at       document-start
// @grant        unsafeWindow
// ==/UserScript==

// 修正兩個問題：
//
// 1. 偵測不到登入狀態
//    ComicRead 用 localStorage.getItem('auth-refresh-token') 判斷是否為 ui_login 模式，
//    但新版 Suwayomi WebUI 把 key 改成 `suwayomi_webui_<subpath>_auth-refresh-token`
//    (並會把舊 key 移除)，ComicRead 因此以為不需認證 → 圖片 401。
//    → 把新 key 的值同步一份到舊 key。
//
// 2. GraphQL 回 400「Invalid mime type」
//    ComicRead 對 /api/graphql 發 POST 時沒有帶 Content-Type，
//    瀏覽器預設送 text/plain，新版 Suwayomi 會拒絕 → 「漫画加载出错 url: /api/graphql」。
//    → 攔截 fetch，對 /api/graphql 的請求補上 Content-Type: application/json。
//
// @match 為所有網站，但只有偵測到 Suwayomi 頁面時才會動作（偵測方式與 ComicRead 相同）。
// 若想縮小範圍，可把 @match 改成自己的 Suwayomi 網址，例如 https://your-suwayomi.example.com/*
//
// 不需要在腳本中寫帳號密碼，只要在 Suwayomi 網頁上正常登入即可。

(() => {
  'use strict';

  const TAG = '[ComicRead Suwayomi 修正]';
  const OLD_KEY = 'auth-refresh-token';
  const SUWAYOMI_META = `head > meta[content="A manga reader that runs tachiyomi's extensions"]`;

  const hasSuwayomiStorage = () => {
    try {
      return Object.keys(localStorage).some((k) => k.startsWith('suwayomi_webui_'));
    } catch {
      return false;
    }
  };

  // ---------- 1. 同步 refresh token ----------

  // 與 WebUI 相同的 subpath 計算方式（依 <base> 標籤）
  const getSubpath = () => {
    const base = document.querySelector('base');
    if (!base) return '';
    const p = base.href.replace(location.origin, '').slice(0, -1);
    return p && p !== '/' ? p : '';
  };
  const newKey = () => `suwayomi_webui_${getSubpath()}_${OLD_KEY}`;

  const sync = () => {
    try {
      const v = localStorage.getItem(newKey());
      if (v) {
        if (localStorage.getItem(OLD_KEY) !== v) localStorage.setItem(OLD_KEY, v);
      } else if (localStorage.getItem(OLD_KEY) !== null) {
        // 新 key 不存在 = 已登出。必須移除舊 key，
        // 否則 WebUI 會把舊 key 搬回新 key，造成登出無效。
        localStorage.removeItem(OLD_KEY);
      }
    } catch (e) {
      console.warn(TAG, e);
    }
  };

  // ---------- 2. 補上 GraphQL 的 Content-Type ----------

  const isGraphql = (input) => {
    try {
      const url = typeof input === 'string' || input instanceof URL ? String(input) : input?.url;
      return new URL(url, location.href).pathname.endsWith('/api/graphql');
    } catch {
      return false;
    }
  };

  const patchFetch = (target) => {
    try {
      const orig = target?.fetch;
      if (typeof orig !== 'function' || orig.__crSuwayomiPatched) return;
      // 不轉傳 this，避免沙盒 proxy 當 this 時出現 Illegal invocation
      const patched = (input, init) => {
        if (isGraphql(input) && init && init.body != null) {
          const headers = new Headers(init.headers || {});
          if (!headers.has('Content-Type')) {
            headers.set('Content-Type', 'application/json');
            init = { ...init, headers };
          }
        }
        return orig(input, init);
      };
      patched.__crSuwayomiPatched = true;
      target.fetch = patched;
    } catch (e) {
      console.warn(TAG, 'patch fetch 失敗', e);
    }
  };

  // ---------- 啟用 ----------

  let started = false;
  const start = () => {
    if (started) return;
    started = true;

    // ComicRead 可能跑在頁面環境或腳本管理器的沙盒裡，兩邊都處理
    const targets = new Set([window, globalThis]);
    if (typeof unsafeWindow !== 'undefined') targets.add(unsafeWindow);
    targets.forEach(patchFetch);

    // WebUI 登入/登出時會在同一分頁同步 dispatch StorageEvent；
    // 其他分頁的變動也會觸發原生 storage 事件。
    window.addEventListener('storage', (e) => {
      if (e.key === null || e.key.endsWith(`_${OLD_KEY}`)) sync();
    });
    sync();
  };

  // 曾登入過的 Suwayomi 站點，localStorage 會有 suwayomi_webui_ 開頭的 key，可提早啟用
  if (hasSuwayomiStorage()) start();

  // 否則等 DOM 就緒後用 meta 標籤判斷（<base> 也可能此時才解析，再同步一次）
  document.addEventListener('DOMContentLoaded', () => {
    if (started) sync();
    else if (document.querySelector(SUWAYOMI_META)) start();
  });
})();
