# Clean Novel Reader Tool - Technical Design

## 1. Overview
A web application designed to strip away aggressive ads, click-interceptors, and app-redirects (e.g. Shopee redirects) from web novel aggregators like `bachnguyetquang.online`. It provides a clean, fast, customizable Reader Mode experience.

## 2. Architecture & Data Flow
- **Frontend**: Vite + React + Vanilla CSS (modern dark/light mode UI, clean typography).
- **Backend / Proxy Server**: Node.js / Express server running locally to bypass CORS and extract DOM content safely.
  - Proxy endpoint: `/api/extract?url=<NOVEL_CHAPTER_URL>`
  - Scrapes title, content text, previous chapter link, next chapter link, and chapter index.
  - Cleans all `<script>`, `<iframe>`, `onclick`, and affiliate tracking elements.

## 3. Key Features
1. **URL Input & Link Generator**: Dán link bất kỳ từ `bachnguyetquang.online` để tạo link đọc sạch.
2. **Reader Mode Interface**:
   - Navigation: Previous Chapter, Next Chapter, Chapter Selector.
   - Reader settings: Font size, Line height, Themes (Dark, Light, Sepia).
   - Clean view: Zero popups, zero redirects, zero Shopee links.
3. **Local History**: Saves recently read novel chapters using `localStorage`.

## 4. Error Handling
- Invalid URL format validation.
- Network / CORS error fallback with clear UI notice.
- Empty content / anti-bot detection fallback.
