import express from 'express';
import cors from 'cors';
import axios from 'axios';
import * as cheerio from 'cheerio';

const app = express();
app.use(cors());
app.use(express.json());

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
};

// API Endpoint to clean and extract any novel / any chapter
app.get('/api/extract', async (req, res) => {
  try {
    let targetUrl = req.query.url;
    if (!targetUrl) {
      return res.status(400).json({ error: 'Vui lòng cung cấp URL truyện' });
    }

    targetUrl = targetUrl.trim();
    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      targetUrl = 'https://' + targetUrl;
    }

    const parsedUrl = new URL(targetUrl);
    const origin = parsedUrl.origin;
    const pathname = parsedUrl.pathname; // e.g. /truyen/cuu-thien-tue

    // Extract story slug from pathname: /truyen/:slug
    const slugMatch = pathname.match(/\/truyen\/([^\/]+)/i);
    const storySlug = slugMatch ? slugMatch[1] : null;

    // Extract chapter number from query string ?chuong=X or chuong-X
    const chuongMatch = targetUrl.match(/chuong=(\d+)/i) || targetUrl.match(/chuong-(\d+)/i);
    const currentChuongNum = chuongMatch ? parseInt(chuongMatch[1], 10) : 1;

    console.log(`[Cleaner Proxy] Extracting Novel: "${storySlug}", Chapter: ${currentChuongNum}`);

    if (storySlug && origin.includes('bachnguyetquang.online')) {
      try {
        // 1. Fetch story metadata
        const storyApiUrl = `${origin}/api/story/${storySlug}?slug=${storySlug}`;
        const storyRes = await axios.get(storyApiUrl, { headers: HEADERS });
        const storyData = storyRes.data?.data || storyRes.data;

        if (storyData && storyData.id) {
          const storyId = storyData.id;
          const totalChapters = storyData.chapter_count || 1;

          // 2. Fetch chapter content
          const chapterApiUrl = `${origin}/api/chapter/xxx?story_id=${storyId}&order=${currentChuongNum}`;
          const chapterRes = await axios.get(chapterApiUrl, { headers: HEADERS });
          const chapterData = chapterRes.data;

          // 3. Generate chapter list for dropdown navigation
          let chapterList = [];
          for (let i = 1; i <= totalChapters; i++) {
            chapterList.push({
              order: i,
              title: `Chương ${i}`,
              url: `${origin}/truyen/${storySlug}?chuong=${i}`
            });
          }

          if (chapterData && chapterData.content) {
            // Parse HTML content string into clean paragraph lines
            const $ = cheerio.load(chapterData.content);
            const paragraphs = [];

            $('p').each((_, el) => {
              const text = $(el).text().trim();
              if (text && text !== '&nbsp;') {
                paragraphs.push(text);
              }
            });

            // If no <p> tags, split by newline
            if (paragraphs.length === 0) {
              const rawText = $.text();
              rawText.split('\n').forEach(line => {
                const trimmed = line.trim();
                if (trimmed) paragraphs.push(trimmed);
              });
            }

            // Build previous / next links
            const prevUrl = currentChuongNum > 1 ? `${origin}/truyen/${storySlug}?chuong=${currentChuongNum - 1}` : null;
            const nextUrl = currentChuongNum < totalChapters ? `${origin}/truyen/${storySlug}?chuong=${currentChuongNum + 1}` : null;

            return res.json({
              success: true,
              url: targetUrl,
              storySlug,
              novelTitle: storyData.title || 'Đọc Truyện',
              chapterTitle: chapterData.title ? `Chương ${chapterData.order}: ${chapterData.title}` : `Chương ${currentChuongNum}`,
              currentChapter: currentChuongNum,
              totalChapters: totalChapters,
              prevUrl,
              nextUrl,
              chapterList,
              paragraphs,
              description: storyData.description || '',
            });
          }
        }
      } catch (apiErr) {
        console.warn('[API Fallback Warning]: Direct API fetch failed, falling back to HTML Scraping:', apiErr.message);
      }
    }

    // Generic HTML Scraper Fallback
    const response = await axios.get(targetUrl, { headers: HEADERS, timeout: 15000 });
    const $ = cheerio.load(response.data);

    let novelTitle = $('meta[property="og:title"]').attr('content') || $('title').text() || 'Đọc Truyện';
    novelTitle = novelTitle.replace(/ - Đọc truyện online miễn phí/g, '').trim();

    let paragraphs = [];
    $('p').each((_, el) => {
      const text = $(el).text().trim();
      if (text.length > 10 && !text.includes('©') && !text.includes('Bạch Nguyệt Quang')) {
        paragraphs.push(text);
      }
    });

    const prevUrl = currentChuongNum > 1 ? `${origin}${pathname}?chuong=${currentChuongNum - 1}` : null;
    const nextUrl = `${origin}${pathname}?chuong=${currentChuongNum + 1}`;

    const fallbackList = [];
    for (let i = 1; i <= 20; i++) {
      fallbackList.push({ order: i, title: `Chương ${i}`, url: `${origin}${pathname}?chuong=${i}` });
    }

    return res.json({
      success: true,
      url: targetUrl,
      storySlug,
      novelTitle,
      chapterTitle: `Chương ${currentChuongNum}`,
      currentChapter: currentChuongNum,
      totalChapters: 20,
      prevUrl,
      nextUrl,
      chapterList: fallbackList,
      paragraphs,
    });

  } catch (error) {
    console.error('[Scraper Error]:', error.message);
    return res.status(500).json({
      success: false,
      error: `Không thể kết nối hoặc tải nội dung: ${error.message}`,
    });
  }
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`[Clean Novel Proxy] Server running on http://localhost:${PORT}`);
});
