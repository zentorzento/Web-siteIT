(() => {
  // Не дублируем счётчик внутри встроенных iframe (slides.html / esports_slides.html)
  if (window.self !== window.top) return;
  if (window.__siteVisitCounterLoaded) return;
  window.__siteVisitCounterLoaded = true;

  // Автоматически определяем уникальное имя сайта по URL (подходит и для Web-siteIT, и для других репозиториев)
  const pathParts = (window.location.pathname || '')
    .split('/')
    .filter(p => p && !p.endsWith('.html'));
  const repoSlug = (pathParts[0] || 'site')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');
  const hostSlug = (window.location.hostname || 'local')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-');

  const NAMESPACE = `${hostSlug}-${repoSlug}`.slice(0, 56);
  const KEY = 'visits';
  const STORAGE_KEY = `visit_counter_cache_${NAMESPACE}_${KEY}`;

  // Стили виджета (адаптируются под вкладки «Архиваторы», «Киберспорт» и светлую тему)
  const style = document.createElement('style');
  style.textContent = `
    #visit-counter-badge {
      position: fixed;
      left: 16px;
      bottom: 16px;
      z-index: 9999;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 8px 14px;
      border-radius: 999px;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      font-weight: 500;
      line-height: 1;
      letter-spacing: 0.01em;
      color: #e2e8f0;
      background: rgba(15, 23, 42, 0.78);
      border: 1px solid rgba(59, 130, 246, 0.45);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35), 0 0 14px rgba(59, 130, 246, 0.18);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      user-select: none;
      transition: transform 0.25s ease, border-color 0.35s ease, box-shadow 0.35s ease, background 0.35s ease, color 0.35s ease;
    }
    #visit-counter-badge:hover {
      transform: translateY(-2px);
    }
    #visit-counter-badge .vc-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #3b82f6;
      box-shadow: 0 0 8px #3b82f6;
      flex-shrink: 0;
      animation: vcPulse 2s ease-in-out infinite;
    }
    #visit-counter-badge .vc-label {
      opacity: 0.85;
    }
    #visit-counter-badge .vc-num {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #ffffff;
    }
    /* Тема для вкладки «Киберспорт» */
    #visit-counter-badge.vc-esports {
      background: rgba(6, 14, 24, 0.84);
      border-color: rgba(0, 229, 255, 0.5);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45), 0 0 16px rgba(0, 229, 255, 0.22);
    }
    #visit-counter-badge.vc-esports .vc-dot {
      background: #00e5ff;
      box-shadow: 0 0 10px #00e5ff;
    }
    #visit-counter-badge.vc-esports .vc-num {
      color: #7df9ff;
    }
    /* Тема для светлых страниц (например, курс по географии) */
    #visit-counter-badge.vc-light {
      color: #1b4332;
      background: rgba(246, 243, 236, 0.9);
      border-color: rgba(27, 67, 50, 0.28);
      box-shadow: 0 6px 20px rgba(27, 67, 50, 0.14);
    }
    #visit-counter-badge.vc-light .vc-dot {
      background: #1a657a;
      box-shadow: 0 0 8px rgba(26, 101, 122, 0.55);
    }
    #visit-counter-badge.vc-light .vc-num {
      color: #1b4332;
    }
    @keyframes vcPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(0.82); }
    }
    @media (max-width: 600px) {
      #visit-counter-badge {
        left: 10px;
        bottom: 10px;
        padding: 6px 11px;
        font-size: 12px;
        gap: 6px;
      }
    }
  `;

  function isLightPage() {
    const bg = window.getComputedStyle(document.body).backgroundColor;
    const match = bg && bg.match(/\d+/g);
    if (!match || match.length < 3) return false;
    const [r, g, b] = match.map(Number);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b);
    return luminance > 165;
  }

  function isEsportsActive() {
    if (window.location.hash.toLowerCase().includes('esports')) return true;
    const bodyText = `${document.body.className} ${document.documentElement.className} ${document.body.dataset.theme || ''} ${document.body.dataset.tab || ''}`.toLowerCase();
    if (bodyText.includes('esport')) return true;
    const activeTab = document.querySelector('header button.active, header [aria-selected="true"], .tab-btn.active');
    if (activeTab && activeTab.textContent.toLowerCase().includes('киберспорт')) return true;
    return false;
  }

  function syncTheme(badge) {
    badge.classList.remove('vc-esports', 'vc-light');
    if (isEsportsActive()) {
      badge.classList.add('vc-esports');
    } else if (isLightPage()) {
      badge.classList.add('vc-light');
    }
  }

  function animateNumber(el, target) {
    const start = Math.max(0, target - Math.min(target, 18));
    const duration = 450;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(start + (target - start) * eased);
      el.textContent = current.toLocaleString('ru-RU');
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  async function fetchWithTimeout(url, timeoutMs = 4000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function incrementGlobalCounter() {
    // 1. Основной глобальный счётчик (CounterAPI)
    try {
      const data = await fetchWithTimeout(
        `https://api.counterapi.dev/v1/${encodeURIComponent(NAMESPACE)}/${encodeURIComponent(KEY)}/up`
      );
      const val = Number(data?.count ?? data?.value);
      if (Number.isFinite(val) && val > 0) {
        try { localStorage.setItem(STORAGE_KEY, String(val)); } catch (_) {}
        return val;
      }
    } catch (_) {}

    // 2. Резервный глобальный счётчик (Abacus)
    try {
      const data = await fetchWithTimeout(
        `https://abacus.jasoncameron.dev/hit/${encodeURIComponent(NAMESPACE)}/${encodeURIComponent(KEY)}`
      );
      const val = Number(data?.value ?? data?.count);
      if (Number.isFinite(val) && val > 0) {
        try { localStorage.setItem(STORAGE_KEY, String(val)); } catch (_) {}
        return val;
      }
    } catch (_) {}

    // 3. Локальный резерв (если сеть/школьный фильтр блокирует внешние API)
    let localVal = 0;
    try {
      localVal = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10) || 0;
      localVal += 1;
      localStorage.setItem(STORAGE_KEY, String(localVal));
    } catch (_) {
      localVal = 1;
    }
    return localVal;
  }

  function mount() {
    document.head.appendChild(style);

    const badge = document.createElement('div');
    badge.id = 'visit-counter-badge';
    badge.setAttribute('title', 'Общее количество посещений сайта');
    badge.innerHTML = `
      <span class="vc-dot" aria-hidden="true"></span>
      <span class="vc-label">Посещений:</span>
      <span class="vc-num">...</span>
    `;
    document.body.appendChild(badge);

    const numEl = badge.querySelector('.vc-num');
    syncTheme(badge);

    // Отслеживаем переключение вкладок «Архиваторы» / «Киберспорт»
    window.addEventListener('hashchange', () => syncTheme(badge));
    document.addEventListener('click', () => setTimeout(() => syncTheme(badge), 60));

    const observer = new MutationObserver(() => syncTheme(badge));
    observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-tab'] });

    incrementGlobalCounter().then((count) => {
      animateNumber(numEl, count);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
