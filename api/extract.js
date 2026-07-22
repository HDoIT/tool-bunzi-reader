import axios from 'axios';
import * as cheerio from 'cheerio';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'vi,en-US;q=0.9,en;q=0.8',
};

function buildChapterUrl(url, targetChapterNum) {
  if (url.match(/([?&]chuong[=-])\d+/i)) {
    return url.replace(/([?&]chuong[=-])\d+/i, `$1${targetChapterNum}`);
  }
  if (url.match(/(\/chuong[_\-])\d+/i)) {
    return url.replace(/(\/chuong[_\-])\d+/i, `$1${targetChapterNum}`);
  }
  if (url.match(/(\/chuong)\d+/i)) {
    return url.replace(/(\/chuong)\d+/i, `$1${targetChapterNum}`);
  }
  const parsed = new URL(url);
  parsed.searchParams.set('chuong', targetChapterNum);
  return parsed.toString();
}

function extractChapterNumber(url) {
  const match = url.match(/chuong[_\-=](\d+)/i) || url.match(/chuong(\d+)/i);
  return match ? parseInt(match[1], 10) : 1;
}

export default async function handler(req, res) {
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
    const pathname = parsedUrl.pathname;

    const slugMatch = pathname.match(/\/truyen\/([^\/]+)/i);
    const storySlug = slugMatch ? slugMatch[1] : null;
    const currentChuongNum = extractChapterNumber(targetUrl);

    // 1. Specialized API extraction for bachnguyetquang.online
    if (storySlug && origin.includes('bachnguyetquang.online')) {
      try {
        const storyApiUrl = `${origin}/api/story/${storySlug}?slug=${storySlug}`;
        const storyRes = await axios.get(storyApiUrl, { headers: HEADERS });
        const storyData = storyRes.data?.data || storyRes.data;

        if (storyData && storyData.id) {
          const storyId = storyData.id;
          const totalChapters = storyData.chapter_count || 1;

          const chapterApiUrl = `${origin}/api/chapter/xxx?story_id=${storyId}&order=${currentChuongNum}`;
          const chapterRes = await axios.get(chapterApiUrl, { headers: HEADERS });
          const chapterData = chapterRes.data;

          let chapterList = [];
          for (let i = 1; i <= totalChapters; i++) {
            chapterList.push({
              order: i,
              title: `Chương ${i}`,
              url: buildChapterUrl(targetUrl, i)
            });
          }

          if (chapterData && chapterData.content) {
            const $ = cheerio.load(chapterData.content);
            const paragraphs = [];

            $('p').each((_, el) => {
              const text = $(el).text().trim();
              if (text && text !== '&nbsp;') {
                paragraphs.push(text);
              }
            });

            if (paragraphs.length === 0) {
              const rawText = $.text();
              rawText.split('\n').forEach(line => {
                const trimmed = line.trim();
                if (trimmed) paragraphs.push(trimmed);
              });
            }

            const prevUrl = currentChuongNum > 1 ? buildChapterUrl(targetUrl, currentChuongNum - 1) : null;
            const nextUrl = currentChuongNum < totalChapters ? buildChapterUrl(targetUrl, currentChuongNum + 1) : null;

            return res.status(200).json({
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
        console.warn('[Vercel Serverless Warning]: API fetch failed, fallback to Universal Scraper:', apiErr.message);
      }
    }

    // 2. Universal Scraper (Supports comong.site, truyenfull, metruyenchu, etc.)
    const response = await axios.get(targetUrl, { headers: HEADERS, timeout: 15000 });
    const $ = cheerio.load(response.data);

    let novelTitle = $('.chapter-wrapper h1').first().text().trim() ||
                     $('.book-title').text().trim() ||
                     $('h1').first().text().trim() ||
                     $('meta[property="og:title"]').attr('content') ||
                     $('title').text().trim();

    novelTitle = novelTitle.replace(/ - Đọc truyện online miễn phí/g, '').replace(/ - Cổ Mộng/g, '').trim();

    let chapterTitle = $('.chapter-wrapper p.text-center').first().text().trim() ||
                       $('.chapter-title').text().trim() ||
                       $('.title-chap').text().trim() ||
                       `Chương ${currentChuongNum}`;

    let prevUrl = $('.chapter-prev').attr('href') ||
                  $('a:contains("Chương trước")').attr('href') ||
                  $('a:contains("Chương Trước")').attr('href') ||
                  $('a.prev-chap').attr('href') || null;

    let nextUrl = $('.chapter-next').attr('href') ||
                  $('a:contains("Chương tiếp")').attr('href') ||
                  $('a:contains("Chương Tiếp")').attr('href') ||
                  $('a:contains("Chương sau")').attr('href') ||
                  $('a:contains("Chương Sau")').attr('href') ||
                  $('a.next-chap').attr('href') || null;

    if (prevUrl && !prevUrl.startsWith('http')) {
      prevUrl = new URL(prevUrl, origin).href;
    }
    if (nextUrl && !nextUrl.startsWith('http')) {
      nextUrl = new URL(nextUrl, origin).href;
    }

    if (!prevUrl && currentChuongNum > 1) {
      prevUrl = buildChapterUrl(targetUrl, currentChuongNum - 1);
    }
    if (!nextUrl) {
      nextUrl = buildChapterUrl(targetUrl, currentChuongNum + 1);
    }

    const contentSelectors = [
      '.chapter-content',
      '#chapter-c',
      '.content-chap',
      '.box-chap',
      '#content',
      '.reading-content',
      '.chapter-body',
      'article'
    ];

    let paragraphs = [];
    for (const selector of contentSelectors) {
      if ($(selector).length > 0) {
        $(selector).find('p').each((_, el) => {
          const text = $(el).text().trim();
          if (text && text !== '&nbsp;') paragraphs.push(text);
        });
        if (paragraphs.length === 0) {
          const rawText = $(selector).text();
          paragraphs = rawText.split('\n').map(p => p.trim()).filter(Boolean);
        }
        if (paragraphs.length > 0) break;
      }
    }

    if (paragraphs.length === 0) {
      $('p').each((_, el) => {
        const text = $(el).text().trim();
        if (text.length > 15 && !text.includes('©') && !text.includes('Cổ Mộng')) {
          paragraphs.push(text);
        }
      });
    }

    paragraphs = paragraphs.filter((item, index, self) => self.indexOf(item) === index);

    const fallbackList = [];
    const maxChapters = Math.max(currentChuongNum + 15, 30);
    for (let i = 1; i <= maxChapters; i++) {
      fallbackList.push({
        order: i,
        title: `Chương ${i}`,
        url: buildChapterUrl(targetUrl, i)
      });
    }

    return res.status(200).json({
      success: true,
      url: targetUrl,
      storySlug,
      novelTitle,
      chapterTitle,
      currentChapter: currentChuongNum,
      totalChapters: maxChapters,
      prevUrl,
      nextUrl,
      chapterList: fallbackList,
      paragraphs,
    });

  } catch (error) {
    console.error('[Vercel Function Error]:', error.message);
    return res.status(500).json({
      success: false,
      error: `Không thể kết nối hoặc tải nội dung: ${error.message}`,
    });
  }
}
