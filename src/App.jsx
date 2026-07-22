import React, { useState, useEffect } from 'react';
import { 
  BookOpen, 
  ChevronLeft, 
  ChevronRight, 
  Moon, 
  Sun, 
  Coffee, 
  Minus, 
  Plus, 
  List,
  Sparkles,
  History,
  AlertCircle
} from 'lucide-react';

const DEFAULT_SAMPLE_URL = 'https://bachnguyetquang.online/truyen/cuu-thien-tue?chuong=1';

export default function App() {
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [chapterData, setChapterData] = useState(null);
  
  // Customization states
  const [theme, setTheme] = useState('dark'); // 'dark' | 'sepia' | 'light'
  const [fontSize, setFontSize] = useState(19);
  const [fontFamily, setFontFamily] = useState('Merriweather');
  const [recentHistory, setRecentHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  // Load saved preferences & history on startup
  useEffect(() => {
    const savedTheme = localStorage.getItem('novel_theme') || 'dark';
    const savedFontSize = parseInt(localStorage.getItem('novel_fontSize'), 10) || 19;
    const savedFont = localStorage.getItem('novel_fontFamily') || 'Merriweather';
    const savedHistory = JSON.parse(localStorage.getItem('novel_history') || '[]');

    setTheme(savedTheme);
    setFontSize(savedFontSize);
    setFontFamily(savedFont);
    setRecentHistory(savedHistory);

    // Auto-load last read URL if available, otherwise sample URL
    const initialUrl = savedHistory.length > 0 ? savedHistory[0].url : DEFAULT_SAMPLE_URL;
    setUrlInput(initialUrl);
    fetchChapter(initialUrl);
  }, []);

  // Sync theme attribute to <html> tag
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('novel_theme', theme);
  }, [theme]);

  // Sync font size
  useEffect(() => {
    document.documentElement.style.setProperty('--font-size', `${fontSize}px`);
    localStorage.setItem('novel_fontSize', fontSize.toString());
  }, [fontSize]);

  // Sync font family
  useEffect(() => {
    const fontMap = {
      'Merriweather': "'Merriweather', serif",
      'Inter': "'Inter', sans-serif",
      'Quicksand': "'Quicksand', sans-serif",
      'Roboto Mono': "'Roboto Mono', monospace"
    };
    document.documentElement.style.setProperty('--font-family', fontMap[fontFamily] || "'Merriweather', serif");
    localStorage.setItem('novel_fontFamily', fontFamily);
  }, [fontFamily]);

  const saveToHistory = (url, novelTitle, chapterTitle) => {
    const newItem = { url, novelTitle, chapterTitle, timestamp: Date.now() };
    const updated = [newItem, ...recentHistory.filter(item => item.url !== url)].slice(0, 10);
    setRecentHistory(updated);
    localStorage.setItem('novel_history', JSON.stringify(updated));
  };

  const fetchChapter = async (targetUrl) => {
    // If input is empty, fallback to default sample link
    let urlToFetch = targetUrl ? targetUrl.trim() : '';
    if (!urlToFetch) {
      urlToFetch = DEFAULT_SAMPLE_URL;
      setUrlInput(DEFAULT_SAMPLE_URL);
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`/api/extract?url=${encodeURIComponent(urlToFetch)}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || 'Không thể lấy dữ liệu chương');
      }

      setChapterData(data);
      saveToHistory(urlToFetch, data.novelTitle, data.chapterTitle);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      setError(err.message || 'Đã có lỗi xảy ra khi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchChapter(urlInput);
  };

  const handleNavigate = (newUrl) => {
    if (newUrl) {
      setUrlInput(newUrl);
      fetchChapter(newUrl);
    }
  };

  return (
    <div className="app-container">
      {/* Top Header & Search Bar */}
      <header className="app-header">
        <div className="header-content">
          <div className="logo-section" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <BookOpen className="w-6 h-6" />
            <span>bunzireader</span>
            <span className="logo-badge">No-Ads</span>
          </div>

          <form onSubmit={handleSubmit} className="input-section">
            <input
              type="text"
              className="url-input"
              placeholder="Dán link truyện... (Để trống và bấm 'Đọc Sạch' sẽ mở truyện mẫu)"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={loading}>
              <Sparkles className="w-4 h-4" />
              <span>Đọc Sạch</span>
            </button>
          </form>

          {/* Reading Customization Bar */}
          <div className="settings-bar">
            {/* Recent History Button */}
            <button 
              className={`icon-btn ${showHistory ? 'active' : ''}`}
              title="Lịch sử đọc truyện"
              onClick={() => setShowHistory(prev => !prev)}
            >
              <History className="w-4 h-4" />
            </button>

            <span style={{ width: 1, height: 16, background: 'var(--border-color)', margin: '0 4px' }} />

            {/* Theme selector */}
            <button 
              className={`icon-btn ${theme === 'dark' ? 'active' : ''}`}
              title="Giao diện Tối"
              onClick={() => setTheme('dark')}
            >
              <Moon className="w-4 h-4" />
            </button>
            <button 
              className={`icon-btn ${theme === 'sepia' ? 'active' : ''}`}
              title="Giao diện Sepia (Vàng dịu)"
              onClick={() => setTheme('sepia')}
            >
              <Coffee className="w-4 h-4" />
            </button>
            <button 
              className={`icon-btn ${theme === 'light' ? 'active' : ''}`}
              title="Giao diện Sáng"
              onClick={() => setTheme('light')}
            >
              <Sun className="w-4 h-4" />
            </button>

            <span style={{ width: 1, height: 16, background: 'var(--border-color)', margin: '0 4px' }} />

            {/* Font size control */}
            <button 
              className="icon-btn" 
              title="Giảm cỡ chữ" 
              onClick={() => setFontSize(prev => Math.max(14, prev - 1))}
            >
              <Minus className="w-4 h-4" />
            </button>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, minWidth: 24, textAlign: 'center' }}>
              {fontSize}
            </span>
            <button 
              className="icon-btn" 
              title="Tăng cỡ chữ" 
              onClick={() => setFontSize(prev => Math.min(32, prev + 1))}
            >
              <Plus className="w-4 h-4" />
            </button>

            <span style={{ width: 1, height: 16, background: 'var(--border-color)', margin: '0 4px' }} />

            {/* Font Family selector */}
            <select
              value={fontFamily}
              onChange={(e) => setFontFamily(e.target.value)}
              style={{
                background: 'transparent',
                color: 'var(--text-main)',
                border: 'none',
                fontSize: '0.85rem',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              <option value="Merriweather">Có chân (Merriweather)</option>
              <option value="Inter">Không chân (Inter)</option>
              <option value="Quicksand">Tròn trịa (Quicksand)</option>
            </select>
          </div>
        </div>
      </header>

      {/* History Dropdown Menu */}
      {showHistory && (
        <div style={{
          background: 'var(--panel-bg)',
          borderBottom: '1px solid var(--border-color)',
          padding: '12px 24px',
          maxWidth: 1200,
          margin: '0 auto',
          width: '100%',
        }}>
          <h3 style={{ fontSize: '0.9rem', marginBottom: 8, color: 'var(--accent-color)' }}>
            Lịch Sử Truyện Đã Đọc Dở:
          </h3>
          {recentHistory.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Chưa có lịch sử đọc nào.</p>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {recentHistory.map((item, idx) => (
                <button
                  key={idx}
                  className="sample-link-btn"
                  onClick={() => {
                    setUrlInput(item.url);
                    fetchChapter(item.url);
                    setShowHistory(false);
                  }}
                >
                  {item.novelTitle} - {item.chapterTitle}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      <main className="reader-container">
        {loading && <div className="spinner" />}

        {error && (
          <div className="welcome-card" style={{ borderColor: '#ef4444' }}>
            <AlertCircle className="w-12 h-12" style={{ color: '#ef4444', margin: '0 auto 16px' }} />
            <h2 className="welcome-title" style={{ color: '#ef4444' }}>Lỗi Tải Truyện</h2>
            <p className="welcome-desc">{error}</p>
            <button 
              className="btn-primary" 
              style={{ margin: '0 auto' }} 
              onClick={() => fetchChapter(urlInput)}
            >
              Thử lại
            </button>
          </div>
        )}

        {!loading && !error && chapterData && (
          <div>
            <div className="chapter-header">
              <div className="novel-title">{chapterData.novelTitle}</div>
              <h1 className="chapter-title">{chapterData.chapterTitle || 'Nội Dung Chương'}</h1>
              {chapterData.totalChapters && (
                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 6 }}>
                  Tổng số: {chapterData.totalChapters} chương
                </div>
              )}
            </div>

            <article className="novel-content">
              {chapterData.paragraphs.length > 0 ? (
                chapterData.paragraphs.map((paragraph, index) => (
                  <p key={index} className="novel-paragraph">
                    {paragraph}
                  </p>
                ))
              ) : (
                <p className="novel-paragraph" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                  Không tìm thấy văn bản chương. Có thể trang web cần đăng nhập hoặc yêu cầu xác minh.
                </p>
              )}
            </article>
          </div>
        )}
      </main>

      {/* Floating Bottom Navigation Toolbar */}
      {chapterData && !loading && (
        <div className="nav-toolbar">
          <button 
            className="nav-btn" 
            disabled={!chapterData.prevUrl}
            onClick={() => handleNavigate(chapterData.prevUrl)}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Chương Trước</span>
          </button>

          {/* Chapter Selector Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <List className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
            <select
              value={chapterData.currentChapter || 1}
              onChange={(e) => {
                const selectedOrder = parseInt(e.target.value, 10);
                if (chapterData.chapterList && chapterData.chapterList.length > 0) {
                  const targetCh = chapterData.chapterList.find(c => c.order === selectedOrder);
                  if (targetCh) handleNavigate(targetCh.url);
                } else if (chapterData.storySlug) {
                  handleNavigate(`https://bachnguyetquang.online/truyen/${chapterData.storySlug}?chuong=${selectedOrder}`);
                }
              }}
              style={{
                background: 'rgba(0,0,0,0.2)',
                color: 'var(--text-main)',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '4px 10px',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: 'pointer',
                outline: 'none'
              }}
            >
              {chapterData.chapterList && chapterData.chapterList.length > 0 ? (
                chapterData.chapterList.map(ch => (
                  <option key={ch.order} value={ch.order} style={{ background: '#1e293b', color: '#fff' }}>
                    {ch.title}
                  </option>
                ))
              ) : (
                Array.from({ length: chapterData.totalChapters || 10 }, (_, i) => i + 1).map(num => (
                  <option key={num} value={num} style={{ background: '#1e293b', color: '#fff' }}>
                    Chương {num}
                  </option>
                ))
              )}
            </select>
          </div>

          <button 
            className="nav-btn" 
            disabled={!chapterData.nextUrl}
            onClick={() => handleNavigate(chapterData.nextUrl)}
          >
            <span>Chương Sau</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
