/* ═══════════════════════════════════════════════════════════════
   ✅ FONT LOADING — Local-First + Offline Safe
   — Font Awesome: محلي من static/vendor/font-awesome/css/all.min.css
   — Cairo & باقي الخطوط: من Google Fonts عند الاتصال فقط
   — Offline: مفيش network calls (كونسول نضيف)
   ═══════════════════════════════════════════════════════════════ */
(function fastLoadFontAwesome() {
    if (window.__faFastLoaded) return;
    window.__faFastLoaded = true;
    // ⚠️ معطّل: Font Awesome بيتحمّل محلياً من all.min.css
    // كل الأيقونات fa-* بتيجي من static/vendor/font-awesome/
})();

/* ═══════════════════════════════════════════════════════════════
   APP.JS — 50 Themes + Fonts + Sidebar + Enhancements
   ═══════════════════════════════════════════════════════════════ */

window.App = window.App || {
    _ready: false,
    _queue: [],
    onReady(fn) {
        if (this._ready) { try { fn(); } catch (e) { console.error(e); } }
        else this._queue.push(fn);
    }
};

(function () {
    'use strict';

    /* ══════════ 1. CONFIG ══════════ */
    const KEYS = {
        theme: 'app.theme',
        fontSize: 'app.fontSize',
        toastPos: 'app.toastPosition',
        toastDur: 'app.toastDuration',
        reduceMotion: 'app.reduceMotion',
        sidebarCollapsed: 'app.sidebarCollapsed',
        recentPages: 'app.recentPages',
        fontFamily: 'app.fontFamily',
        fontWeight: 'app.fontWeight',
        lineHeight: 'app.lineHeight'
    };

    const DEFAULTS = {
        theme: 'nord',
        fontSize: 'medium',
        toastPos: 'top-left',
        toastDur: 4000,
        reduceMotion: false,
        sidebarCollapsed: false,
        fontFamily: 'cairo',
        fontWeight: '400',
        lineHeight: '1.5'
    };

    /* 🆕 50 ثيم CSS — كلهم معرّفين في app.css */
    const THEMES = [
        /* ─── الفاتحة (18) ─── */
        { id: 'nord',                name: 'Nord فاتح',           color: '#5e81ac', isDark: false },
        { id: 'catppuccin',          name: 'Catppuccin Latte',    color: '#1e66f5', isDark: false },
        { id: 'everforest',          name: 'Everforest فاتح',     color: '#8da101', isDark: false },
        { id: 'solarized',           name: 'Solarized فاتح',      color: '#268bd2', isDark: false },
        { id: 'github',              name: 'GitHub فاتح',         color: '#0969da', isDark: false },
        { id: 'coffee',              name: 'Coffee',              color: '#8b5a2b', isDark: false },
        { id: 'onelight',            name: 'One Light',           color: '#4078f2', isDark: false },
        { id: 'gruvbox-light',       name: 'Gruvbox Light',       color: '#b57614', isDark: false },
        { id: 'tokyo-day',           name: 'Tokyo Night Day',     color: '#2e7de9', isDark: false },
        { id: 'rosepine-dawn',       name: 'Rosé Pine Dawn',      color: '#907aa9', isDark: false },
        { id: 'kanagawa-lotus',      name: 'Kanagawa Lotus',      color: '#4d699b', isDark: false },
        { id: 'alucard',             name: 'Alucard (Dracula ☀)', color: '#644ac9', isDark: false },
        { id: 'monokai-light',       name: 'Monokai Pro Light',   color: '#a86bc9', isDark: false },
        { id: 'ayu-light',           name: 'Ayu Light',           color: '#ff9940', isDark: false },
        { id: 'palenight-light',     name: 'Palenight Light',     color: '#4a6ed0', isDark: false },
        { id: 'papercolor',          name: 'PaperColor',          color: '#0087af', isDark: false },
        { id: 'high-contrast-light', name: 'High Contrast ☀️',    color: '#0000ee', isDark: false },
        { id: 'sepia',               name: 'Sepia Reading',       color: '#8b4513', isDark: false },

        /* ─── الداكنة (32) ─── */
        { id: 'nord-dark',           name: 'Nord ليلي',           color: '#88c0d0', isDark: true  },
        { id: 'catppuccin-dark',     name: 'Catppuccin Mocha',    color: '#89b4fa', isDark: true  },
        { id: 'catppuccin-frappe',   name: 'Catppuccin Frappé',   color: '#8caaee', isDark: true  },
        { id: 'catppuccin-macchiato',name: 'Catppuccin Macchiato',color: '#8aadf4', isDark: true  },
        { id: 'everforest-dark',     name: 'Everforest ليلي',     color: '#a7c080', isDark: true  },
        { id: 'tokyo',               name: 'Tokyo Night',         color: '#7aa2f7', isDark: true  },
        { id: 'dracula',             name: 'Dracula',             color: '#bd93f9', isDark: true  },
        { id: 'onedark',             name: 'One Dark Pro',        color: '#61afef', isDark: true  },
        { id: 'gruvbox',             name: 'Gruvbox',             color: '#fabd2f', isDark: true  },
        { id: 'kanagawa',            name: 'Kanagawa',            color: '#7e9cd8', isDark: true  },
        { id: 'rosepine',            name: 'Rosé Pine',           color: '#c4a7e7', isDark: true  },
        { id: 'rosepine-moon',       name: 'Rosé Pine Moon',      color: '#c4a7e7', isDark: true  },
        { id: 'solarized-dark',      name: 'Solarized ليلي',      color: '#268bd2', isDark: true  },
        { id: 'monokai',             name: 'Monokai',             color: '#a6e22e', isDark: true  },
        { id: 'ayu',                 name: 'Ayu Mirage',          color: '#ffcc66', isDark: true  },
        { id: 'nightowl',            name: 'Night Owl',           color: '#82aaff', isDark: true  },
        { id: 'palenight',           name: 'Palenight',           color: '#c792ea', isDark: true  },
        { id: 'synthwave',           name: "Synthwave '84",       color: '#ff7edb', isDark: true  },
        { id: 'horizon',             name: 'Horizon',             color: '#e95678', isDark: true  },
        { id: 'github-dark',         name: 'GitHub ليلي',         color: '#58a6ff', isDark: true  },
        { id: 'vscode',              name: 'VSCode Dark+',        color: '#007acc', isDark: true  },
        { id: 'materialocean',       name: 'Material Ocean',      color: '#84ffff', isDark: true  },
        { id: 'cobalt2',             name: 'Cobalt2',             color: '#ffc600', isDark: true  },
        { id: 'cyberpunk',           name: 'Cyberpunk',           color: '#f7e029', isDark: true  },
        { id: 'oceanic',             name: 'Oceanic Next',        color: '#6699cc', isDark: true  },
        { id: 'panda',               name: 'Panda Syntax',        color: '#ff75b7', isDark: true  },
        { id: 'winter',              name: 'Winter is Coming',    color: '#5bbdbf', isDark: true  },
        { id: 'moonlight',           name: 'Moonlight',           color: '#82aaff', isDark: true  },
        { id: 'pure-black',          name: 'Pure Black (OLED)',   color: '#000000', isDark: true  },
        { id: 'high-contrast',       name: 'High Contrast 🌙',    color: '#ffff00', isDark: true  },
        { id: 'deuteranopia',        name: 'Colorblind (Deut.)',  color: '#0072b2', isDark: true  },
        { id: 'protanopia',          name: 'Colorblind (Prot.)',  color: '#0072b2', isDark: true  }
    ];

    const THEME_PAIRS = {
        'nord': 'nord-dark',                    'nord-dark': 'nord',
        'catppuccin': 'catppuccin-dark',        'catppuccin-dark': 'catppuccin',
        'catppuccin-frappe': 'catppuccin',      'catppuccin-macchiato': 'catppuccin',
        'everforest': 'everforest-dark',        'everforest-dark': 'everforest',
        'solarized': 'solarized-dark',          'solarized-dark': 'solarized',
        'github': 'github-dark',                'github-dark': 'github',
        'tokyo': 'tokyo-day',                   'tokyo-day': 'tokyo',
        'gruvbox': 'gruvbox-light',             'gruvbox-light': 'gruvbox',
        'rosepine': 'rosepine-dawn',            'rosepine-dawn': 'rosepine',
        'rosepine-moon': 'rosepine-dawn',
        'kanagawa': 'kanagawa-lotus',           'kanagawa-lotus': 'kanagawa',
        'dracula': 'alucard',                   'alucard': 'dracula',
        'monokai': 'monokai-light',             'monokai-light': 'monokai',
        'ayu': 'ayu-light',                     'ayu-light': 'ayu',
        'palenight': 'palenight-light',         'palenight-light': 'palenight',
        'onedark': 'onelight',                  'onelight': 'onedark',
        'coffee': 'sepia',                      'sepia': 'coffee',
        'pure-black': 'high-contrast-light',    'high-contrast-light': 'pure-black',
        'high-contrast': 'high-contrast-light',
        'nightowl': 'onelight',
        'moonlight': 'rosepine-dawn',
        'materialocean': 'papercolor',
        'cobalt2': 'onelight',
        'cyberpunk': 'onelight',
        'oceanic': 'papercolor',
        'panda': 'rosepine-dawn',
        'winter': 'nord',
        'horizon': 'rosepine-dawn',
        'vscode': 'onelight',
        'deuteranopia': 'high-contrast-light',
        'protanopia': 'high-contrast-light',
        'papercolor': 'materialocean'
    };

    const CSS_THEMES = new Set([
        'nord', 'nord-dark', 'catppuccin', 'catppuccin-dark',
        'everforest', 'everforest-dark', 'solarized', 'solarized-dark',
        'tokyo', 'dracula', 'onedark', 'gruvbox', 'kanagawa', 'rosepine',
        'monokai', 'ayu', 'nightowl', 'palenight', 'synthwave', 'horizon',
        'github', 'github-dark', 'vscode', 'materialocean', 'cobalt2',
        'cyberpunk', 'coffee', 'oceanic', 'panda', 'winter',
        'onelight', 'gruvbox-light', 'tokyo-day', 'rosepine-dawn',
        'kanagawa-lotus', 'alucard', 'monokai-light', 'ayu-light',
        'palenight-light', 'papercolor', 'catppuccin-frappe',
        'catppuccin-macchiato', 'rosepine-moon', 'moonlight',
        'pure-black', 'high-contrast', 'high-contrast-light',
        'sepia', 'deuteranopia', 'protanopia'
    ]);

    const FONT_SIZES = [
        { id: 'small',  label: 'صغير',  px: '14px', sample: '14px' },
        { id: 'medium', label: 'متوسط', px: '16px', sample: '16px' },
        { id: 'large',  label: 'كبير',  px: '18px', sample: '18px' }
    ];

    const TOAST_POSITIONS = [
        { id: 'top-left',     label: 'أعلى يسار', icon: 'fa-arrow-up' },
        { id: 'top-right',    label: 'أعلى يمين', icon: 'fa-arrow-up' },
        { id: 'bottom-left',  label: 'أسفل يسار', icon: 'fa-arrow-down' },
        { id: 'bottom-right', label: 'أسفل يمين', icon: 'fa-arrow-down' }
    ];

    const FONTS = [
        { id: 'cairo',    name: 'Cairo',            family: "'Cairo', 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif", google: 'Cairo:wght@300;400;500;600;700;800' },
        { id: 'tajawal',  name: 'Tajawal',          family: "'Tajawal', 'Segoe UI', sans-serif",        google: 'Tajawal:wght@300;400;500;600;700;800' },
        { id: 'almarai',  name: 'Almarai',          family: "'Almarai', 'Segoe UI', sans-serif",        google: 'Almarai:wght@300;400;700;800' },
        { id: 'ibmplex',  name: 'IBM Plex Arabic',  family: "'IBM Plex Sans Arabic', 'Segoe UI', sans-serif", google: 'IBM+Plex+Sans+Arabic:wght@300;400;500;600;700' },
        { id: 'noto',     name: 'Noto Sans Arabic', family: "'Noto Sans Arabic', 'Segoe UI', sans-serif",google: 'Noto+Sans+Arabic:wght@300;400;500;600;700;800' },
        { id: 'readex',   name: 'Readex Pro',       family: "'Readex Pro', 'Segoe UI', sans-serif",     google: 'Readex+Pro:wght@300;400;500;600;700' },
        { id: 'elmessiri',name:'El Messiri',        family: "'El Messiri', 'Segoe UI', sans-serif",     google: 'El+Messiri:wght@400;500;600;700' },
        { id: 'changa',   name: 'Changa',           family: "'Changa', 'Segoe UI', sans-serif",         google: 'Changa:wght@300;400;500;600;700;800' },
        { id: 'amiri',    name: 'Amiri (سيريف)',    family: "'Amiri', 'Segoe UI', serif",               google: 'Amiri:wght@400;700' },
        { id: 'system',   name: 'خط النظام',        family: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif", google: null }
    ];

    const FONT_WEIGHTS = [
        { id: '300', label: 'خفيف',     sample: 300 },
        { id: '400', label: 'عادي',     sample: 400 },
        { id: '500', label: 'متوسط',    sample: 500 },
        { id: '600', label: 'نصف غامق', sample: 600 },
        { id: '700', label: 'غامق',     sample: 700 },
        { id: '800', label: 'أكثر غمق', sample: 800 }
    ];

    const LINE_HEIGHTS = [
        { id: '1.3', label: 'ضيق',  preview: 1.3 },
        { id: '1.5', label: 'عادي', preview: 1.5 },
        { id: '1.8', label: 'واسع', preview: 1.8 }
    ];

    const MOBILE_BREAKPOINT = 768;
    const MAX_TOASTS = 4;

    /* ══════════ 2. STORAGE ══════════ */
    const ls = {
        get(key, fallback) {
            try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
        },
        set(key, value) {
            try { localStorage.setItem(key, String(value)); } catch {}
        }
    };

    (function migrate() {
        try {
            const oldTheme = localStorage.getItem('theme');
            if (oldTheme && !localStorage.getItem(KEYS.theme)) {
                localStorage.setItem(KEYS.theme, oldTheme);
            }
        } catch {}
    })();

    /* ══════════ 3. UTILITIES ══════════ */
    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function sanitizeHtml(html) {
        if (typeof html !== 'string') return '';
        let out = html;
        out = out.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script\s*>/gi, '');
        out = out.replace(/<(iframe|object|embed|style|link|meta|form|textarea|select)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
        out = out.replace(/<(iframe|object|embed|style|link|meta|form|input|button|textarea|select|base|frame|frameset|applet|param|svg|math)\b[^>]*\/?>/gi, '');
        out = out.replace(/\s+on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]*)/gi, '');
        out = out.replace(/\s+(href|src|xlink:href)\s*=\s*("[^"]*javascript:[^"]*"|'[^']*javascript:[^']*'|javascript:[^\s>]*)/gi, '');
        out = out.replace(/\s+style\s*=\s*"[^"]*expression\s*\([^"]*"/gi, '');
        out = out.replace(/\s+style\s*=\s*'[^']*expression\s*\([^']*'/gi, '');
        return out;
    }

    function looksLikeHtml(str) {
        return typeof str === 'string' && /<[a-z][\s\S]*>/i.test(str);
    }

    function fmtMoney(v, opts = {}) {
        if (v === null || v === undefined) return opts.fallback || '0.00';
        try {
            return Number(v).toLocaleString(opts.locale || 'en-EG', {
                minimumFractionDigits: opts.min ?? 2,
                maximumFractionDigits: opts.max ?? 2
            });
        } catch { return String(v); }
    }

    function fmtInt(v) {
        if (v === null || v === undefined) return 0;
        try { return Number(v).toLocaleString('en-EG'); } catch { return String(v); }
    }

    /* ══════════ 4. FONT LOADING (Lazy + Offline Safe) ══════════ */
    const loadedFonts = new Set();

    function loadFont(fontId) {
        const font = FONTS.find(f => f.id === fontId);
        if (!font || !font.google) return;
        if (loadedFonts.has(font.id)) return;

        // ✅ لو النت مقطوع، سجّل المحاولة واسكت (بدون أخطاء في الكونسول)
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            loadedFonts.add(font.id);
            return;
        }

        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${font.google}&display=swap`;
        link.dataset.appFont = font.id;
        document.head.appendChild(link);
        loadedFonts.add(font.id);
    }

    // ✅ Cairo preload اتشال — loadFont() بتتعامل معاه لوحده مع offline check

    /* ══════════ 5. TOASTS ══════════ */
    let toastContainer = null;
    const pendingToasts = [];
    const activeToasts = [];

    function getOrCreateToastContainer() {
        if (!document.body) return null;
        if (toastContainer && document.body.contains(toastContainer)) return toastContainer;
        toastContainer = document.querySelector('.app-toast-container');
        if (!toastContainer) {
            toastContainer = document.createElement('div');
            const pos = ls.get(KEYS.toastPos, DEFAULTS.toastPos);
            toastContainer.className = 'app-toast-container pos-' + pos;
            document.body.appendChild(toastContainer);
        }
        return toastContainer;
    }

    const ICONS = {
        success: 'fa-check', error: 'fa-times',
        warning: 'fa-exclamation', info: 'fa-info'
    };

    function notify(message, type = 'info', opts = {}) {
        if (!document.body) {
            pendingToasts.push([message, type, opts]);
            return;
        }
        type = ['success','error','warning','info'].includes(type) ? type : 'info';

        const now = Date.now();
        const existing = activeToasts.find(t =>
            t.message === message && t.type === type &&
            (now - t.created) < 2000 && t.el && t.el.parentNode
        );
        if (existing) {
            existing.count++;
            const badge = existing.el.querySelector('.count-badge');
            if (badge) {
                badge.style.display = 'inline-block';
                badge.textContent = '×' + existing.count;
            }
            existing.created = now;
            return existing.el;
        }

        if (activeToasts.length >= MAX_TOASTS) {
            const oldest = activeToasts.shift();
            if (oldest.el && oldest.el.parentNode) {
                oldest.el.classList.add('leaving');
                setTimeout(() => oldest.el.remove(), 300);
            }
        }

        const container = getOrCreateToastContainer();
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = 'app-toast ' + type;

        const duration = opts.duration ?? parseInt(ls.get(KEYS.toastDur, DEFAULTS.toastDur));
        const title = opts.title || '';
        const icon = opts.icon || ICONS[type];

        const isHtml = looksLikeHtml(message);
        const safeContent = isHtml ? sanitizeHtml(message) : escapeHtml(message);

        toast.innerHTML = `
            <div class="icon"><i class="fas ${icon}"></i></div>
            <div class="content">
                <strong ${title ? '' : 'style="display:none;"'}>
                    ${title ? escapeHtml(title) : ''}
                    <span class="count-badge" style="display:none;"></span>
                </strong>
                <div>${safeContent}</div>
            </div>
        `;
        container.appendChild(toast);

        const entry = { el: toast, message, type, created: now, count: 1 };
        activeToasts.push(entry);

        const remove = () => {
            if (!toast.parentNode) return;
            toast.classList.add('leaving');
            const idx = activeToasts.indexOf(entry);
            if (idx > -1) activeToasts.splice(idx, 1);
            setTimeout(() => toast.remove(), 300);
        };

        if (duration > 0) {
            let timer = setTimeout(remove, duration);
            toast.addEventListener('mouseenter', () => clearTimeout(timer));
            toast.addEventListener('mouseleave', () => { timer = setTimeout(remove, 1500); });
        }
        toast.addEventListener('click', remove);
        return toast;
    }

    /* ══════════ 6. API HELPER ══════════ */
    async function fetchJSON(url, options = {}, attempt = 1) {
        try {
            const res = await fetch(url, {
                credentials: 'include',
                headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
                ...options
            });

            if (res.status === 401 || res.status === 403) {
                notify('انتهت الجلسة، جاري إعادة التوجيه...', 'error');
                setTimeout(() => { window.location.href = '../index.html'; }, 1500);
                throw new Error('غير مصرح');
            }

            if (res.status >= 500 && attempt < 3 && options._noRetry !== true) {
                await new Promise(r => setTimeout(r, 500 * attempt));
                return fetchJSON(url, options, attempt + 1);
            }

            if (!res.ok) {
                let msg = `خطأ (${res.status})`;
                try {
                    const rawText = await res.text();
                    if (rawText) {
                        try {
                            const data = JSON.parse(rawText);
                            msg = data.message || data.error || data.detail || rawText || msg;
                        } catch {
                            msg = rawText;
                        }
                    }
                } catch {}

                switch (res.status) {
                    case 400: msg = `بيانات غير صالحة: ${msg}`; break;
                    case 404: msg = `العنصر غير موجود: ${msg}`; break;
                    case 409: msg = `تعارض في البيانات: ${msg}`; break;
                    case 500: msg = `خطأ في السيرفر: ${msg}`; break;
                }
                throw new Error(msg);
            }

            if (res.status === 204) return null;

            const text = await res.text();
            if (!text) return null;

            try {
                return JSON.parse(text);
            } catch {
                return text;
            }
        } catch (err) {
            if (err instanceof TypeError && attempt < 3) {
                await new Promise(r => setTimeout(r, 500 * attempt));
                return fetchJSON(url, options, attempt + 1);
            }
            throw err;
        }
    }

    /* ══════════ 7. DIALOGS ══════════ */
    async function confirm({ title, text, html, confirmText = 'تأكيد',
                             cancelText = 'إلغاء', danger = false, icon = null }) {
        if (typeof Swal === 'undefined') {
            return window.confirm(title || text || 'هل أنت متأكد؟');
        }
        const finalIcon = icon || (danger ? 'warning' : 'question');
        const r = await Swal.fire({
            title, text, html, icon: finalIcon,
            showCancelButton: true,
            confirmButtonText: confirmText,
            cancelButtonText: cancelText,
            confirmButtonColor: danger ? '#bf616a' : undefined,
            reverseButtons: true, focusCancel: true,
            customClass: { confirmButton: danger ? 'btn-danger-swal' : '' }
        });
        return r.isConfirmed;
    }

    async function alert({ title, text, html, icon = 'info', confirmText = 'حسناً' }) {
        if (typeof Swal === 'undefined') {
            window.alert(title || text || html || '');
            return;
        }
        await Swal.fire({ title, text, html, icon, confirmButtonText: confirmText });
    }

    /* ══════════ 8. APPLIERS ══════════ */
    function applyTheme(theme) {
        document.documentElement.setAttribute('data-theme', theme);
        if (document.body) document.body.setAttribute('data-theme', theme);
        document.dispatchEvent(new CustomEvent('app:themeChanged', { detail: { theme } }));
    }

    function applyFontSize(sizeId) {
        const fs = FONT_SIZES.find(f => f.id === sizeId) || FONT_SIZES[1];
        document.documentElement.style.fontSize = fs.px;
    }

    function applyFontFamily(fontId) {
        const font = FONTS.find(f => f.id === fontId) || FONTS[0];
        loadFont(fontId);
        document.documentElement.style.setProperty('--app-font-family', font.family);
    }

    function applyFontWeight(weight) {
        document.documentElement.style.setProperty('--app-font-weight', String(weight));
    }

    function applyLineHeight(lh) {
        document.documentElement.style.setProperty('--app-line-height', String(lh));
    }

    function applyToastPosition(posId) {
        const pos = TOAST_POSITIONS.find(p => p.id === posId) || TOAST_POSITIONS[0];
        const container = getOrCreateToastContainer();
        if (container) container.className = 'app-toast-container pos-' + pos.id;
    }

    function applyReduceMotion(enabled) {
        if (document.body) document.body.classList.toggle('reduce-motion', !!enabled);
    }

    function applySidebarState(collapsed) {
        if (!document.body) return;
        if (window.innerWidth <= MOBILE_BREAKPOINT) {
            document.body.classList.remove('sidebar-collapsed');
            return;
        }
        document.body.classList.toggle('sidebar-collapsed', !!collapsed);
        document.dispatchEvent(new CustomEvent('app:sidebarChanged', { detail: { collapsed: !!collapsed } }));
    }

    function applyAutoDarkMode() {
        if (!localStorage.getItem(KEYS.theme)) {
            const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
            if (prefersDark) {
                ls.set(KEYS.theme, 'nord-dark');
            }
        }
    }

    try { applyAutoDarkMode(); } catch (e) {}
    try { applyTheme(ls.get(KEYS.theme, DEFAULTS.theme)); } catch (e) {}
    try { applyFontSize(ls.get(KEYS.fontSize, DEFAULTS.fontSize)); } catch (e) {}
    try { applyFontFamily(ls.get(KEYS.fontFamily, DEFAULTS.fontFamily)); } catch (e) {}
    try { applyFontWeight(ls.get(KEYS.fontWeight, DEFAULTS.fontWeight)); } catch (e) {}
    try { applyLineHeight(ls.get(KEYS.lineHeight, DEFAULTS.lineHeight)); } catch (e) {}

    /* ══════════ 9. SIDEBAR TOGGLE ══════════ */
    function initSidebarToggle() {
        const sidebar = document.querySelector('.sidebar');
        if (!sidebar) return;
        if (document.querySelector('.sidebar-toggle')) return;

        const topBar = document.querySelector('.top-bar');
        const topBarRight = document.querySelector('.top-bar-right');
        const mount = topBarRight || topBar;
        if (!mount) return;

        const btn = document.createElement('button');
        btn.className = 'sidebar-toggle';
        btn.type = 'button';
        btn.setAttribute('aria-label', 'تبديل القائمة الجانبية');
        btn.title = 'القائمة';
        btn.innerHTML = '<i class="fas fa-bars"></i>';
        mount.insertBefore(btn, mount.firstChild);

        const overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        document.body.appendChild(overlay);

        const isMobile = () => window.innerWidth <= MOBILE_BREAKPOINT;

        if (!isMobile()) {
            const collapsed = ls.get(KEYS.sidebarCollapsed, 'false') === 'true';
            applySidebarState(collapsed);
        }

        function updateBtnIcon() {
            if (isMobile()) {
                const isOpen = document.body.classList.contains('sidebar-open');
                btn.innerHTML = `<i class="fas fa-${isOpen ? 'times' : 'bars'}"></i>`;
                btn.title = isOpen ? 'إغلاق القائمة' : 'فتح القائمة';
            } else {
                const isCollapsed = document.body.classList.contains('sidebar-collapsed');
                btn.innerHTML = `<i class="fas fa-${isCollapsed ? 'indent' : 'outdent'}"></i>`;
                btn.title = isCollapsed ? 'توسيع القائمة' : 'تصغير القائمة';
            }
        }

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (isMobile()) {
                document.body.classList.toggle('sidebar-open');
            } else {
                const nowCollapsed = !document.body.classList.contains('sidebar-collapsed');
                applySidebarState(nowCollapsed);
                ls.set(KEYS.sidebarCollapsed, String(nowCollapsed));
            }
            setTimeout(updateBtnIcon, 50);
        });

        overlay.addEventListener('click', () => {
            document.body.classList.remove('sidebar-open');
            updateBtnIcon();
        });

        sidebar.querySelectorAll('.nav-item, .logout-btn').forEach(item => {
            item.addEventListener('click', () => {
                if (isMobile()) {
                    document.body.classList.remove('sidebar-open');
                    updateBtnIcon();
                }
            });
        });

        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                if (!isMobile()) {
                    document.body.classList.remove('sidebar-open');
                    const collapsed = ls.get(KEYS.sidebarCollapsed, 'false') === 'true';
                    applySidebarState(collapsed);
                } else {
                    document.body.classList.remove('sidebar-collapsed');
                }
                updateBtnIcon();
            }, 150);
        });

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                document.body.classList.remove('sidebar-open');
                updateBtnIcon();
            }
        });

        document.addEventListener('app:sidebarChanged', updateBtnIcon);
        updateBtnIcon();
    }

    /* ══════════ 10. DISPLAY SETTINGS UI ══════════ */
    function buildDisplaySettingsUI() {
        const mount = document.querySelector('[data-display-settings]')
                   || document.querySelector('.top-bar-actions');
        if (!mount) return;
        if (mount.querySelector('.display-settings-container')) return;

        const lightThemes = THEMES.filter(t => !t.isDark);
        const darkThemes  = THEMES.filter(t =>  t.isDark);

        const container = document.createElement('div');
        container.className = 'display-settings-container';
        container.innerHTML = `
            <button class="display-settings-btn" type="button" aria-label="إعدادات العرض" title="إعدادات العرض">
                <i class="fas fa-cog"></i>
            </button>
            <div class="display-settings-panel" role="dialog" aria-label="إعدادات العرض">
                <div class="dsp-section">
                    <div class="dsp-title">
                        <i class="fas fa-palette"></i> الثيم
                        <span class="dsp-theme-count" id="dspThemeCount">${THEMES.length}</span>
                    </div>
                    <div class="dsp-search" id="dspSearchWrap">
                        <input type="text" id="dspSearchInput" placeholder="ابحث عن ثيم..." autocomplete="off">
                        <i class="fas fa-search search-icon"></i>
                        <button class="dsp-clear" id="dspSearchClear" type="button" aria-label="مسح">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                    <div class="dsp-tabs" id="dspTabs">
                        <button class="dsp-tab active" data-filter="all" type="button">
                            <i class="fas fa-th"></i> الكل <span class="count">${THEMES.length}</span>
                        </button>
                        <button class="dsp-tab" data-filter="light" type="button">
                            <i class="fas fa-sun"></i> فاتحة <span class="count">${lightThemes.length}</span>
                        </button>
                        <button class="dsp-tab" data-filter="dark" type="button">
                            <i class="fas fa-moon"></i> داكنة <span class="count">${darkThemes.length}</span>
                        </button>
                    </div>
                    <div class="dsp-themes-grid" id="dspThemes"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-title"><i class="fas fa-text-height"></i> حجم الخط</div>
                    <div class="dsp-font-grid" id="dspFontSizes"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-title"><i class="fas fa-font"></i> نوع الخط</div>
                    <div class="dsp-fonts-grid" id="dspFonts"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-title"><i class="fas fa-bold"></i> سمك الخط</div>
                    <div class="dsp-weight-grid" id="dspWeights"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-title"><i class="fas fa-arrows-up-down"></i> تباعد الأسطر</div>
                    <div class="dsp-lineheight-grid" id="dspLineHeights"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-title"><i class="fas fa-bell"></i> موضع التنبيهات</div>
                    <div class="dsp-radio-group" id="dspToastPos"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-title"><i class="fas fa-clock"></i> مدة التنبيه</div>
                    <div class="dsp-radio-group" id="dspToastDur"></div>
                </div>

                <div class="dsp-section">
                    <div class="dsp-toggle-row">
                        <label><i class="fas fa-wind"></i> تقليل الحركة</label>
                        <button type="button" class="dsp-switch" id="dspReduceMotion"></button>
                    </div>
                </div>

                <div class="dsp-section">
                    <button class="dsp-reset-btn" type="button" id="dspReset">
                        <i class="fas fa-undo"></i> إعادة التعيين
                    </button>
                </div>
            </div>
        `;
        mount.prepend(container);

        const btn             = container.querySelector('.display-settings-btn');
        const panel           = container.querySelector('.display-settings-panel');
        const themesEl        = container.querySelector('#dspThemes');
        const themeCountEl    = container.querySelector('#dspThemeCount');
        const searchWrap      = container.querySelector('#dspSearchWrap');
        const searchInput     = container.querySelector('#dspSearchInput');
        const searchClear     = container.querySelector('#dspSearchClear');
        const tabsEl          = container.querySelector('#dspTabs');
        const fontSizesEl     = container.querySelector('#dspFontSizes');
        const fontsGrid       = container.querySelector('#dspFonts');
        const weightsGrid     = container.querySelector('#dspWeights');
        const lineHeightsGrid = container.querySelector('#dspLineHeights');
        const posEl           = container.querySelector('#dspToastPos');
        const durEl           = container.querySelector('#dspToastDur');
        const motionEl        = container.querySelector('#dspReduceMotion');
        const resetBtn        = container.querySelector('#dspReset');

        let currentFilter = 'all';
        let currentSearch = '';

        function getFilteredThemes() {
            const q = currentSearch.toLowerCase().trim();
            return THEMES.filter(t => {
                if (currentFilter === 'light' && t.isDark) return false;
                if (currentFilter === 'dark' && !t.isDark) return false;
                if (q && !t.name.toLowerCase().includes(q) && !t.id.toLowerCase().includes(q)) return false;
                return true;
            });
        }

        function renderThemes() {
            const filtered = getFilteredThemes();
            const selectedTheme = ls.get(KEYS.theme, DEFAULTS.theme);
            if (filtered.length === 0) {
                themesEl.innerHTML = `
                    <div class="dsp-empty">
                        <i class="fas fa-search"></i>
                        <strong>لا توجد نتائج</strong>
                        لم يتم العثور على ثيم مطابق
                    </div>
                `;
            } else {
                themesEl.innerHTML = filtered.map(t => `
                    <button class="dsp-theme-item ${t.id === selectedTheme ? 'active' : ''}"
                            data-theme="${t.id}" type="button">
                        <span class="dot" style="background:${t.color}"></span>
                        <span class="name">${t.name}</span>
                    </button>
                `).join('');
            }
            if (themeCountEl) {
                themeCountEl.textContent = filtered.length === THEMES.length
                    ? THEMES.length
                    : `${filtered.length} / ${THEMES.length}`;
            }
        }

        fontSizesEl.innerHTML = FONT_SIZES.map(f => `
            <button class="dsp-font-btn" data-size="${f.id}" type="button">
                <span class="letter" style="font-size:${f.sample}">A</span>
                <span class="label">${f.label}</span>
            </button>
        `).join('');

        fontsGrid.innerHTML = FONTS.map(f => `
            <button class="dsp-font-item" data-font="${f.id}" type="button"
                    style="--font-preview: ${f.family};">
                <span class="font-name" style="font-family:${f.family};">${f.name}</span>
                <span class="font-sample" style="font-family:${f.family};">أب</span>
            </button>
        `).join('');

        weightsGrid.innerHTML = FONT_WEIGHTS.map(w => `
            <button class="dsp-weight-btn" data-weight="${w.id}" type="button">
                <span class="sample" style="--weight-preview:${w.sample};font-weight:${w.sample};">أب</span>
                <span class="num">${w.id}</span>
            </button>
        `).join('');

        lineHeightsGrid.innerHTML = LINE_HEIGHTS.map(lh => `
            <button class="dsp-lh-btn" data-lh="${lh.id}" type="button">
                <span class="preview" style="--lh-preview:${lh.preview};line-height:${lh.preview};">نص<br>تجريبي</span>
                <span class="num">${lh.label}</span>
            </button>
        `).join('');

        posEl.innerHTML = TOAST_POSITIONS.map(p => `
            <button class="dsp-radio-btn" data-pos="${p.id}" type="button">
                <i class="fas ${p.icon}"></i> ${p.label}
            </button>
        `).join('');

        const durations = [
            { id: '2000', label: '2 ث' },
            { id: '4000', label: '4 ث' },
            { id: '6000', label: '6 ث' },
            { id: '0',    label: 'يدوي' }
        ];
        durEl.innerHTML = durations.map(d => `
            <button class="dsp-radio-btn" data-dur="${d.id}" type="button">${d.label}</button>
        `).join('');

        function syncUI() {
            const theme        = ls.get(KEYS.theme, DEFAULTS.theme);
            const fontSize     = ls.get(KEYS.fontSize, DEFAULTS.fontSize);
            const fontFamily   = ls.get(KEYS.fontFamily, DEFAULTS.fontFamily);
            const fontWeight   = ls.get(KEYS.fontWeight, DEFAULTS.fontWeight);
            const lineHeight   = ls.get(KEYS.lineHeight, DEFAULTS.lineHeight);
            const toastPos     = ls.get(KEYS.toastPos, DEFAULTS.toastPos);
            const toastDur     = ls.get(KEYS.toastDur, String(DEFAULTS.toastDur));
            const reduceMotion = ls.get(KEYS.reduceMotion, 'false') === 'true';

            themesEl.querySelectorAll('.dsp-theme-item').forEach(el =>
                el.classList.toggle('active', el.dataset.theme === theme));
            fontSizesEl.querySelectorAll('.dsp-font-btn').forEach(el =>
                el.classList.toggle('active', el.dataset.size === fontSize));
            fontsGrid.querySelectorAll('.dsp-font-item').forEach(el =>
                el.classList.toggle('active', el.dataset.font === fontFamily));
            weightsGrid.querySelectorAll('.dsp-weight-btn').forEach(el =>
                el.classList.toggle('active', el.dataset.weight === fontWeight));
            lineHeightsGrid.querySelectorAll('.dsp-lh-btn').forEach(el =>
                el.classList.toggle('active', el.dataset.lh === lineHeight));
            posEl.querySelectorAll('.dsp-radio-btn').forEach(el =>
                el.classList.toggle('active', el.dataset.pos === toastPos));
            durEl.querySelectorAll('.dsp-radio-btn').forEach(el =>
                el.classList.toggle('active', el.dataset.dur === toastDur));
            motionEl.classList.toggle('active', reduceMotion);
        }

        btn.addEventListener('click', e => {
            e.stopPropagation();
            panel.classList.toggle('open');
            if (panel.classList.contains('open')) {
                setTimeout(() => searchInput.focus(), 100);
            }
        });

        themesEl.addEventListener('click', e => {
            const item = e.target.closest('.dsp-theme-item');
            if (!item) return;
            ls.set(KEYS.theme, item.dataset.theme);
            applyTheme(item.dataset.theme);
            syncUI();
        });

        searchInput.addEventListener('input', function () {
            currentSearch = this.value;
            searchWrap.classList.toggle('has-value', !!this.value);
            renderThemes();
        });
        searchInput.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                if (searchInput.value) {
                    searchInput.value = '';
                    currentSearch = '';
                    searchWrap.classList.remove('has-value');
                    renderThemes();
                } else {
                    panel.classList.remove('open');
                }
            }
        });
        searchClear.addEventListener('click', () => {
            searchInput.value = '';
            currentSearch = '';
            searchWrap.classList.remove('has-value');
            renderThemes();
            searchInput.focus();
        });

        tabsEl.addEventListener('click', e => {
            const tab = e.target.closest('.dsp-tab');
            if (!tab) return;
            tabsEl.querySelectorAll('.dsp-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFilter = tab.dataset.filter;
            renderThemes();
        });

        fontSizesEl.addEventListener('click', e => {
            const item = e.target.closest('.dsp-font-btn');
            if (!item) return;
            ls.set(KEYS.fontSize, item.dataset.size);
            applyFontSize(item.dataset.size);
            syncUI();
        });

        fontsGrid.addEventListener('click', e => {
            const item = e.target.closest('.dsp-font-item');
            if (!item) return;
            ls.set(KEYS.fontFamily, item.dataset.font);
            applyFontFamily(item.dataset.font);
            syncUI();
        });

        weightsGrid.addEventListener('click', e => {
            const item = e.target.closest('.dsp-weight-btn');
            if (!item) return;
            ls.set(KEYS.fontWeight, item.dataset.weight);
            applyFontWeight(item.dataset.weight);
            syncUI();
        });

        lineHeightsGrid.addEventListener('click', e => {
            const item = e.target.closest('.dsp-lh-btn');
            if (!item) return;
            ls.set(KEYS.lineHeight, item.dataset.lh);
            applyLineHeight(item.dataset.lh);
            syncUI();
        });

        posEl.addEventListener('click', e => {
            const item = e.target.closest('.dsp-radio-btn');
            if (!item) return;
            ls.set(KEYS.toastPos, item.dataset.pos);
            applyToastPosition(item.dataset.pos);
            syncUI();
        });

        durEl.addEventListener('click', e => {
            const item = e.target.closest('.dsp-radio-btn');
            if (!item) return;
            ls.set(KEYS.toastDur, item.dataset.dur);
            syncUI();
        });

        motionEl.addEventListener('click', () => {
            const current = ls.get(KEYS.reduceMotion, 'false') === 'true';
            const next = !current;
            ls.set(KEYS.reduceMotion, String(next));
            applyReduceMotion(next);
            syncUI();
        });

        resetBtn.addEventListener('click', () => {
            Object.entries(DEFAULTS).forEach(([k, v]) => {
                if (k === 'sidebarCollapsed') return;
                ls.set(KEYS[k], String(v));
            });
            ls.set(KEYS.recentPages, '[]');
            applyTheme(DEFAULTS.theme);
            applyFontSize(DEFAULTS.fontSize);
            applyFontFamily(DEFAULTS.fontFamily);
            applyFontWeight(DEFAULTS.fontWeight);
            applyLineHeight(DEFAULTS.lineHeight);
            applyToastPosition(DEFAULTS.toastPos);
            applyReduceMotion(DEFAULTS.reduceMotion);
            currentFilter = 'all';
            currentSearch = '';
            searchInput.value = '';
            searchWrap.classList.remove('has-value');
            tabsEl.querySelectorAll('.dsp-tab').forEach(t =>
                t.classList.toggle('active', t.dataset.filter === 'all'));
            renderThemes();
            syncUI();
            notify('تم استرجاع الإعدادات الافتراضية', 'info');
        });

        document.addEventListener('click', e => {
            if (!container.contains(e.target)) panel.classList.remove('open');
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') panel.classList.remove('open');
        });

        renderThemes();
        syncUI();
    }

    /* ══════════ 11. AUTO ENHANCEMENTS ══════════ */
    function animateStats() {
        const statValues = document.querySelectorAll('.stat-value[data-animate]');
        statValues.forEach(el => {
            const text = el.textContent.trim();
            const num = parseFloat(text.replace(/[^\d.-]/g, ''));
            if (isNaN(num) || num === 0) return;
            const duration = 800;
            const start = performance.now();
            function step(t) {
                const progress = Math.min((t - start) / duration, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                const current = num * eased;
                el.textContent = text.replace(/[\d.,]+/, current.toFixed(num % 1 !== 0 ? 2 : 0));
                if (progress < 1) requestAnimationFrame(step);
                else el.textContent = text;
            }
            requestAnimationFrame(step);
        });
    }

    function autoResizeTextareas() {
        document.querySelectorAll('textarea').forEach(textarea => {
            if (textarea.dataset.autoResizeDone === '1') return;
            textarea.dataset.autoResizeDone = '1';
            textarea.classList.add('auto-resize');
            const resize = () => {
                textarea.style.height = 'auto';
                textarea.style.height = Math.min(textarea.scrollHeight, 300) + 'px';
            };
            textarea.addEventListener('input', resize);
            resize();
        });
    }

    function preventDoubleSubmit() {
        document.querySelectorAll('form').forEach(form => {
            if (form.dataset.dsBound === '1') return;
            form.dataset.dsBound = '1';
            form.addEventListener('submit', () => {
                const btns = form.querySelectorAll('button[type="submit"], button:not([type])');
                btns.forEach(btn => {
                    if (!btn.disabled) {
                        setTimeout(() => { btn.disabled = true; }, 0);
                        setTimeout(() => {
                            if (btn.isConnected) btn.disabled = false;
                        }, 8000);
                    }
                });
            }, true);
        });
    }

    function enhanceTables() {
        document.querySelectorAll('table').forEach(tbl => {
            if (tbl.dataset.enhanced === '1') return;
            tbl.dataset.enhanced = '1';
            tbl.classList.add('auto-zebra');
        });
    }

    function detectPage() {
        if (!document.body) return;
        const path = window.location.pathname;
        const filename = path.split('/').pop().replace(/\.html?$/i, '');
        document.body.setAttribute('data-page', filename || 'root');
        document.body.setAttribute('data-page-full', path);

        try {
            if (filename && filename !== 'index') {
                let recent = [];
                try { recent = JSON.parse(ls.get(KEYS.recentPages, '[]')); } catch { recent = []; }
                recent = recent.filter(p => p.path !== path);
                recent.unshift({ path, name: filename, time: Date.now() });
                recent = recent.slice(0, 10);
                ls.set(KEYS.recentPages, JSON.stringify(recent));
            }
        } catch {}
    }

    function initScrollToTop() {
        if (!document.body) return;
        if (document.querySelector('.scroll-nav')) return;

        const nav = document.createElement('div');
        nav.className = 'scroll-nav';
        nav.innerHTML = `
            <button class="scroll-nav-btn top-btn" type="button"
                    aria-label="الرجوع للأعلى" title="الرجوع للأعلى">
                <i class="fas fa-arrow-up"></i>
            </button>
            <button class="scroll-nav-btn bottom-btn" type="button"
                    aria-label="الذهاب للأسفل" title="الذهاب للأسفل">
                <i class="fas fa-arrow-down"></i>
            </button>
        `;
        document.body.appendChild(nav);

        const topBtn = nav.querySelector('.top-btn');
        const bottomBtn = nav.querySelector('.bottom-btn');

        const scrollTargets = ['.main-content', document.scrollingElement || document.documentElement];

        function getTargetEl(t) {
            return typeof t === 'string' ? document.querySelector(t) : t;
        }

        function getScrollInfo() {
            let best = { top: 0, height: 0, client: 0 };
            scrollTargets.forEach(t => {
                const el = getTargetEl(t);
                if (!el) return;
                const sh = el.scrollHeight || 0;
                const ch = el.clientHeight || 0;
                if (sh > best.height) {
                    best = { top: el.scrollTop || 0, height: sh, client: ch };
                }
            });
            return {
                scrollTop: best.top,
                scrollHeight: best.height,
                clientHeight: best.client,
                canScroll: best.height > best.client + 5
            };
        }

        function updateButtons() {
            const info = getScrollInfo();

            if (!info.canScroll) {
                topBtn.classList.remove('show');
                bottomBtn.classList.remove('show');
                return;
            }

            const threshold = 80;
            const atTop = info.scrollTop <= threshold;
            const atBottom = info.scrollTop + info.clientHeight >= info.scrollHeight - threshold;

            topBtn.classList.toggle('show', !atTop);
            bottomBtn.classList.toggle('show', !atBottom);
        }

        function smoothScrollTo(target) {
            scrollTargets.forEach(t => {
                const el = getTargetEl(t);
                if (!el || !el.scrollTo) return;
                el.scrollTo({ top: target, behavior: 'smooth' });
            });
        }

        topBtn.addEventListener('click', () => smoothScrollTo(0));
        bottomBtn.addEventListener('click', () => {
            const info = getScrollInfo();
            smoothScrollTo(info.scrollHeight);
        });

        scrollTargets.forEach(t => {
            const el = getTargetEl(t);
            if (el) el.addEventListener('scroll', updateButtons, { passive: true });
        });
        window.addEventListener('scroll', updateButtons, { passive: true });
        window.addEventListener('resize', updateButtons, { passive: true });

        try {
            const observer = new MutationObserver(() => {
                clearTimeout(window.__scrollNavTimer);
                window.__scrollNavTimer = setTimeout(updateButtons, 200);
            });
            observer.observe(document.body, { childList: true, subtree: true });
        } catch (e) {}

        setTimeout(updateButtons, 300);
        updateButtons();
    }

    /* ══════════ 12. PUBLIC API ══════════ */
    Object.assign(window.App, {
        notify,
        success: (msg, opts) => notify(msg, 'success', opts),
        error:   (msg, opts) => notify(msg, 'error', opts),
        warning: (msg, opts) => notify(msg, 'warning', opts),
        info:    (msg, opts) => notify(msg, 'info', opts),
        confirm, alert, fetch: fetchJSON,
        escapeHtml, fmtMoney, fmtInt,
        sanitizeHtml,
        setTheme: (t) => { ls.set(KEYS.theme, t); applyTheme(t); },
        getTheme: () => ls.get(KEYS.theme, DEFAULTS.theme),
        getThemeMeta: (id) => THEMES.find(t => t.id === (id || ls.get(KEYS.theme, DEFAULTS.theme))),
        getThemePair: (id) => THEME_PAIRS[id || ls.get(KEYS.theme, DEFAULTS.theme)] || null,
        isDark: (id) => {
            const t = THEMES.find(x => x.id === (id || ls.get(KEYS.theme, DEFAULTS.theme)));
            return t ? t.isDark : false;
        },
        setFontFamily: (f) => { ls.set(KEYS.fontFamily, f); applyFontFamily(f); },
        setFontWeight: (w) => { ls.set(KEYS.fontWeight, w); applyFontWeight(w); },
        setLineHeight: (lh) => { ls.set(KEYS.lineHeight, lh); applyLineHeight(lh); },
        setFontSize: (s) => { ls.set(KEYS.fontSize, s); applyFontSize(s); },
        getFontFamily: () => ls.get(KEYS.fontFamily, DEFAULTS.fontFamily),
        getFontWeight: () => ls.get(KEYS.fontWeight, DEFAULTS.fontWeight),
        getLineHeight: () => ls.get(KEYS.lineHeight, DEFAULTS.lineHeight),
        getFontSize: () => ls.get(KEYS.fontSize, DEFAULTS.fontSize),
        toggleSidebar: () => {
            if (window.innerWidth <= MOBILE_BREAKPOINT) {
                document.body.classList.toggle('sidebar-open');
            } else {
                const nowCollapsed = !document.body.classList.contains('sidebar-collapsed');
                applySidebarState(nowCollapsed);
                ls.set(KEYS.sidebarCollapsed, String(nowCollapsed));
            }
        },
        collapseSidebar: () => { applySidebarState(true); ls.set(KEYS.sidebarCollapsed, 'true'); },
        expandSidebar:   () => { applySidebarState(false); ls.set(KEYS.sidebarCollapsed, 'false'); },
        getRecentPages: () => {
            try { return JSON.parse(ls.get(KEYS.recentPages, '[]')); } catch { return []; }
        },
        applyTheme, applyFontSize, applyFontFamily, applyFontWeight, applyLineHeight,

        isGeneratedTheme: () => false,
        generateThemeVariables: () => ({}),

        storage: {
            get: (k, fallback) => ls.get('app.' + k, fallback),
            set: (k, v) => ls.set('app.' + k, v)
        },
        THEMES, FONT_SIZES, TOAST_POSITIONS, DEFAULTS, FONTS, FONT_WEIGHTS, LINE_HEIGHTS,
        THEME_PAIRS, CSS_THEMES
    });

    if (typeof window.showToast === 'undefined') {
        window.showToast = (msg, type = 'success') => notify(msg, type);
    }

    /* ══════════ 13. BOOT ══════════ */
    function init() {
        while (pendingToasts.length) {
            const args = pendingToasts.shift();
            try { notify(...args); } catch (e) { console.error('[App] pending toast:', e); }
        }

        try { detectPage(); } catch (e) { console.error('[App] detectPage:', e); }

        try { initSidebarToggle(); } catch (e) { console.error('[App] sidebar:', e); }
        try { buildDisplaySettingsUI(); } catch (e) { console.error('[App] settings:', e); }

        try { applyToastPosition(ls.get(KEYS.toastPos, DEFAULTS.toastPos)); } catch (e) {}
        try { applyReduceMotion(ls.get(KEYS.reduceMotion, 'false') === 'true'); } catch (e) {}

        try { autoResizeTextareas(); } catch (e) {}
        try { preventDoubleSubmit(); } catch (e) {}
        try { enhanceTables(); } catch (e) {}
        try { initScrollToTop(); } catch (e) {}

        try {
            const observer = new MutationObserver(() => {
                const stats = document.querySelectorAll('.stat-value:not([data-animate])');
                if (stats.length) {
                    stats.forEach(el => el.setAttribute('data-animate', '1'));
                    animateStats();
                }
            });
            observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        } catch (e) {}

        window.App._ready = true;
        const queue = window.App._queue || [];
        window.App._queue = [];
        queue.forEach(fn => { try { fn(); } catch (e) { console.error('[App] queued:', e); } });

        document.dispatchEvent(new CustomEvent('app:ready'));
        console.log('[App] Ready — 50 CSS themes + fonts + enhancements');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();