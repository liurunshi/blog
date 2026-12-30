import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { marked } = require('marked');
const hljs = require('highlight.js');
const hfm = require('hexo-front-matter');

const ROOT = process.cwd();
const SOURCE_DIR = path.join(ROOT, 'source');
const POSTS_DIR = path.join(SOURCE_DIR, '_posts');
const PUBLIC_DIR = path.join(ROOT, 'public');
const STATIC_DIR = path.join(ROOT, 'site', 'static');

const SITE = {
  title: 'LIURUNSHI',
  subtitle: '我没有特别聪明 · 我只是充满好奇',
  description: '记录生活的点滴与感悟，分享系统工程、自动化、AI 与开发实践。',
  url: 'https://liurunshi.github.io',
  author: 'LIURUNSHI',
  avatar: '/assets/placeholder/avatar.jpeg',
  email: 'liurunshi6@gmail.com',
  telegram: 'https://t.me/liurunshi',
  github: 'https://github.com/liurunshi',
  repo: 'https://github.com/liurunshi/blog',
  giscus: {
    repo: 'liurunshi/blog-comment',
    repoId: 'R_kgDOMlCACA',
    category: 'General',
    categoryId: 'DIC_kwDOMlCACM4ChweK',
  },
};

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(html = '') {
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function toArray(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  return [String(val).trim()].filter(Boolean);
}

function formatDate(input) {
  const d = input ? new Date(input) : new Date();
  if (Number.isNaN(d.getTime())) return '2024-08-17';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function slugifyHeading(text = '') {
  return stripHtml(text)
    .toLowerCase()
    .trim()
    .replace(/[\s]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

function estimateReadingTime(text = '') {
  const cn = (text.match(/[\u4e00-\u9fa5]/g) || []).length;
  const en = (text.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[a-zA-Z0-9_]+/g) || []).length;
  const words = cn + en;
  const minutes = Math.max(1, Math.round(cn / 320 + en / 200));
  return { words, minutes };
}

function preprocessHexoTags(md = '') {
  let out = md;

  // {% quot Title %}
  out = out.replace(/\{%\s*quot\s+([^%]+?)\s*%\}/g, (_, title) => `\n## ${title.trim()}\n`);

  // {% poetry Title author:X footer:Y %} ... {% endpoetry %}
  out = out.replace(/\{%\s*poetry\s+([^%]+?)\s*%\}([\s\S]*?)\{%\s*endpoetry\s*%\}/g, (_, meta, body) => {
    const titleMatch = meta.match(/^([^\s]+)/);
    const authorMatch = meta.match(/author:([^\s]+)/);
    const footerMatch = meta.match(/footer:([^\s]+)/);
    const title = titleMatch ? titleMatch[1] : '';
    const author = authorMatch ? authorMatch[1] : '';
    const footer = footerMatch ? footerMatch[1] : '';
    const rendered = marked.parse(body.trim());
    return `<div class="cyber-poetry">${title ? `<div class="cyber-poetry-title">${esc(title)}</div>` : ''}${(author || footer) ? `<div class="cyber-poetry-meta">${esc([author, footer].filter(Boolean).join(' · '))}</div>` : ''}${rendered}</div>`;
  });

  // {% gallery %} ... {% endgallery %}
  out = out.replace(/\{%\s*gallery[^%]*%\}([\s\S]*?)\{%\s*endgallery\s*%\}/g, (_, body) => {
    const imgs = [...body.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)]
      .map((m) => `<img src="${esc(m[2])}" alt="${esc(m[1])}" loading="lazy">`)
      .join('\n');
    return `<div class="cyber-gallery">${imgs}</div>`;
  });

  // {% note ... %}
  out = out.replace(/\{%\s*note\s+(?:color:\w+\s+)?([^%]+?)\s*%\}/g, (_, text) => {
    return `\n<div class="cyber-note">${text.trim()}</div>\n`;
  });

  // Strip any leftover unmatched hexo block tags gently
  out = out.replace(/\{%[\s\S]*?%\}/g, '');

  return out;
}

function assetExists(webPath) {
  if (!webPath) return false;
  if (/^https?:\/\//i.test(webPath)) return true;
  const rel = webPath.replace(/^\/+/, '');
  return fs.existsSync(path.join(SOURCE_DIR, rel));
}

function renderMarkdown(md) {
  const toc = [];
  const usedIds = new Map();

  const renderer = new marked.Renderer();
  renderer.heading = (text, level, raw) => {
    const plain = stripHtml(text);
    let id = slugifyHeading(raw || plain);
    const count = usedIds.get(id) || 0;
    usedIds.set(id, count + 1);
    if (count > 0) id = `${id}-${count}`;
    if (level === 2 || level === 3) {
      toc.push({ id, text: plain, level });
    }
    return `<h${level} id="${id}">${text}</h${level}>\n`;
  };

  renderer.code = (code, info) => {
    const lang = (info || '').trim().split(/\s+/)[0] || 'text';
    let highlighted;
    if (lang && hljs.getLanguage(lang)) {
      highlighted = hljs.highlight(code, { language: lang }).value;
    } else {
      highlighted = hljs.highlightAuto(code).value;
    }
    return `<div class="code-block">
      <div class="code-head">
        <span class="code-lang">${esc(lang)}</span>
        <button class="copy-btn" type="button">COPY</button>
      </div>
      <pre><code class="hljs language-${esc(lang)}">${highlighted}</code></pre>
    </div>\n`;
  };

  const processed = preprocessHexoTags(md);
  const html = marked.parse(processed, {
    renderer,
    gfm: true,
    breaks: false,
  });

  return { html, toc };
}

function layout({ title, description = SITE.description, active = 'home', body, extraHead = '' }) {
  const fullTitle = title ? `${title} · ${SITE.title}` : `${SITE.title} // Cyber Tech Blog`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(fullTitle)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="${esc(SITE.author)}">
  <meta property="og:title" content="${esc(fullTitle)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <link rel="icon" type="image/png" sizes="32x32" href="/assets/placeholder/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/assets/placeholder/favicon-16x16.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/placeholder/apple-touch-icon.png">
  <link rel="alternate" type="application/atom+xml" title="${esc(SITE.title)}" href="/atom.xml">
  <link rel="stylesheet" href="/css/lxgwwenkaiscreen.css">
  <link rel="stylesheet" href="/style.css">
  ${extraHead}
</head>
<body>
  <canvas id="bg-canvas" aria-hidden="true"></canvas>
  <div class="cyber-grid" aria-hidden="true"></div>
  <div class="cyber-glow" aria-hidden="true"></div>
  <div class="scanlines" aria-hidden="true"></div>
  <div class="read-progress" aria-hidden="true"></div>

  <header class="navbar">
    <div class="container nav-inner">
      <a class="brand" href="/">
        <span class="brand-mark"><img src="${SITE.avatar}" alt="${esc(SITE.title)}"></span>
        <span class="brand-text">LIURUNSHI<span>.DEV</span></span>
      </a>

      <nav class="nav-links" id="nav-links" aria-label="Primary">
        <a class="nav-link ${active === 'home' ? 'active' : ''}" href="/">首页</a>
        <a class="nav-link ${active === 'posts' ? 'active' : ''}" href="/posts/">归档</a>
        <a class="nav-link ${active === 'tags' ? 'active' : ''}" href="/tags/">标签</a>
        <a class="nav-link ${active === 'about' ? 'active' : ''}" href="/about/">关于</a>
      </nav>

      <div class="nav-actions">
        <button class="cmd-btn" id="cmd-open" type="button" title="搜索文章 (Cmd+K)">
          <span>⌕</span>
          <span class="label">Search</span>
          <kbd>⌘K</kbd>
        </button>
        <button class="theme-btn" id="theme-toggle" type="button" title="切换霓虹主题色">
          <span class="theme-dot"></span>
        </button>
        <button class="menu-toggle" id="menu-toggle" type="button" aria-label="菜单">☰</button>
      </div>
    </div>
  </header>

  <main>
    ${body}
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <div>© ${new Date().getFullYear()} ${esc(SITE.title)} · Powered by Markdown + Custom Cyber Engine</div>
      <div style="display:flex;gap:16px;">
        <a href="/atom.xml">RSS</a>
        <a href="/sitemap.xml">Sitemap</a>
        <a href="${SITE.github}" target="_blank" rel="noopener">GitHub</a>
        <a href="${SITE.telegram}" target="_blank" rel="noopener">Telegram</a>
      </div>
    </div>
  </footer>

  <!-- Command Palette -->
  <div class="cmd-modal" id="cmd-modal" role="dialog" aria-modal="true" aria-label="快速搜索">
    <div class="cmd-dialog">
      <div class="cmd-input-wrap">
        <span style="color:var(--accent);font-family:var(--font-mono);">❯</span>
        <input class="cmd-input" id="cmd-input" type="text" placeholder="搜索文章标题、标签、分类..." autocomplete="off">
        <span style="font-family:var(--font-mono);font-size:0.72rem;color:var(--text-dim);">ESC</span>
      </div>
      <div class="cmd-results" id="cmd-results"></div>
    </div>
  </div>

  <!-- Lightbox -->
  <div class="lightbox" id="lightbox" aria-hidden="true">
    <img src="" alt="预览图片">
  </div>

  <script src="/app.js" defer></script>
</body>
</html>`;
}

function renderPostCard(post) {
  const cover = assetExists(post.cover)
    ? `<img src="${esc(post.cover)}" alt="${esc(post.title)}" loading="lazy">`
    : `<div class="cover-fallback">&lt;/${esc((post.categories[0] || post.tags[0] || 'LOG').toUpperCase())}&gt;</div>`;

  const catBadges = post.categories.slice(0, 2)
    .map((c) => `<span class="cat-badge">${esc(c)}</span>`).join('');
  const tagChips = post.tags.slice(0, 3)
    .map((t) => `<span class="tag-chip">#${esc(t)}</span>`).join('');

  return `
  <a class="post-card reveal" href="${post.url}" data-categories="${esc(post.categories.join(','))}">
    <div class="post-card-cover">${cover}</div>
    <div class="post-card-body">
      <div class="post-meta">
        <span>${post.date}</span>
        <span>· ${post.reading.minutes} min</span>
        ${catBadges}
      </div>
      <h3 class="post-card-title">${esc(post.title)}</h3>
      <p class="post-card-excerpt">${esc(post.excerpt)}</p>
      <div class="post-card-foot">
        <div class="tag-row">${tagChips}</div>
        <span class="read-arrow">READ →</span>
      </div>
    </div>
  </a>`;
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(s, d);
    } else {
      const sStat = fs.statSync(s);
      if (fs.existsSync(d)) {
        const dStat = fs.statSync(d);
        if (dStat.size === sStat.size && Math.abs(dStat.mtimeMs - sStat.mtimeMs) < 1000) {
          continue;
        }
        fs.rmSync(d, { force: true });
      }
      fs.copyFileSync(s, d);
      fs.chmodSync(d, 0o644);
    }
  }
}

function cleanDirContents(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of fs.readdirSync(dir)) {
    fs.rmSync(path.join(dir, entry), { recursive: true, force: true });
  }
}

