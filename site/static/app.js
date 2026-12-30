(() => {
  'use strict';

  const THEMES = ['cyan', 'violet', 'emerald'];
  const root = document.documentElement;

  /* ---------------- Theme Accent Switcher ---------------- */
  const savedTheme = localStorage.getItem('lrs-theme');
  if (savedTheme && THEMES.includes(savedTheme)) {
    root.dataset.theme = savedTheme;
  }

  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const cur = root.dataset.theme || 'cyan';
      const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
      root.dataset.theme = next;
      localStorage.setItem('lrs-theme', next);
      syncParticleColor();
    });
  }

  /* ---------------- Mobile Nav ---------------- */
  const menuToggle = document.getElementById('menu-toggle');
  const navLinks = document.getElementById('nav-links');
  if (menuToggle && navLinks) {
    menuToggle.addEventListener('click', () => {
      navLinks.classList.toggle('open');
    });
  }

  /* ---------------- Navbar Scroll + Progress Bar ---------------- */
  const navbar = document.querySelector('.navbar');
  const progressBar = document.querySelector('.read-progress');
  const onScroll = () => {
    const y = window.scrollY;
    if (navbar) navbar.classList.toggle('scrolled', y > 16);
    if (progressBar) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progressBar.style.width = max > 0 ? `${Math.min(100, (y / max) * 100)}%` : '0%';
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- Live Clock (Asia/Shanghai) ---------------- */
  const clockEl = document.getElementById('hud-clock');
  if (clockEl) {
    const fmt = new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const tick = () => { clockEl.textContent = `${fmt.format(new Date())} CST`; };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------------- Neural Constellation Canvas ---------------- */
  const canvas = document.getElementById('bg-canvas');
  let rgb = '0, 240, 255';
  function syncParticleColor() {
    const val = getComputedStyle(root).getPropertyValue('--accent-rgb').trim();
    if (val) rgb = val;
  }
  syncParticleColor();

  if (canvas && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = Math.min(window.devicePixelRatio || 1, 2);
    const mouse = { x: -9999, y: -9999 };
    const particles = [];

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
    window.addEventListener('mouseleave', () => { mouse.x = -9999; mouse.y = -9999; });

    const count = Math.min(72, Math.max(32, Math.floor((w * h) / 22000)));
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.42,
        r: Math.random() * 1.8 + 0.8,
      });
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, 0.55)`;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 135) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = `rgba(${rgb}, ${(1 - dist / 135) * 0.16})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        const mdx = p.x - mouse.x;
        const mdy = p.y - mouse.y;
        const mdist = Math.hypot(mdx, mdy);
        if (mdist < 180) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = `rgba(${rgb}, ${(1 - mdist / 180) * 0.34})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  /* ---------------- Text Decode Effect ---------------- */
  const decodeEl = document.querySelector('[data-decode]');
  if (decodeEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const target = decodeEl.dataset.decode;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*+/<>_';
    let frame = 0;
    const timer = setInterval(() => {
      frame++;
      const out = target.split('').map((ch, idx) => {
        if (ch === ' ') return ' ';
        if (idx < frame * 0.6) return ch;
        return chars[Math.floor(Math.random() * chars.length)];
      }).join('');
      decodeEl.textContent = out;
      if (frame * 0.6 >= target.length) {
        decodeEl.textContent = target;
        clearInterval(timer);
      }
    }, 34);
  }

  /* ---------------- Card Spotlight & Gentle Tilt ---------------- */
  document.querySelectorAll('.post-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      card.style.setProperty('--mx', `${x}px`);
      card.style.setProperty('--my', `${y}px`);
      const rx = ((y / r.height) - 0.5) * -4.5;
      const ry = ((x / r.width) - 0.5) * 4.5;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-4px)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });

  /* ---------------- Scroll Reveal ---------------- */
  const reveals = document.querySelectorAll('.reveal');
  if (reveals.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  /* ---------------- Category Filter ---------------- */
  const filterBtns = document.querySelectorAll('.filter-pill[data-filter]');
  const filterCards = document.querySelectorAll('[data-categories]');
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.filter;
      filterBtns.forEach((b) => b.classList.toggle('active', b === btn));
      filterCards.forEach((card) => {
        const cats = (card.dataset.categories || '').split(',').filter(Boolean);
        const show = val === 'all' || cats.includes(val);
        card.style.display = show ? '' : 'none';
      });
    });
  });

  /* ---------------- Code Copy Buttons ---------------- */
  document.querySelectorAll('.copy-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.closest('.code-block')?.querySelector('code')?.innerText || '';
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = 'COPIED';
        btn.classList.add('copied');
        setTimeout(() => {
          btn.textContent = 'COPY';
          btn.classList.remove('copied');
        }, 1600);
      } catch {
        btn.textContent = 'FAIL';
      }
    });
  });

  /* ---------------- TOC Scroll Spy ---------------- */
  const tocLinks = [...document.querySelectorAll('.toc-list a')];
  if (tocLinks.length && 'IntersectionObserver' in window) {
    const heads = tocLinks
      .map((a) => document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))))
      .filter(Boolean);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          tocLinks.forEach((a) => {
            a.classList.toggle('active', decodeURIComponent(a.getAttribute('href').slice(1)) === entry.target.id);
          });
        }
      });
    }, { rootMargin: '-15% 0px -70% 0px' });
    heads.forEach((h) => spy.observe(h));
  }

  /* ---------------- Image Lightbox ---------------- */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = lightbox?.querySelector('img');
  if (lightbox && lightboxImg) {
    document.querySelectorAll('.prose img').forEach((img) => {
      img.addEventListener('click', () => {
        lightboxImg.src = img.src;
        lightbox.classList.add('open');
      });
    });
    lightbox.addEventListener('click', () => lightbox.classList.remove('open'));
  }

  /* ---------------- Command Palette (Cmd+K / Ctrl+K) ---------------- */
  const modal = document.getElementById('cmd-modal');
  const cmdInput = document.getElementById('cmd-input');
  const cmdResults = document.getElementById('cmd-results');
  const openBtn = document.getElementById('cmd-open');
  let searchData = null;
  let activeIdx = 0;

  async function ensureSearchData() {
    if (searchData) return searchData;
    try {
      const res = await fetch('/search.json');
      searchData = await res.json();
    } catch {
      searchData = [];
    }
    return searchData;
  }

  function renderResults(query) {
    if (!cmdResults || !searchData) return;
    const q = query.trim().toLowerCase();
    const list = q
      ? searchData.filter((p) =>
          `${p.title} ${p.description} ${(p.tags || []).join(' ')} ${(p.categories || []).join(' ')}`
            .toLowerCase()
            .includes(q)
        )
      : searchData;

    activeIdx = 0;
    if (!list.length) {
      cmdResults.innerHTML = '<div class="cmd-item"><span class="cmd-item-meta">No matching logs found.</span></div>';
      return;
    }

    cmdResults.innerHTML = list.slice(0, 10).map((p, i) => `
      <a class="cmd-item ${i === 0 ? 'active' : ''}" href="${p.url}">
        <span class="cmd-item-title">${p.title}</span>
        <span class="cmd-item-meta">${p.date} · ${(p.tags || []).map((t) => '#' + t).join(' ') || 'note'}</span>
      </a>
    `).join('');
  }

  async function openPalette() {
    if (!modal) return;
    modal.classList.add('open');
    await ensureSearchData();
    renderResults('');
    setTimeout(() => cmdInput?.focus(), 20);
  }

  function closePalette() {
    modal?.classList.remove('open');
  }

  openBtn?.addEventListener('click', openPalette);
  modal?.addEventListener('click', (e) => { if (e.target === modal) closePalette(); });
  cmdInput?.addEventListener('input', () => renderResults(cmdInput.value));

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      modal?.classList.contains('open') ? closePalette() : openPalette();
    } else if (e.key === 'Escape') {
      closePalette();
      lightbox?.classList.remove('open');
    } else if (modal?.classList.contains('open') && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter')) {
      const items = [...cmdResults.querySelectorAll('a.cmd-item')];
      if (!items.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % items.length;
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + items.length) % items.length;
      } else if (e.key === 'Enter') {
        e.preventDefault();
        items[activeIdx]?.click();
      }
      items.forEach((el, idx) => el.classList.toggle('active', idx === activeIdx));
      items[activeIdx]?.scrollIntoView({ block: 'nearest' });
    }
  });

  /* ---------------- Interactive Mini Terminal (Hero) ---------------- */
  const termBody = document.getElementById('term-body');
  const termInput = document.getElementById('term-input');
  if (termBody && termInput) {
    const appendLine = (html) => {
      const div = document.createElement('div');
      div.className = 'term-line';
      div.innerHTML = html;
      termBody.appendChild(div);
      termBody.scrollTop = termBody.scrollHeight;
    };

    const runCmd = async (raw) => {
      const cmd = raw.trim();
      if (!cmd) return;
      appendLine(`<span class="term-prompt">root@liurunshi:~$</span> ${cmd.replace(/[<>]/g, '')}`);
      const [name, ...args] = cmd.toLowerCase().split(/\s+/);
      const data = await ensureSearchData();

      switch (name) {
        case 'help':
          appendLine('可用命令: <span class="term-ok">ls</span> · <span class="term-ok">open &lt;n&gt;</span> · <span class="term-ok">tags</span> · <span class="term-ok">theme &lt;cyan|violet|emerald&gt;</span> · <span class="term-ok">whoami</span> · <span class="term-ok">clear</span>');
          break;
        case 'ls':
          data.forEach((p, idx) => {
            appendLine(`<span class="term-muted">[${idx + 1}]</span> <a class="term-link" href="${p.url}">${p.title}</a> <span class="term-muted">(${p.date})</span>`);
          });
          break;
        case 'open': {
          const idx = parseInt(args[0], 10) - 1;
          if (!Number.isNaN(idx) && data[idx]) {
            appendLine(`<span class="term-ok">Navigating →</span> ${data[idx].url}`);
            setTimeout(() => { window.location.href = data[idx].url; }, 220);
          } else {
            appendLine('<span class="term-muted">用法: open 1 (先执行 ls 查看编号)</span>');
          }
          break;
        }
        case 'tags': {
          const tags = [...new Set(data.flatMap((p) => p.tags || []))];
          appendLine(tags.length ? tags.map((t) => `<span class="term-ok">#${t}</span>`).join('  ') : '<span class="term-muted">暂无标签</span>');
          break;
        }
        case 'theme': {
          const t = args[0];
          if (THEMES.includes(t)) {
            root.dataset.theme = t;
            localStorage.setItem('lrs-theme', t);
            syncParticleColor();
            appendLine(`<span class="term-ok">Theme switched → ${t}</span>`);
          } else {
            appendLine(`<span class="term-muted">可选主题: ${THEMES.join(' / ')}</span>`);
          }
          break;
        }
        case 'whoami':
          appendLine('LIURUNSHI — IT System Engineer · 我没有特别聪明，我只是充满好奇。');
          break;
        case 'clear':
          termBody.innerHTML = '';
          break;
        default:
          appendLine(`<span class="term-muted">command not found:</span> ${name} · 输入 <span class="term-ok">help</span> 查看命令`);
      }
    };

    termInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const val = termInput.value;
        termInput.value = '';
        runCmd(val);
      }
    });
  }
})();
