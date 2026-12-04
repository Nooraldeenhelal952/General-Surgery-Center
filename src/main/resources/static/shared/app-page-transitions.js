/* ═══════════════════════════════════════════════════════════════
   APP-PAGE-TRANSITIONS.JS v4.0 — 3-Phase Navigation
   — Exit → Navigate → Entry (with directional support)
   — 11 entry + 13 exit animations
   — 3 sliders: nav delay + anim duration + exit duration
   — 8 navigation sounds + synchronous playback
   ═══════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (!window.App) {
        console.warn('[PageTransitions] window.App not loaded — aborting');
        return;
    }

    /* ══════════ 1. CONFIG ══════════ */
    const K = {
        enabled:      'app.pageTransitionEnabled',
        animStyle:    'app.pageAnimStyle',
        soundOn:      'app.pageSoundEnabled',
        soundVol:     'app.pageSoundVolume',
        soundStyle:   'app.pageSoundStyle',
        navDelay:     'app.pageNavDelay',
        animDuration: 'app.pageAnimDuration',
        exitDuration: 'app.pageExitDuration'
    };

    const DEFAULTS = {
        enabled:      'true',
        animStyle:    'fade-lift',
        soundOn:      'true',
        soundVol:     '0.5',
        soundStyle:   'swoosh',
        navDelay:     '30',
        animDuration: '350',
        exitDuration: '400'
    };

    const ANIM_STYLES = [
        { id: 'fade-lift', label: 'Fade Lift',  icon: 'fa-arrow-up' },
        { id: 'slide',     label: 'Slide ←',    icon: 'fa-arrow-left' },
        { id: 'slide-up',  label: 'Slide ↑',    icon: 'fa-arrow-down' },
        { id: 'zoom',      label: 'Zoom In',    icon: 'fa-search-plus' },
        { id: 'zoom-out',  label: 'Zoom Out',   icon: 'fa-search-minus' },
        { id: 'flip',      label: 'Flip 3D',    icon: 'fa-sync-alt' },
        { id: 'blur',      label: 'Blur',       icon: 'fa-eye' },
        { id: 'bounce',    label: 'Bounce',     icon: 'fa-basketball-ball' },
        { id: 'shutter',   label: 'Shutter',    icon: 'fa-window-maximize' },
        { id: 'rotate',    label: 'Rotate',     icon: 'fa-undo' },
        { id: 'none',      label: 'بدون',       icon: 'fa-minus' }
    ];

    const SOUND_STYLES = [
        { id: 'swoosh', label: 'Swoosh',  icon: 'fa-wind' },
        { id: 'click',  label: 'Click',   icon: 'fa-mouse-pointer' },
        { id: 'pop',    label: 'Pop',     icon: 'fa-circle' },
        { id: 'whoosh', label: 'Whoosh',  icon: 'fa-cloud' },
        { id: 'tick',   label: 'Tick',    icon: 'fa-clock' },
        { id: 'chime',  label: 'Chime',   icon: 'fa-bell' },
        { id: 'pulse',  label: 'Pulse',   icon: 'fa-wave-square' },
        { id: 'random', label: 'عشوائي',  icon: 'fa-shuffle' }
    ];

    /* ══════════ 2. UTILS ══════════ */
    const get = (k, fb) => { try { return localStorage.getItem(k) ?? fb; } catch { return fb; } };
    const set = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };

    const prefersReducedMotion = () =>
        window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isEnabled = () => get(K.enabled, DEFAULTS.enabled) === 'true';

    const currentStyle = () => {
        const s = get(K.animStyle, DEFAULTS.animStyle);
        return ANIM_STYLES.some(x => x.id === s) ? s : DEFAULTS.animStyle;
    };

    const currentSoundStyle = () => {
        const s = get(K.soundStyle, DEFAULTS.soundStyle);
        return SOUND_STYLES.some(x => x.id === s) ? s : DEFAULTS.soundStyle;
    };

    const getNavDelay = () => {
        const v = parseInt(get(K.navDelay, DEFAULTS.navDelay), 10);
        return isNaN(v) ? 30 : Math.max(0, Math.min(300, v));
    };

    const getAnimDuration = () => {
        const v = parseInt(get(K.animDuration, DEFAULTS.animDuration), 10);
        return isNaN(v) ? 350 : Math.max(0, Math.min(800, v));
    };

    const getExitDuration = () => {
        const v = parseInt(get(K.exitDuration, DEFAULTS.exitDuration), 10);
        return isNaN(v) ? 400 : Math.max(100, Math.min(800, v));
    };

    function applyAnimDuration() {
        document.documentElement.style.setProperty(
            '--page-anim-duration',
            getAnimDuration() + 'ms'
        );
    }

    function applyExitDuration() {
        document.documentElement.style.setProperty(
            '--page-exit-duration',
            getExitDuration() + 'ms'
        );
    }

    function clearPending() {
        document.documentElement.classList.remove('page-transitions-pending');
    }

    /* ══════════ 3. ANIMATION CLASSES ══════════ */
    const ALL_ANIM_CLASSES = [
        'page-anim-entering',
        'page-anim-fade-lift', 'page-anim-slide', 'page-anim-slide-up',
        'page-anim-slide-down',
        'page-anim-zoom', 'page-anim-zoom-out', 'page-anim-flip',
        'page-anim-blur', 'page-anim-bounce', 'page-anim-shutter',
        'page-anim-rotate',
        /* Exit */
        'page-anim-exiting',
        'page-anim-exit-up', 'page-anim-exit-down',
        'page-anim-exit-fade-lift', 'page-anim-exit-slide', 'page-anim-exit-slide-up',
        'page-anim-exit-zoom', 'page-anim-exit-zoom-out', 'page-anim-exit-flip',
        'page-anim-exit-blur', 'page-anim-exit-bounce', 'page-anim-exit-shutter',
        'page-anim-exit-rotate'
    ];

    function clearAnimClasses(main) {
        if (!main) return;
        ALL_ANIM_CLASSES.forEach(c => main.classList.remove(c));
    }

    /* ══════════ 4. ENTRY ANIMATION ══════════ */
    function runEntryAnimation(force = false) {
        const pending = document.documentElement.classList.contains('page-transitions-pending');
        const navToFlag = (() => {
            try { return sessionStorage.getItem('app.navTo') === '1'; }
            catch { return false; }
        })();

        if (!pending && !navToFlag && !force) { clearPending(); return; }

        // اقرأ اتجاه التنقل (لو موجود)
        let navDir = null;
        if (!force) {
            try { navDir = sessionStorage.getItem('app.navDir'); } catch {}
        }
        // نظّف دايمًا
        try {
            sessionStorage.removeItem('app.navTo');
            sessionStorage.removeItem('app.navDir');
        } catch {}

        if (!isEnabled() || prefersReducedMotion()) {
            clearPending();
            return;
        }

        // الاتجاه يتغلّب على النمط المختار
        let style = currentStyle();
        if (navDir === 'up')        style = 'slide-down';
        else if (navDir === 'down') style = 'slide-up';

        const dur = getAnimDuration();
        if (style === 'none' || dur === 0) { clearPending(); return; }

        const main = document.querySelector('.main-content');
        if (!main) { clearPending(); return; }

        if (document.body) {
            document.body.style.opacity = '1';
            document.body.style.animation = 'none';
        }

        const cls = `page-anim-${style}`;
        clearAnimClasses(main);
        main.classList.add('page-anim-entering', cls);
        clearPending();

        const done = () => main.classList.remove('page-anim-entering', cls);
        main.addEventListener('animationend', done, { once: true });
        setTimeout(done, Math.max(dur + 300, 700));
    }

    /* ══════════ 5. NAVIGATION ══════════ */
    let isNavigating = false;
    const prefetched = new Set();

    function prefetch(url) {
        if (prefetched.has(url)) return;
        prefetched.add(url);
        try {
            const link = document.createElement('link');
            link.rel = 'prefetch';
            link.href = url;
            document.head.appendChild(link);
        } catch {}
    }

    function doNavigate(url, direction = null) {
        if (isNavigating) return;
        isNavigating = true;

        try {
            if (window.App.sounds && typeof window.App.sounds.playNavigate === 'function') {
                window.App.sounds.playNavigate(get(K.soundStyle, DEFAULTS.soundStyle));
            }
        } catch (e) { console.warn('[PageTransitions] sound:', e); }

        // حفظ الحالة للصفحة الجديدة
        try { sessionStorage.setItem('app.navTo', '1'); } catch {}
        if (direction) {
            try { sessionStorage.setItem('app.navDir', direction); } catch {}
        } else {
            try { sessionStorage.removeItem('app.navDir'); } catch {}
        }

        const navigateNow = () => { window.location.href = url; };
        const style = currentStyle();
        const canAnimate = isEnabled() && !prefersReducedMotion() && style !== 'none';

        // لو مفيش أنيميشن → استخدم navDelay زي الأول
        if (!canAnimate) {
            setTimeout(navigateNow, getNavDelay());
            return;
        }

        // اختار exit class
        let exitClass;
        if (direction === 'up')        exitClass = 'page-anim-exit-down';
        else if (direction === 'down') exitClass = 'page-anim-exit-up';
        else                           exitClass = `page-anim-exit-${style}`; // mirror

        const main = document.querySelector('.main-content');
        if (!main) { setTimeout(navigateNow, getNavDelay()); return; }

        clearAnimClasses(main);
        main.classList.add('page-anim-exiting', exitClass);

        let exited = false;
        const onExitDone = () => {
            if (exited) return;
            exited = true;
            navigateNow();
        };
        main.addEventListener('animationend', onExitDone, { once: true });
        // safety ديناميكي حسب مدة الخروج
        setTimeout(onExitDone, getExitDuration() + 150);
    }

    /* ══════════ 6. URL HELPERS ══════════ */
    function extractUrlFromOnclick(onclick) {
        if (!onclick) return null;
        const patterns = [
            /(?:window\.)?location(?:\.href)?\s*=\s*['"]([^'"]+)['"]/,
            /(?:window\.)?location\.(?:assign|replace)\s*\(\s*['"]([^'"]+)['"]/
        ];
        for (const p of patterns) {
            const m = onclick.match(p);
            if (m) return m[1];
        }
        return null;
    }

    function isInternalUrl(url) {
        try {
            const u = new URL(url, location.href);
            return u.origin === location.origin;
        } catch { return false; }
    }

    function isSamePage(url) {
        try {
            const u = new URL(url, location.href);
            return u.pathname === location.pathname && u.search === location.search;
        } catch { return false; }
    }

    /* ══════════ 7. DIRECTION DETECTION ══════════ */
    function getNavDirection(target) {
        if (!target || !target.closest) return null;
        const navItem = target.closest('.sidebar .nav-item');
        if (!navItem) return null;
        const items = Array.from(document.querySelectorAll('.sidebar .nav-item'));
        const targetIdx = items.indexOf(navItem);
        const currentIdx = items.findIndex(el => el.classList.contains('active'));
        if (targetIdx === -1 || currentIdx === -1 || targetIdx === currentIdx) return null;
        return targetIdx > currentIdx ? 'down' : 'up';
    }

    /* ══════════ 8. CLICK INTERCEPTOR ══════════ */
    function handleClick(e) {
        if (e.defaultPrevented) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        if (e.button !== 0) return;

        if (isNavigating) { e.preventDefault(); e.stopPropagation(); return; }

        const target = e.target.closest('a[href], button[onclick]');
        if (!target) return;

        let url = null;

        if (target.tagName === 'A') {
            if (target.hasAttribute('download')) return;
            if (target.target === '_blank') return;
            if (target.target && target.target !== '_self') return;
            const href = target.getAttribute('href');
            if (!href) return;
            if (href.startsWith('#') || href.startsWith('javascript:') ||
                href.startsWith('mailto:') || href.startsWith('tel:')) return;
            if (!isInternalUrl(href)) return;
            if (isSamePage(href)) return;
            url = href;
        } else if (target.tagName === 'BUTTON') {
            if (target.disabled) return;
            const inForm = target.closest('form');
            if (inForm && target.type === 'submit') return;
            url = extractUrlFromOnclick(target.getAttribute('onclick'));
            if (!url) return;
            if (!isInternalUrl(url)) return;
            if (isSamePage(url)) return;
        }

        if (!url) return;

        // اكتشاف الاتجاه من الـ sidebar
        const direction = getNavDirection(target);

        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        doNavigate(url, direction);
    }

    /* ══════════ 9. HOVER PREFETCH ══════════ */
    function handleHover(e) {
        const target = e.target.closest('a[href]');
        if (!target) return;
        if (target.hasAttribute('download') || target.target === '_blank') return;
        const href = target.getAttribute('href');
        if (!href || href.startsWith('#') || !isInternalUrl(href)) return;
        if (isSamePage(href)) return;
        prefetch(href);
    }

    /* ══════════ 10. SETTINGS UI ══════════ */
    function injectSettingsSection() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return false;
        if (panel.querySelector('[data-page-transitions="1"]')) return true;

        const resetSection = panel.querySelector('#dspReset')?.closest('.dsp-section');
        if (!resetSection) return false;

        const section = document.createElement('div');
        section.className = 'dsp-section';
        section.setAttribute('data-page-transitions', '1');
        section.innerHTML = `
            <div class="dsp-title">
                <i class="fas fa-route"></i> التنقل بين الصفحات
            </div>

            <div class="dsp-toggle-row">
                <label><i class="fas fa-magic"></i> تفعيل الأنيميشن</label>
                <button class="dsp-switch" id="dspPageAnimToggle" type="button" aria-label="تفعيل الأنيميشن"></button>
            </div>

            <div class="dsp-effect-grid" id="dspPageAnimStyles"></div>

            <div class="dsp-title" style="margin-top:14px;margin-bottom:6px;">
                <i class="fas fa-tachometer-alt"></i> سرعة التنقل
            </div>

            <div style="padding:.4rem .75rem 0;">
                <label style="font-size:.7rem;font-weight:700;color:var(--text-muted);
                              display:flex;justify-content:space-between;margin-bottom:.35rem;">
                    <span><i class="fas fa-hourglass-half"></i> تأخير البدء</span>
                    <span id="dspNavDelayLabel">${getNavDelay()}ms</span>
                </label>
                <input type="range" class="dsp-range" id="dspNavDelay"
                       min="0" max="300" step="10" value="${getNavDelay()}">
                <div style="display:flex;justify-content:space-between;
                            font-size:.6rem;color:var(--text-muted);margin-top:.2rem;">
                    <span>فوري (0ms)</span><span>بطيء (300ms)</span>
                </div>
            </div>

            <div style="padding:.4rem .75rem 0;margin-top:10px;">
                <label style="font-size:.7rem;font-weight:700;color:var(--text-muted);
                              display:flex;justify-content:space-between;margin-bottom:.35rem;">
                    <span><i class="fas fa-film"></i> مدة الدخول</span>
                    <span id="dspAnimDurLabel">${getAnimDuration()}ms</span>
                </label>
                <input type="range" class="dsp-range" id="dspAnimDur"
                       min="0" max="800" step="20" value="${getAnimDuration()}">
                <div style="display:flex;justify-content:space-between;
                            font-size:.6rem;color:var(--text-muted);margin-top:.2rem;">
                    <span>بدون (0ms)</span><span>بطيء (800ms)</span>
                </div>
            </div>

            <div style="padding:.4rem .75rem 0;margin-top:10px;">
                <label style="font-size:.7rem;font-weight:700;color:var(--text-muted);
                              display:flex;justify-content:space-between;margin-bottom:.35rem;">
                    <span><i class="fas fa-sign-out-alt"></i> مدة الخروج</span>
                    <span id="dspExitDurLabel">${getExitDuration()}ms</span>
                </label>
                <input type="range" class="dsp-range" id="dspExitDur"
                       min="100" max="800" step="20" value="${getExitDuration()}">
                <div style="display:flex;justify-content:space-between;
                            font-size:.6rem;color:var(--text-muted);margin-top:.2rem;">
                    <span>سريع (100ms)</span><span>بطيء (800ms)</span>
                </div>
            </div>

            <div class="dsp-toggle-row" style="margin-top:14px;">
                <label><i class="fas fa-volume-up"></i> صوت التنقل</label>
                <button class="dsp-switch" id="dspPageSoundToggle" type="button" aria-label="صوت التنقل"></button>
            </div>

            <div class="dsp-title" style="margin-top:10px;margin-bottom:6px;">
                <i class="fas fa-music"></i> نوع الصوت
            </div>
            <div class="dsp-effect-grid" id="dspPageSoundStyles"></div>

            <div style="padding:.4rem .75rem 0;margin-top:8px;">
                <label style="font-size:.7rem;font-weight:700;color:var(--text-muted);
                              display:flex;justify-content:space-between;margin-bottom:.35rem;">
                    <span><i class="fas fa-volume-down"></i> مستوى صوت التنقل</span>
                    <span id="dspPageVolLabel">50%</span>
                </label>
                <input type="range" class="dsp-range" id="dspPageVolume"
                       min="0" max="100" step="5" value="50">
            </div>

            <div style="font-size:.68rem;color:var(--text-muted);margin-top:.55rem;
                        text-align:center;line-height:1.5;display:flex;
                        align-items:center;justify-content:center;gap:.3rem;">
                <i class="fas fa-lightbulb" style="color:var(--warning);"></i>
                مرّر الماوس على أي نمط لمعاينة فورية
            </div>
        `;

        resetSection.before(section);

        const animGrid     = section.querySelector('#dspPageAnimStyles');
        const soundGrid    = section.querySelector('#dspPageSoundStyles');
        const animToggle   = section.querySelector('#dspPageAnimToggle');
        const soundToggle  = section.querySelector('#dspPageSoundToggle');
        const volInput     = section.querySelector('#dspPageVolume');
        const volLabel     = section.querySelector('#dspPageVolLabel');
        const navDelayInput = section.querySelector('#dspNavDelay');
        const navDelayLabel = section.querySelector('#dspNavDelayLabel');
        const animDurInput  = section.querySelector('#dspAnimDur');
        const animDurLabel  = section.querySelector('#dspAnimDurLabel');
        const exitDurInput  = section.querySelector('#dspExitDur');
        const exitDurLabel  = section.querySelector('#dspExitDurLabel');

        animGrid.innerHTML = ANIM_STYLES.map(s => `
            <button type="button" class="dsp-effect-btn" data-style="${s.id}" title="${s.label}">
                <span class="effect-icon"><i class="fas ${s.icon}"></i></span>
                <span class="effect-label">${s.label}</span>
            </button>
        `).join('');

        soundGrid.innerHTML = SOUND_STYLES.map(s => `
            <button type="button" class="dsp-effect-btn" data-sound="${s.id}" title="${s.label}">
                <span class="effect-icon"><i class="fas ${s.icon}"></i></span>
                <span class="effect-label">${s.label}</span>
            </button>
        `).join('');

        function syncUI() {
            animToggle.classList.toggle('active', isEnabled());
            animGrid.querySelectorAll('.dsp-effect-btn').forEach(b =>
                b.classList.toggle('active', b.dataset.style === currentStyle()));
            soundToggle.classList.toggle('active',
                get(K.soundOn, DEFAULTS.soundOn) === 'true');
            soundGrid.querySelectorAll('.dsp-effect-btn').forEach(b =>
                b.classList.toggle('active', b.dataset.sound === currentSoundStyle()));
            const vol = Math.round(parseFloat(get(K.soundVol, DEFAULTS.soundVol)) * 100);
            volInput.value = vol;
            volLabel.textContent = vol + '%';
            const nd = getNavDelay();
            const ad = getAnimDuration();
            const ed = getExitDuration();
            navDelayInput.value = nd;
            navDelayLabel.textContent = nd + 'ms';
            animDurInput.value = ad;
            animDurLabel.textContent = ad + 'ms';
            exitDurInput.value = ed;
            exitDurLabel.textContent = ed + 'ms';
        }

        animToggle.addEventListener('click', () => {
            const next = !isEnabled();
            set(K.enabled, String(next));
            syncUI();
            if (next) window.App.info('تم تفعيل أنيميشن التنقل ✨', { duration: 1500 });
        });

        animGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.dsp-effect-btn');
            if (!btn) return;
            set(K.animStyle, btn.dataset.style);
            syncUI();
            if (btn.dataset.style !== 'none') {
                previewStyle(btn.dataset.style);
            }
        });

        /* PERF: debounced hover preview — no redraw storm */
        let hoverPreviewTimer = null;
        animGrid.addEventListener('mouseover', (e) => {
            const btn = e.target.closest('.dsp-effect-btn');
            if (!btn) return;
            if (btn.dataset.style === currentStyle()) return;
            if (btn.dataset.style === 'none') return;
            if (prefersReducedMotion()) return;
            if (getAnimDuration() === 0) return;

            clearTimeout(hoverPreviewTimer);
            hoverPreviewTimer = setTimeout(() => {
                previewStyle(btn.dataset.style);
            }, 120);
        });

        animGrid.addEventListener('mouseout', () => {
            clearTimeout(hoverPreviewTimer);
        });

        animGrid.addEventListener('mouseleave', () => {
            clearTimeout(hoverPreviewTimer);
            clearPreview();
        });

        navDelayInput.addEventListener('input', () => {
            const v = parseInt(navDelayInput.value, 10);
            set(K.navDelay, v);
            navDelayLabel.textContent = v + 'ms';
        });

        let animDurDebounce = null;
        animDurInput.addEventListener('input', () => {
            const v = parseInt(animDurInput.value, 10);
            set(K.animDuration, v);
            animDurLabel.textContent = v + 'ms';
            applyAnimDuration();
            clearTimeout(animDurDebounce);
            animDurDebounce = setTimeout(() => {
                if (v > 0 && currentStyle() !== 'none') {
                    previewStyle(currentStyle());
                }
            }, 200);
        });

        /* مدة الخروج */
        exitDurInput.addEventListener('input', () => {
            const v = parseInt(exitDurInput.value, 10);
            set(K.exitDuration, v);
            exitDurLabel.textContent = v + 'ms';
            applyExitDuration();
        });

        soundToggle.addEventListener('click', () => {
            const next = get(K.soundOn, DEFAULTS.soundOn) !== 'true';
            set(K.soundOn, String(next));
            syncUI();
            if (next) {
                try { window.App.sounds?.playNavigate?.(currentSoundStyle()); } catch {}
            }
        });

        soundGrid.addEventListener('click', (e) => {
            const btn = e.target.closest('.dsp-effect-btn');
            if (!btn) return;
            set(K.soundStyle, btn.dataset.sound);
            syncUI();
            try { window.App.sounds?.playNavigate?.(btn.dataset.sound); } catch {}
        });

        soundGrid.querySelectorAll('.dsp-effect-btn').forEach(btn => {
            btn.addEventListener('mouseenter', () => {
                if (get(K.soundOn, DEFAULTS.soundOn) !== 'true') return;
                try { window.App.sounds?.playNavigate?.(btn.dataset.sound); } catch {}
            });
        });

        let volDebounce = null;
        volInput.addEventListener('input', () => {
            const v = parseInt(volInput.value, 10) / 100;
            set(K.soundVol, v);
            volLabel.textContent = Math.round(v * 100) + '%';
            clearTimeout(volDebounce);
            volDebounce = setTimeout(() => {
                if (v > 0 && get(K.soundOn, DEFAULTS.soundOn) === 'true') {
                    try { window.App.sounds?.playNavigate?.(currentSoundStyle()); } catch {}
                }
            }, 220);
        });

        document.addEventListener('click', (e) => {
            if (!panel.contains(e.target)) clearPreview();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') clearPreview();
        });

        syncUI();
        return true;
    }

    /* ══════════ 11. PREVIEW (debounced) ══════════ */
    let previewTimer = null;
    let previewDebounce = null;

    function previewStyle(styleId) {
        const main = document.querySelector('.main-content');
        if (!main) return;
        if (prefersReducedMotion()) return;
        if (getAnimDuration() === 0) return;

        clearTimeout(previewDebounce);
        previewDebounce = setTimeout(() => {
            clearPreview();
            const cls = `page-anim-${styleId}`;
            clearAnimClasses(main);
            main.classList.add('page-anim-entering', cls);

            previewTimer = setTimeout(() => {
                main.classList.remove('page-anim-entering', cls);
                previewTimer = null;
            }, Math.max(getAnimDuration() + 150, 400));
        }, 120);
    }

    function clearPreview() {
        clearTimeout(previewDebounce);
        previewDebounce = null;
        if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
        const main = document.querySelector('.main-content');
        if (!main) return;
        clearAnimClasses(main);
    }

    /* ══════════ 12. PUBLIC API ══════════ */
    Object.assign(window.App, {
        pageTransitions: {
            navigate: (url) => doNavigate(url),
            preview: (styleId) => previewStyle(styleId),
            clearPreview: () => clearPreview(),
            list: () => ANIM_STYLES.slice(),
            get: () => currentStyle(),
            set: (id) => { set(K.animStyle, id); },
            isEnabled: () => isEnabled(),
            enable: () => set(K.enabled, 'true'),
            disable: () => set(K.enabled, 'false'),

            soundStyles: () => SOUND_STYLES.slice(),
            getSoundStyle: () => currentSoundStyle(),
            setSoundStyle: (id) => { set(K.soundStyle, id); },

            getNavDelay: () => getNavDelay(),
            setNavDelay: (ms) => {
                const v = Math.max(0, Math.min(300, parseInt(ms, 10) || 0));
                set(K.navDelay, v);
                return v;
            },
            getAnimDuration: () => getAnimDuration(),
            setAnimDuration: (ms) => {
                const v = Math.max(0, Math.min(800, parseInt(ms, 10) || 0));
                set(K.animDuration, v);
                applyAnimDuration();
                return v;
            },

            /* Exit duration API */
            getExitDuration: () => getExitDuration(),
            setExitDuration: (ms) => {
                const v = Math.max(100, Math.min(800, parseInt(ms, 10) || 400));
                set(K.exitDuration, v);
                applyExitDuration();
                return v;
            }
        }
    });

    /* ══════════ 13. BOOT ══════════ */
    function init() {
        try { applyAnimDuration(); } catch {}
        try { applyExitDuration(); } catch {}

        try { runEntryAnimation(); } catch (e) { console.error('[PageTransitions] entry:', e); }

        document.addEventListener('click', handleClick, true);
        document.addEventListener('mouseover', handleHover, true);

        window.addEventListener('pageshow', (e) => {
            if (!e.persisted) return;
            const main = document.querySelector('.main-content');
            if (main) clearAnimClasses(main);
            if (document.body) {
                document.body.style.opacity = '';
                document.body.style.animation = '';
            }
            try { runEntryAnimation(true); } catch {}
        });

        if (!injectSettingsSection()) {
            setTimeout(injectSettingsSection, 100);
            setTimeout(injectSettingsSection, 500);
            try {
                const obs = new MutationObserver(() => {
                    if (injectSettingsSection()) obs.disconnect();
                });
                obs.observe(document.body, { childList: true, subtree: true });
            } catch {}
        }

        console.log('[PageTransitions] Ready — v4.0 (3-phase + directional + exit slider)');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();