function writePage(relPath, content) {
  const full = path.join(PUBLIC_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
}

function loadPosts() {
  if (!fs.existsSync(POSTS_DIR)) return [];
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.md'));

  const posts = files.map((file) => {
    const raw = fs.readFileSync(path.join(POSTS_DIR, file), 'utf8');
    const parsed = hfm.parse(raw);
    const content = parsed._content || '';
    const slug = file.replace(/\.md$/i, '');
    const { html, toc } = renderMarkdown(content);
    const plain = stripHtml(html);
    const description = parsed.description ? String(parsed.description).trim() : '';
    const excerpt = description || plain.slice(0, 140) + (plain.length > 140 ? '…' : '');
    const dateObj = parsed.date ? new Date(parsed.date) : fs.statSync(path.join(POSTS_DIR, file)).mtime;
    const timestamp = Number.isNaN(dateObj.getTime()) ? 0 : dateObj.getTime();

    return {
      slug,
      url: `/${slug}/`,
      title: parsed.title || slug,
      date: formatDate(dateObj),
      timestamp,
      categories: toArray(parsed.categories),
      tags: toArray(parsed.tags),
      cover: parsed.cover || '',
      banner: parsed.banner || parsed.cover || '',
      description,
      excerpt,
      html,
      toc,
      reading: estimateReadingTime(plain),
    };
  });

  return posts.sort((a, b) => b.timestamp - a.timestamp);
}

function build() {
  const t0 = Date.now();
  const isFullClean = !process.argv.includes('--incremental');
  if (isFullClean) {
    cleanDirContents(PUBLIC_DIR);
  } else {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }

  // Copy static assets
  copyDir(STATIC_DIR, PUBLIC_DIR);
  copyDir(path.join(SOURCE_DIR, 'assets'), path.join(PUBLIC_DIR, 'assets'));
  copyDir(path.join(SOURCE_DIR, 'images'), path.join(PUBLIC_DIR, 'images'));
  copyDir(path.join(SOURCE_DIR, 'fonts'), path.join(PUBLIC_DIR, 'fonts'));
  const fontCssSrc = path.join(SOURCE_DIR, 'css', 'lxgwwenkaiscreen.css');
  if (fs.existsSync(fontCssSrc)) {
    fs.mkdirSync(path.join(PUBLIC_DIR, 'css'), { recursive: true });
    fs.copyFileSync(fontCssSrc, path.join(PUBLIC_DIR, 'css', 'lxgwwenkaiscreen.css'));
  }

  const posts = loadPosts();
  const catMap = new Map();
  const tagMap = new Map();
  posts.forEach((p) => {
    p.categories.forEach((c) => catMap.set(c, (catMap.get(c) || 0) + 1));
    p.tags.forEach((t) => tagMap.set(t, (tagMap.get(t) || 0) + 1));
  });

  const categories = [...catMap.entries()].sort((a, b) => b[1] - a[1]);
  const tags = [...tagMap.entries()].sort((a, b) => b[1] - a[1]);

  /* ---------------- 1. Home Page ---------------- */
  const filterPills = [
    `<button class="filter-pill active" data-filter="all" type="button">ALL (${posts.length})</button>`,
    ...categories.map(([c, n]) => `<button class="filter-pill" data-filter="${esc(c)}" type="button">${esc(c)} (${n})</button>`),
  ].join('\n');

  const tickerItems = ['MARKDOWN POWERED', 'SYSTEM ENGINEERING', 'DOCKER & LINUX', 'AI AUTOMATION', 'CYBER INTERFACE', 'ZERO BLOAT', 'INSTANT SEARCH ⌘K'];
  const tickerHtml = [...tickerItems, ...tickerItems].map((t) => `<span>${t}</span>`).join('');

  const homeBody = `
  <section class="container hero">
    <div>
      <div class="hero-eyebrow">
        <span class="hud-pill"><span class="pulse-dot"></span> SYSTEM ONLINE</span>
        <span class="hud-pill" id="hud-clock">--:--:-- CST</span>
      </div>
      <h1 class="hero-title">
        <span class="gradient" data-decode="LIURUNSHI">LIURUNSHI</span><br>
        <span style="font-size:0.56em;font-weight:700;color:var(--text);">数字实验室 &amp; 笔记终端</span>
      </h1>
      <p class="hero-sub">${esc(SITE.subtitle)}。这里记录技术探索、系统折腾、AI 工作流与生活碎片——只需要写下 Markdown，其余交给我。</p>
      <div class="hero-cta">
        <a class="btn btn-primary" href="#posts">浏览文章 ↓</a>
        <a class="btn btn-ghost" href="/about/">关于节点 →</a>
      </div>
      <div class="hero-metrics">
        <div class="metric-box">
          <div class="metric-val">${posts.length}</div>
          <div class="metric-label">Posts</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${tags.length}</div>
          <div class="metric-label">Tags</div>
        </div>
        <div class="metric-box">
          <div class="metric-val">${categories.length}</div>
          <div class="metric-label">Topics</div>
        </div>
      </div>
    </div>

    <div class="terminal-card reveal">
      <div class="terminal-head">
        <div class="term-dots"><i></i><i></i><i></i></div>
        <span class="term-title">liurunshi@blog: ~/posts</span>
      </div>
      <div class="terminal-body" id="term-body">
        <div class="term-line"><span class="term-ok">✔ Boot sequence complete.</span> Loaded ${posts.length} markdown logs.</div>
        <div class="term-line"><span class="term-muted">Tip: 输入</span> <span class="term-ok">help</span> <span class="term-muted">体验交互命令，或按</span> <span class="term-ok">⌘K</span> <span class="term-muted">全局搜索。</span></div>
        <div class="term-line" style="margin-top:10px;"><span class="term-prompt">root@liurunshi:~$</span> ls -t | head -n 3</div>
        ${posts.slice(0, 3).map((p, i) => `<div class="term-line"><span class="term-muted">[${i + 1}]</span> <a class="term-link" href="${p.url}">${esc(p.title)}</a></div>`).join('\n')}
      </div>
      <div class="term-input-row">
        <span class="term-prompt">❯</span>
        <input class="term-input" id="term-input" type="text" placeholder="试试输入 help / ls / tags / theme violet" autocomplete="off">
      </div>
    </div>
  </section>

  <div class="ticker" aria-hidden="true">
    <div class="ticker-track">${tickerHtml}</div>
  </div>

  <section class="container" id="posts" style="padding-bottom:24px;">
    <div class="section-head">
      <div>
        <div class="section-kicker">// TRANSMISSIONS</div>
        <h2 class="section-title">最新日志</h2>
      </div>
      <a class="back-link" href="/posts/" style="margin:0;">查看全部归档 →</a>
    </div>

    <div class="filter-bar">${filterPills}</div>

    <div class="posts-grid">
      ${posts.map(renderPostCard).join('\n')}
    </div>
  </section>`;

  writePage('index.html', layout({ active: 'home', body: homeBody }));

  /* ---------------- 2. Individual Post Pages ---------------- */
  posts.forEach((post, idx) => {
    const prev = posts[idx + 1] || null;
    const next = posts[idx - 1] || null;
    const hasBanner = assetExists(post.banner);

    const tocHtml = post.toc.length
      ? `<aside class="toc-panel">
          <div class="toc-title">// ON THIS PAGE</div>
          <ul class="toc-list">
            ${post.toc.map((h) => `<li><a class="lvl-${h.level}" href="#${h.id}">${esc(h.text)}</a></li>`).join('\n')}
          </ul>
        </aside>`
      : `<aside class="toc-panel">
          <div class="toc-title">// FILE INFO</div>
          <div style="font-family:var(--font-mono);font-size:0.78rem;color:var(--text-muted);line-height:1.9;">
            <div>DATE: ${post.date}</div>
            <div>WORDS: ${post.reading.words}</div>
            <div>READ: ~${post.reading.minutes} min</div>
            <div>FILE: ${esc(post.slug)}.md</div>
          </div>
        </aside>`;

    const body = `
    <div class="container article-layout">
      <article class="article-main">
        <div class="article-hero reveal">
          <a class="back-link" href="/">← 返回首页</a>
          <h1 class="article-title">${esc(post.title)}</h1>
          <div class="post-meta" style="margin-bottom:0;">
            <span>${post.date}</span>
            <span>· ${post.reading.words} 字</span>
            <span>· 约 ${post.reading.minutes} 分钟</span>
            ${post.categories.map((c) => `<span class="cat-badge">${esc(c)}</span>`).join('')}
            ${post.tags.map((t) => `<span class="tag-chip">#${esc(t)}</span>`).join('')}
          </div>
          ${hasBanner ? `<div class="article-banner"><img src="${esc(post.banner)}" alt="${esc(post.title)}"></div>` : ''}
        </div>

        <div class="prose reveal">
          ${post.html}
        </div>

        <div class="post-nav">
          ${prev ? `<a class="post-nav-card" href="${prev.url}"><div class="post-nav-label">← 上一篇</div><div class="post-nav-title">${esc(prev.title)}</div></a>` : '<div></div>'}
          ${next ? `<a class="post-nav-card" href="${next.url}" style="text-align:right;"><div class="post-nav-label">下一篇 →</div><div class="post-nav-title">${esc(next.title)}</div></a>` : '<div></div>'}
        </div>

        <section class="comments-card">
          <div class="section-kicker" style="margin-bottom:12px;">// COMMENTS</div>
          <script src="https://giscus.app/client.js"
            data-repo="${SITE.giscus.repo}"
            data-repo-id="${SITE.giscus.repoId}"
            data-category="${SITE.giscus.category}"
            data-category-id="${SITE.giscus.categoryId}"
            data-mapping="title"
            data-strict="0"
            data-reactions-enabled="1"
            data-emit-metadata="0"
            data-input-position="top"
            data-theme="transparent_dark"
            data-lang="zh-CN"
            data-loading="lazy"
            crossorigin="anonymous"
            async>
          </script>
        </section>
      </article>
      ${tocHtml}
    </div>`;

    writePage(path.join(post.slug, 'index.html'), layout({
      title: post.title,
      description: post.excerpt,
      active: 'posts',
      body,
    }));
  });

  /* ---------------- 3. Archive (/posts/) ---------------- */
  const byYear = new Map();
  posts.forEach((p) => {
    const y = p.date.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push(p);
  });

  const archiveBody = `
  <section class="container" style="padding:48px 0 32px;">
    <div class="section-kicker">// ARCHIVE TIMELINE</div>
    <h1 class="hero-title" style="font-size:clamp(2rem,4vw,3rem);">文章归档</h1>
    <p class="hero-sub">共收录 ${posts.length} 篇 Markdown 笔记，按时间倒序排列。</p>

    <div class="timeline">
      ${[...byYear.entries()].map(([year, list]) => `
        <div class="timeline-year">${year} <span style="font-size:0.8rem;color:var(--text-dim);">(${list.length})</span></div>
        ${list.map((p) => `
          <a class="timeline-item reveal" href="${p.url}">
            <div style="font-weight:600;">${esc(p.title)}</div>
            <div class="timeline-date">${p.date} · ${p.tags.slice(0, 2).map((t) => '#' + t).join(' ')}</div>
          </a>
        `).join('\n')}
      `).join('\n')}
    </div>
  </section>`;

  writePage(path.join('posts', 'index.html'), layout({ title: '归档', active: 'posts', body: archiveBody }));

  /* ---------------- 4. Tags (/tags/) ---------------- */
  const tagsBody = `
  <section class="container" style="padding:48px 0 64px;">
    <div class="section-kicker">// TAXONOMY</div>
    <h1 class="hero-title" style="font-size:clamp(2rem,4vw,3rem);">标签矩阵</h1>
    <p class="hero-sub">点击任意标签，或按 ⌘K 瞬间检索相关文章。</p>

    <div class="tags-cloud">
      ${tags.map(([t, n]) => `
        <button class="tag-orb" type="button" data-filter-tag="${esc(t)}">
          #${esc(t)} <span>${n}</span>
        </button>
      `).join('\n')}
    </div>

    <div class="posts-grid" id="tag-posts-grid">
      ${posts.map((p) => renderPostCard(p).replace('data-categories=', `data-tags="${esc(p.tags.join(','))}" data-categories=`)).join('\n')}
    </div>
  </section>
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const orbs = document.querySelectorAll('[data-filter-tag]');
      const cards = document.querySelectorAll('#tag-posts-grid [data-tags]');
      orbs.forEach((btn) => btn.addEventListener('click', () => {
        const active = btn.classList.contains('active');
        orbs.forEach((b) => b.classList.remove('active'));
        const tag = active ? '' : btn.dataset.filterTag;
        if (!active) btn.classList.add('active');
        cards.forEach((c) => {
          const list = (c.dataset.tags || '').split(',').filter(Boolean);
          c.style.display = (!tag || list.includes(tag)) ? '' : 'none';
        });
      }));
    });
  </script>`;

  writePage(path.join('tags', 'index.html'), layout({ title: '标签', active: 'tags', body: tagsBody }));

  /* ---------------- 5. About (/about/) ---------------- */
  const aboutBody = `
  <section class="container" style="padding:48px 0 24px;">
    <div class="section-kicker">// NODE PROFILE</div>
    <h1 class="hero-title" style="font-size:clamp(2rem,4vw,3rem);">关于我与本站</h1>

    <div class="bento-grid">
      <div class="bento-card span-7 reveal">
        <div class="profile-head">
          <div class="profile-avatar"><img src="${SITE.avatar}" alt="${esc(SITE.title)}"></div>
          <div>
            <h2 style="margin:0 0 4px;font-size:1.5rem;">${esc(SITE.title)}</h2>
            <div style="font-family:var(--font-mono);font-size:0.84rem;color:var(--accent);">IT System Engineer</div>
          </div>
        </div>
        <p style="color:var(--text-muted);margin-bottom:18px;">
          “我没有特别聪明，我只是充满好奇。”<br>
          这里是我用来沉淀系统工程实践、Docker / Linux 折腾记录、自动化工具与生活片段的数字空间。
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <a class="btn btn-primary" href="mailto:${SITE.email}">Email</a>
          <a class="btn btn-ghost" href="${SITE.telegram}" target="_blank" rel="noopener">Telegram</a>
          <a class="btn btn-ghost" href="${SITE.github}" target="_blank" rel="noopener">GitHub</a>
        </div>
      </div>

      <div class="bento-card span-5 reveal">
        <div class="section-kicker" style="margin-bottom:14px;">// TECH STACK</div>
        ${[
          ['Linux / Docker / Infra', 90],
          ['Windows Server / AD DS', 85],
          ['Python / PowerShell', 80],
          ['AI Agents & Automation', 82],
        ].map(([label, pct]) => `
          <div class="skill-bar">
            <div class="skill-label"><span>${label}</span><span>${pct}%</span></div>
            <div class="skill-track"><div class="skill-fill" style="width:${pct}%"></div></div>
          </div>
        `).join('')}
      </div>

      <div class="bento-card span-6 reveal">
        <div class="section-kicker" style="margin-bottom:10px;">// WRITING WORKFLOW</div>
        <p style="color:var(--text-muted);margin:0;">
          想写新文章？只需要在 <code>source/_posts/</code> 下新建一个 <code>.md</code> 文件（或运行 <code>npm run new -- my-post</code>），写完 Markdown 后推送到 GitHub <code>main</code> 分支，就会自动构建并发布到 <a href="${SITE.url}" style="color:var(--accent);">liurunshi.github.io</a>。
        </p>
      </div>

      <div class="bento-card span-6 reveal">
        <div class="section-kicker" style="margin-bottom:10px;">// SITE INFO</div>
        <ul style="margin:0;padding-left:18px;color:var(--text-muted);">
          <li>引擎：自定义零依赖 Markdown 静态站点生成器</li>
          <li>评论：Giscus（GitHub Discussions）</li>
          <li>协议：CC BY-NC-ND 4.0</li>
          <li>源码：<a href="${SITE.repo}" target="_blank" rel="noopener" style="color:var(--accent);">github.com/liurunshi/blog</a></li>
        </ul>
      </div>
    </div>
  </section>`;

  writePage(path.join('about', 'index.html'), layout({ title: '关于', active: 'about', body: aboutBody }));

  /* ---------------- 6. 404 Page ---------------- */
  writePage('404.html', layout({
    title: '404 Signal Lost',
    body: `
    <div class="container glitch-box">
      <p class="glitch">404</p>
      <p class="hero-sub" style="margin:12px auto 28px;">信号丢失 — 该节点不存在或已被迁移。</p>
      <a class="btn btn-primary" href="/">返回主控台</a>
    </div>`,
  }));

  /* ---------------- 7. Search Index, Sitemap, Atom Feed ---------------- */
  const searchJson = posts.map((p) => ({
    title: p.title,
    url: p.url,
    date: p.date,
    tags: p.tags,
    categories: p.categories,
    description: p.excerpt,
  }));
  writePage('search.json', JSON.stringify(searchJson, null, 2));

  const sitemapUrls = ['/', '/posts/', '/tags/', '/about/', ...posts.map((p) => p.url)];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map((u) => `  <url><loc>${SITE.url}${u}</loc></url>`).join('\n')}
</urlset>`;
  writePage('sitemap.xml', sitemapXml);

  const atomXml = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${esc(SITE.title)}</title>
  <subtitle>${esc(SITE.subtitle)}</subtitle>
  <link href="${SITE.url}/atom.xml" rel="self"/>
  <link href="${SITE.url}/"/>
  <updated>${new Date().toISOString()}</updated>
  <id>${SITE.url}/</id>
  <author><name>${esc(SITE.author)}</name></author>
  ${posts.map((p) => `
  <entry>
    <title>${esc(p.title)}</title>
    <link href="${SITE.url}${p.url}"/>
    <id>${SITE.url}${p.url}</id>
    <updated>${new Date(p.timestamp || Date.now()).toISOString()}</updated>
    <summary>${esc(p.excerpt)}</summary>
  </entry>`).join('\n')}
</feed>`;
  writePage('atom.xml', atomXml);

  console.log(`✔ Built ${posts.length} posts in ${Date.now() - t0}ms → ./public`);
}

build();
