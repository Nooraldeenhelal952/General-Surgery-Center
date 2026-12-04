/* ═══════════════════════════════════════════════════════════════
   APP-EFFECTS.JS v20 — Glassmorphism Pro (Staff Cards Fix)
   ═══════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (!window.App) return;

    /* ══════════ 1. CONFIG & VERSIONING ══════════ */
    const FX_VERSION = 'v20-glass-pro-staff';
    const storedVer = localStorage.getItem('app.effects.version');
    if (storedVer !== FX_VERSION) {
        const oldKeys = ['master','shatter','shine','logo3d','pulse','crystals','aurora','glow','glass','ripple','transparent','spotlight','tilt','stagger','magnetic','skeleton'];
        oldKeys.forEach(k => localStorage.removeItem('app.effects.' + k));
        localStorage.setItem('app.effects.version', FX_VERSION);
    }

    const K = {
        master: 'app.effects.master',
        glow:   'app.effects.glow',
        ripple: 'app.effects.ripple',
        transparent: 'app.effects.transparent',
        aurora: 'app.effects.aurora',
        spotlight: 'app.effects.spotlight',
        tilt: 'app.effects.tilt',
        stagger: 'app.effects.stagger',
        magnetic: 'app.effects.magnetic',
        skeleton: 'app.effects.skeleton',
        customBg: 'app.effects.customBg'
    };

    const DEFAULTS = {
        master: true, glow: true, ripple: true, transparent: false,
        aurora: false, spotlight: true, tilt: true, stagger: true,
        magnetic: false, skeleton: true
    };

    const EFFECTS = [
        { id: 'glow',        label: 'الهالة الدوارة',    icon: 'fa-sun',          recommended: true,  heavy: false },
        { id: 'spotlight',   label: 'إضاءة الماوس',      icon: 'fa-mouse-pointer',recommended: true,  heavy: false },
        { id: 'tilt',        label: 'الميلان 3D',        icon: 'fa-cube',         recommended: true,  heavy: false },
        { id: 'stagger',     label: 'الظهور المتتالي',   icon: 'fa-layer-group',  recommended: true,  heavy: false },
        { id: 'magnetic',    label: 'أزرار مغناطيسية',   icon: 'fa-magnet',       recommended: false, heavy: false },
        { id: 'skeleton',    label: 'تحميل فخم',         icon: 'fa-spinner',      recommended: true,  heavy: false },
        { id: 'ripple',      label: 'نبضة النقر',        icon: 'fa-circle-notch', recommended: true,  heavy: false },
        { id: 'transparent', label: 'شفافية الواجهة',    icon: 'fa-eye',          recommended: false, heavy: false, mobileDisabled: false },
        { id: 'aurora',      label: 'خلفية الشفق',       icon: 'fa-cloud',        recommended: false, heavy: true,  mobileDisabled: true }
    ];

    const PRESETS = {
        quiet:    { glow: false, spotlight: false, tilt: false, stagger: false, magnetic: false, skeleton: false, ripple: false, transparent: false, aurora: false },
        balanced: { glow: true,  spotlight: true,  tilt: true,  stagger: true,  magnetic: false, skeleton: true,  ripple: true,  transparent: false, aurora: false },
        full:     { glow: true,  spotlight: true,  tilt: true,  stagger: true,  magnetic: true,  skeleton: true,  ripple: true,  transparent: true,  aurora: true  }
    };

    /* ══════════ 2. UTILS ══════════ */
    const get = (k, fb) => { try { return localStorage.getItem(k) ?? fb; } catch { return fb; } };
    const set = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { throw new Error('مساحة التخزين ممتلئة'); } };

    const isMasterOn = () => get(K.master, 'true') !== 'false';
    const isOn       = (id) => get(K[id], DEFAULTS[id] ? 'true' : 'false') === 'true';
    const isReduced  = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile   = () => window.innerWidth <= 768;
    const isCompact  = () => document.body && document.body.classList.contains('reduce-motion');

    function canRun(id) {
        if (!isMasterOn() || !isOn(id)) return false;
        if (isReduced() || isCompact()) return false;
        const eff = EFFECTS.find(e => e.id === id);
        if (eff && eff.heavy && isMobile()) return false;
        return true;
    }

    /* ══════════ 3. SELECTORS ══════════ */
    const CARD_SELECTOR = '.card, .stat-card, .surgery-card, .doctor-card, .room-card, .worker-card, .item-card, .kpi-card, .hero-card, .staff-card, .mini-stat, .chart-card, .db-pool-card, .profile-card, .salary-card, .featured-card';
    const CONTAINER_SELECTOR = '.table-container, .table-wrap, .invoices-table-wrap, .expired-wrap, .cart-wrap';
    const STAGGER_SELECTOR = `
        .card, .stat-card, .surgery-card, .doctor-card, .room-card, .worker-card,
        .main-card, .kpi-card, .hero-card, .staff-card,
        .mini-stat, .chart-card, .db-pool-card,
        .profile-card, .salary-card, .featured-card,
        .search-panel, .filter-panel, .search-bar, .filter-bar,
        .section-title, .tabs-container, .tabs-header, .toolbar,
        .cards-grid, .stats-grid, .stats-bar,
        .pagination-bar, .pagination-container
    `;
    const BTN_SELECTOR = '.btn-primary, .btn-action, .btn-search, .btn-reset, .btn-save, .btn-primary-sm, .btn-outline-sm, .btn-success-sm, .btn-apply, .btn-view, .btn-search-sm, .btn-outline, .btn-success, .btn-profitability, .logout-btn, .nav-item, .dsp-effect-btn, .dsp-switch';

    /* ══════════ 4. RIPPLE ══════════ */
    let _rippleBound = false;
    function _rippleHandler(e) {
        if (e.button && e.button !== 0) return;
        if (!e.target.closest(BTN_SELECTOR)) return;
        const r = document.createElement('div');
        r.className = 'app-ripple';
        r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px';
        r.style.width = '40px'; r.style.height = '40px';
        document.body.appendChild(r);
        setTimeout(() => r.remove(), 700);
    }
    function installRipple() { if (_rippleBound) return; _rippleBound = true; document.addEventListener('click', _rippleHandler, { passive: true }); }
    function uninstallRipple() { if (!_rippleBound) return; _rippleBound = false; document.removeEventListener('click', _rippleHandler, { passive: true }); }

    /* ══════════ 5. MOUSE TRACKER ══════════ */
    function onGlobalMouseMove(e) {
        if (!isMasterOn()) return;
        if (canRun('magnetic')) {
            const btn = e.target.closest(BTN_SELECTOR);
            if (btn) {
                const rect = btn.getBoundingClientRect();
                const x = e.clientX - rect.left - rect.width / 2;
                const y = e.clientY - rect.top - rect.height / 2;
                btn.style.setProperty('--mg-x', `${x * 0.2}px`);
                btn.style.setProperty('--mg-y', `${y * 0.2}px`);
            }
        }
        const card = e.target.closest(CARD_SELECTOR + ', ' + CONTAINER_SELECTOR);
        if (!card) return;
        const rect = card.getBoundingClientRect();
        if (canRun('spotlight')) {
            card.style.setProperty('--mx', `${e.clientX - rect.left}px`);
            card.style.setProperty('--my', `${e.clientY - rect.top}px`);
        }
        if (canRun('tilt') && card.matches(CARD_SELECTOR)) {
            const cx = rect.width / 2, cy = rect.height / 2;
            const rx = ((e.clientY - rect.top - cy) / cy) * -6;
            const ry = ((e.clientX - rect.left - cx) / cx) * 6;
            card.style.setProperty('--rx', `${rx}deg`);
            card.style.setProperty('--ry', `${ry}deg`);
        }
    }
    function onGlobalMouseOut(e) {
        const btn = e.target.closest(BTN_SELECTOR);
        if (btn && !btn.contains(e.relatedTarget)) {
            btn.style.setProperty('--mg-x', '0px');
            btn.style.setProperty('--mg-y', '0px');
        }
        const card = e.target.closest(CARD_SELECTOR);
        if (card && !card.contains(e.relatedTarget)) {
            card.style.setProperty('--rx', '0deg');
            card.style.setProperty('--ry', '0deg');
        }
    }
    function bindMouseEvents() {
        document.addEventListener('mousemove', onGlobalMouseMove, { passive: true });
        document.addEventListener('mouseout', onGlobalMouseOut, { passive: true });
    }

    /* ══════════ 6. STAGGER ══════════ */
    function applyStagger() {
        const allEls = Array.from(document.querySelectorAll(STAGGER_SELECTOR));
        const visibleEls = allEls.filter(el => el.offsetParent !== null || getComputedStyle(el).position === 'fixed');
        visibleEls.forEach((el, i) => {
            const delay = Math.min(i * 0.08, 0.8);
            el.style.setProperty('--stagger-delay', delay + 's');
        });
    }

    /* ══════════ 7. INSTALLERS / UNINSTALLERS ══════════ */
    function installGlow()   { if (document.body) document.body.setAttribute('data-fx-glow', 'true'); }
    function uninstallGlow() { if (document.body) document.body.removeAttribute('data-fx-glow'); }
    function installTransparent()   { if (document.body) document.body.setAttribute('data-fx-transparent', 'true'); }
    function uninstallTransparent() { if (document.body) document.body.removeAttribute('data-fx-transparent'); }
    function installSpotlight()   { if (document.body) document.body.setAttribute('data-fx-spotlight', 'true'); }
    function uninstallSpotlight() { if (document.body) document.body.removeAttribute('data-fx-spotlight'); }
    function installTilt()   { if (document.body) document.body.setAttribute('data-fx-tilt', 'true'); }
    function uninstallTilt() { if (document.body) document.body.removeAttribute('data-fx-tilt'); }

    function installStagger() {
        const els = document.querySelectorAll(STAGGER_SELECTOR);
        els.forEach(el => { el.style.animation = 'none'; el.offsetHeight; el.style.animation = ''; });
        applyStagger();
        if (document.body) document.body.setAttribute('data-fx-stagger', 'true');
    }
    function uninstallStagger() {
        if (document.body) document.body.removeAttribute('data-fx-stagger');
        document.querySelectorAll(STAGGER_SELECTOR).forEach(el => {
            el.style.removeProperty('--stagger-delay');
            el.style.animation = '';
        });
    }

    function installMagnetic()   { if (document.body) document.body.setAttribute('data-fx-magnetic', 'true'); }
    function uninstallMagnetic() { if (document.body) document.body.removeAttribute('data-fx-magnetic'); }
    function installSkeleton()   { if (document.body) document.body.setAttribute('data-fx-skeleton', 'true'); }
    function uninstallSkeleton() { if (document.body) document.body.removeAttribute('data-fx-skeleton'); }

    function installAurora() {
        if (!document.body || document.querySelector('.app-aurora-bg')) return;
        const a = document.createElement('div');
        a.className = 'app-aurora-bg';
        a.innerHTML = `<div class="app-aurora-blob"></div><div class="app-aurora-blob"></div>`;
        document.body.appendChild(a);
    }
    function uninstallAurora() {
        const a = document.querySelector('.app-aurora-bg');
        if (a) a.remove();
    }

    /* ══════════ 8. CUSTOM BACKGROUND ══════════ */
    function installCustomBg() {
        if (!document.body) return;
        const dataUrl = get(K.customBg, '');
        if (!dataUrl) { uninstallCustomBg(); return; }
        let el = document.querySelector('.app-custom-bg');
        if (!el) {
            el = document.createElement('div');
            el.className = 'app-custom-bg';
            document.body.insertBefore(el, document.body.firstChild);
        }
        el.style.backgroundImage = `url("${dataUrl}")`;
        document.body.setAttribute('data-fx-bg', 'custom');
    }
    function uninstallCustomBg() {
        const el = document.querySelector('.app-custom-bg');
        if (el) el.remove();
        if (document.body) document.body.removeAttribute('data-fx-bg');
    }

    /* ══════════ 9. APPLY ALL ══════════ */
    const INSTALLERS = {
        glow: installGlow, transparent: installTransparent, spotlight: installSpotlight,
        tilt: installTilt, stagger: installStagger, magnetic: installMagnetic,
        skeleton: installSkeleton, ripple: installRipple, aurora: installAurora
    };
    const UNINSTALLERS = {
        glow: uninstallGlow, transparent: uninstallTransparent, spotlight: uninstallSpotlight,
        tilt: uninstallTilt, stagger: uninstallStagger, magnetic: uninstallMagnetic,
        skeleton: uninstallSkeleton, ripple: uninstallRipple, aurora: uninstallAurora
    };

    function applyAll() {
        EFFECTS.forEach(eff => {
            try {
                if (canRun(eff.id)) INSTALLERS[eff.id]();
                else                UNINSTALLERS[eff.id]();
            } catch (e) { console.error(e); }
        });
        installCustomBg();
    }

    /* ══════════ 10. PRESETS ══════════ */
    function detectActivePreset() {
        const current = EFFECTS.reduce((acc, eff) => { acc[eff.id] = isOn(eff.id); return acc; }, {});
        for (const name of ['quiet', 'balanced', 'full']) {
            if (EFFECTS.every(e => current[e.id] === PRESETS[name][e.id])) return name;
        }
        return null;
    }
    function applyPreset(name) {
        const target = PRESETS[name];
        if (!target) return;
        Object.entries(target).forEach(([id, on]) => set(K[id], on ? 'true' : 'false'));
        set(K.master, 'true');
        applyAll();
        document.dispatchEvent(new CustomEvent('app:effectsChanged', { detail: { preset: name } }));
    }

    /* ══════════ 11. IMAGE COMPRESSION ══════════ */
    async function compressImage(file) {
        return new Promise((resolve, reject) => {
            if (!file.type.startsWith('image/')) { reject(new Error('الملف ليس صورة')); return; }
            if (file.size > 15 * 1024 * 1024) { reject(new Error('الصورة كبيرة جداً (الحد الأقصى 15 ميجا)')); return; }
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    const maxDim = 1600;
                    let w = img.width, h = img.height;
                    if (w > maxDim || h > maxDim) {
                        const ratio = Math.min(maxDim / w, maxDim / h);
                        w = Math.round(w * ratio); h = Math.round(h * ratio);
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w; canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    let quality = 0.82;
                    let dataUrl = canvas.toDataURL('image/jpeg', quality);
                    while (dataUrl.length > 3.3 * 1024 * 1024 && quality > 0.4) {
                        quality -= 0.1;
                        dataUrl = canvas.toDataURL('image/jpeg', quality);
                    }
                    if (dataUrl.length > 4.5 * 1024 * 1024) { reject(new Error('الصورة كبيرة جداً حتى بعد الضغط. اختر صورة أبسط.')); return; }
                    resolve(dataUrl);
                };
                img.onerror = () => reject(new Error('فشل تحميل الصورة'));
                img.src = e.target.result;
            };
            reader.onerror = () => reject(new Error('فشل قراءة الملف'));
            reader.readAsDataURL(file);
        });
    }

    /* ══════════ 12. SETTINGS UI ══════════ */
    function injectSettingsSection() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return false;
        if (panel.querySelector('[data-effects="1"]')) return true;
        const resetSection = panel.querySelector('#dspReset')?.closest('.dsp-section');
        if (!resetSection) return false;

        const section = document.createElement('div');
        section.className = 'dsp-section';
        section.setAttribute('data-effects', '1');
        section.innerHTML = `
            <div class="dsp-title">
                <i class="fas fa-wand-magic-sparkles"></i> التأثيرات البصرية
                <span style="margin-right:auto;font-size:.6rem;font-weight:700;color:var(--text-muted);background:var(--bg-hover);padding:.1rem .5rem;border-radius:1rem;">
                    ${EFFECTS.length} تأثير
                </span>
            </div>
            <div class="dsp-toggle-row">
                <label><i class="fas fa-power-off"></i> تفعيل التأثيرات</label>
                <button type="button" class="dsp-switch" id="dspFxMaster"></button>
            </div>
            <div class="dsp-effect-grid" id="dspEffectsPresets" style="grid-template-columns:repeat(3,1fr);margin-bottom:6px;">
                <button type="button" class="dsp-effect-btn" data-preset="quiet" title="كل شيء متوقف" style="min-height:58px;padding:.65rem .4rem;">
                    <span class="effect-icon"><i class="fas fa-feather"></i></span><span class="effect-label">هادي</span>
                </button>
                <button type="button" class="dsp-effect-btn" data-preset="balanced" title="الموصى به" style="min-height:58px;padding:.65rem .4rem;">
                    <span class="effect-icon"><i class="fas fa-star"></i></span><span class="effect-label">متوازن</span>
                </button>
                <button type="button" class="dsp-effect-btn" data-preset="full" title="كل شيء مفعل" style="min-height:58px;padding:.65rem .4rem;">
                    <span class="effect-icon"><i class="fas fa-fire"></i></span><span class="effect-label">كامل</span>
                </button>
            </div>
            <div id="dspEffectsList"></div>
        `;
        resetSection.before(section);

        const bgSection = document.createElement('div');
        bgSection.className = 'dsp-section';
        bgSection.setAttribute('data-custom-bg', '1');
        bgSection.innerHTML = `
            <div class="dsp-title"><i class="fas fa-image"></i> خلفية مخصصة</div>
            <div id="customBgPreviewBox" style="display:none;">
                <div style="position:relative;border-radius:8px;overflow:hidden;height:90px;border:1px solid var(--border);">
                    <img id="customBgPreviewImg" style="width:100%;height:100%;object-fit:cover;display:block;" alt="preview">
                    <button type="button" id="customBgRemoveBtn" title="إزالة الصورة" style="position:absolute;top:4px;left:4px;background:rgba(0,0,0,0.75);color:#fff;border:none;border-radius:50%;width:26px;height:26px;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:11px;backdrop-filter:blur(4px);">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
            <input type="file" id="customBgFile" accept="image/png,image/jpeg,image/webp,image/gif" style="display:none;">
            <button type="button" id="customBgUploadBtn" class="dsp-io-btn export" style="width:100%;margin-top:8px;">
                <i class="fas fa-cloud-upload-alt"></i> <span id="customBgBtnText">رفع صورة من الجهاز</span>
            </button>
            <div style="font-size:.65rem;color:var(--text-muted);margin-top:6px;text-align:center;line-height:1.4;">
                <i class="fas fa-lightbulb" style="color:var(--warning);"></i>
                لرؤية الصورة بوضوح فعّل "شفافية الواجهة" من الأعلى
            </div>
        `;
        resetSection.before(bgSection);

        const masterToggle = section.querySelector('#dspFxMaster');
        const listEl = section.querySelector('#dspEffectsList');
        listEl.innerHTML = EFFECTS.map(eff => `
            <div class="dsp-toggle-row" data-fx-row="${eff.id}" style="margin-bottom:6px;">
                <label style="flex-wrap:wrap;">
                    <i class="fas ${eff.icon}"></i> ${eff.label}
                    ${eff.recommended ? '<span style="font-size:.6rem;color:var(--success);font-weight:700;margin-right:.3rem;">✓ موصى به</span>' : ''}
                    ${eff.heavy ? '<span style="font-size:.6rem;color:var(--warning);font-weight:700;margin-right:.3rem;">⚠️ ثقيل</span>' : ''}
                </label>
                <button type="button" class="dsp-switch" data-fx-toggle="${eff.id}"></button>
            </div>
        `).join('');

        function syncUI() {
            const master = isMasterOn();
            masterToggle.classList.toggle('active', master);
            EFFECTS.forEach(eff => {
                listEl.querySelector(`[data-fx-toggle="${eff.id}"]`).classList.toggle('active', isOn(eff.id));
                listEl.querySelector(`[data-fx-row="${eff.id}"]`).setAttribute('data-disabled', master ? 'false' : 'true');
            });
            const preset = detectActivePreset();
            section.querySelectorAll('[data-preset]').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.preset === preset);
            });
        }

        masterToggle.addEventListener('click', () => {
            set(K.master, String(!isMasterOn())); applyAll(); syncUI();
        });
        listEl.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-fx-toggle]');
            if (!btn) return;
            set(K[btn.dataset.fxToggle], String(!isOn(btn.dataset.fxToggle)));
            applyAll(); syncUI();
        });
        section.querySelectorAll('[data-preset]').forEach(btn => {
            btn.addEventListener('click', () => { applyPreset(btn.dataset.preset); syncUI(); });
        });

        const fileInput = bgSection.querySelector('#customBgFile');
        const uploadBtn = bgSection.querySelector('#customBgUploadBtn');
        const previewBox = bgSection.querySelector('#customBgPreviewBox');
        const previewImg = bgSection.querySelector('#customBgPreviewImg');
        const removeBtn = bgSection.querySelector('#customBgRemoveBtn');
        const btnText = bgSection.querySelector('#customBgBtnText');

        function updateBgPreviewUI() {
            const dataUrl = get(K.customBg, '');
            if (dataUrl) {
                previewImg.src = dataUrl;
                previewBox.style.display = 'block';
                btnText.textContent = 'استبدال الصورة';
            } else {
                previewBox.style.display = 'none';
                btnText.textContent = 'رفع صورة من الجهاز';
            }
        }
        uploadBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const originalHTML = uploadBtn.innerHTML;
            uploadBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الضغط...';
            uploadBtn.disabled = true;
            try {
                const dataUrl = await compressImage(file);
                try { set(K.customBg, dataUrl); } catch { throw new Error('مساحة التخزين ممتلئة. جرّب صورة أبسط.'); }
                applyAll(); updateBgPreviewUI();
                window.App.success('تم تطبيق الصورة بنجاح ✨', { duration: 2000 });
            } catch (err) {
                window.App.error(err.message || 'فشل رفع الصورة');
            } finally {
                uploadBtn.innerHTML = originalHTML;
                uploadBtn.disabled = false;
                fileInput.value = '';
            }
        });
        removeBtn.addEventListener('click', async () => {
            const ok = await window.App.confirm({
                title: 'إزالة الصورة؟',
                text: 'هل تريد إزالة الخلفية المخصصة والعودة للخلفية الافتراضية؟',
                confirmText: 'نعم، إزالة', danger: true
            });
            if (!ok) return;
            set(K.customBg, ''); uninstallCustomBg(); updateBgPreviewUI();
            window.App.success('تم إزالة الصورة');
        });
        updateBgPreviewUI();
        document.addEventListener('app:effectsChanged', syncUI);
        syncUI();
        return true;
    }

    /* ══════════ 13. PUBLIC API ══════════ */
    Object.assign(window.App, {
        effects: {
            list: () => EFFECTS.map(e => ({ ...e, enabled: isOn(e.id), active: canRun(e.id) })),
            isEnabled: (id) => isOn(id),
            set: (id, on) => { set(K[id], String(on)); applyAll(); },
            isMasterOn,
            setMaster: (on) => { set(K.master, String(on)); applyAll(); },
            applyPreset,
            reset: () => applyPreset('balanced'),
            openSettings: () => {
                const btn = document.querySelector('.display-settings-btn');
                if (btn) btn.click();
                setTimeout(() => document.querySelector('[data-effects="1"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200);
            },
            hasCustomBg: () => !!get(K.customBg, ''),
            removeCustomBg: () => { set(K.customBg, ''); uninstallCustomBg(); document.dispatchEvent(new CustomEvent('app:effectsChanged')); }
        }
    });

    /* ══════════ 14. INIT ══════════ */
    function init() {
        applyAll();
        bindMouseEvents();
        if (!injectSettingsSection()) {
            setTimeout(injectSettingsSection, 100);
            setTimeout(injectSettingsSection, 500);
        }
        document.addEventListener('click', (e) => {
            if (!canRun('stagger')) return;
            if (e.target.closest('.tab-btn')) setTimeout(applyStagger, 50);
        });
        window.addEventListener('resize', () => {
            clearTimeout(window.__fxResizeTimer);
            window.__fxResizeTimer = setTimeout(applyAll, 250);
        }, { passive: true });
        console.log('[Effects] Ready — v20 (Staff Cards Fix)');
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();