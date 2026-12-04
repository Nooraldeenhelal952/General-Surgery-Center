/* ═══════════════════════════════════════════════════════════════
   APP-MODAL-EFFECTS.JS v2
   — 7 أوضاع: None + Glass + Fog + Neon + Paper + Aurora + Brutalist + Minimal
   — Global + Per-modal (data-effect) + Live Preview + Swal support
   ═══════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (!window.App) {
        console.warn('[ModalEffects] window.App not loaded — aborting');
        return;
    }

    /* ══════════ 1. CONFIG ══════════ */
    const K = { effect: 'app.modalEffect' };
    const DEFAULT = 'none';

    const EFFECTS = [
        { id: 'none',      label: 'بدون',   icon: 'fa-square',       desc: 'المظهر الافتراضي' },
        { id: 'glass',     label: 'زجاج',   icon: 'fa-wine-glass',   desc: 'شفاف + انعكاس ضوئي' },
        { id: 'fog',       label: 'ضباب',   icon: 'fa-cloud',        desc: 'طبقة ضبابية ناعمة' },
        { id: 'neon',      label: 'نيون',   icon: 'fa-bolt',         desc: 'إضاءة متوهجة نابضة' },
        { id: 'paper',     label: 'ورق',    icon: 'fa-scroll',       desc: 'ملمس ورقي دافئ' },
        { id: 'aurora',    label: 'شفق',    icon: 'fa-star',         desc: 'تدرج لوني متحرك' },
        { id: 'brutalist', label: 'وحشي',   icon: 'fa-cube',         desc: 'حدود سميكة وظل صلب' },
        { id: 'minimal',   label: 'بسيط',   icon: 'fa-minus',        desc: 'مسطح، نظيف، سريع' }
    ];

    /* ══════════ 2. UTILS ══════════ */
    const get = (k, fb) => { try { return localStorage.getItem(k) ?? fb; } catch { return fb; } };
    const set = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} };

    function isValid(id) { return EFFECTS.some(e => e.id === id); }
    function currentEffect() {
        const s = get(K.effect, DEFAULT);
        return isValid(s) ? s : DEFAULT;
    }

    /* ══════════ 3. APPLY ══════════ */
    function applyEffect(id) {
        if (!document.body) return;
        const safeId = isValid(id) ? id : DEFAULT;
        document.body.setAttribute('data-modal-effect', safeId);
    }

    function setEffect(id) {
        if (!isValid(id)) return;
        set(K.effect, id);
        applyEffect(id);
        document.dispatchEvent(new CustomEvent('app:modalEffectChanged', { detail: { effect: id } }));
    }

    /* ══════════ 4. PREVIEW (hover) — يتجاوز per-modal ══════════ */
    let previewOriginal = null;
    let previewSaved = [];   // [{el, value}] لحفظ data-effect الأصلي

    function previewStart(id) {
        if (!isValid(id)) return;
        if (previewOriginal === null) {
            previewOriginal = currentEffect();

            // ✅ FIX: السلكتور بقى محدد للمودالات فقط (مش أي عنصر فيه data-effect)
            previewSaved = [];
            document.querySelectorAll(
                '.modal-overlay[data-effect], .view-modal-overlay[data-effect]'
            ).forEach(el => {
                previewSaved.push({ el, value: el.getAttribute('data-effect') });
                el.removeAttribute('data-effect');
            });
        }
        applyEffect(id);
    }

    function previewEnd() {
        if (previewOriginal === null) return;
        // رجّع data-effect الأصلي
        previewSaved.forEach(({ el, value }) => {
            if (value === null) el.removeAttribute('data-effect');
            else el.setAttribute('data-effect', value);
        });
        previewSaved = [];
        applyEffect(previewOriginal);
        previewOriginal = null;
    }

    /* ══════════ 5. INJECT SETTINGS SECTION ══════════ */
    function injectSettingsSection() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return false;
        if (panel.querySelector('[data-modal-effects="1"]')) return true;

        const resetSection = panel.querySelector('#dspReset')?.closest('.dsp-section');
        if (!resetSection) return false;

        const section = document.createElement('div');
        section.className = 'dsp-section';
        section.setAttribute('data-modal-effects', '1');
        section.innerHTML = `
            <div class="dsp-title">
                <i class="fas fa-window-restore"></i> وضع المودالات
                <span style="margin-right:auto;font-size:.6rem;font-weight:700;
                             color:var(--text-muted);background:var(--bg-hover);
                             padding:.1rem .5rem;border-radius:1rem;">
                    ${EFFECTS.length} أوضاع
                </span>
            </div>
            <div class="dsp-effect-grid" id="dspEffects"></div>
            <div style="font-size:.68rem;color:var(--text-muted);margin-top:.4rem;
                        text-align:center;line-height:1.5;display:flex;
                        align-items:center;justify-content:center;gap:.3rem;">
                <i class="fas fa-lightbulb" style="color:var(--warning);"></i>
                مرّر الماوس على أي زر لمعاينة فورية
            </div>
        `;

        resetSection.before(section);

        const grid = section.querySelector('#dspEffects');
        grid.innerHTML = EFFECTS.map(e => `
            <button type="button" class="dsp-effect-btn" data-effect="${e.id}" title="${e.desc}">
                <span class="effect-icon"><i class="fas ${e.icon}"></i></span>
                <span class="effect-label">${e.label}</span>
            </button>
        `).join('');

        function syncUI() {
            const cur = currentEffect();
            grid.querySelectorAll('.dsp-effect-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.effect === cur);
            });
        }

        grid.addEventListener('click', (e) => {
            const btn = e.target.closest('.dsp-effect-btn');
            if (!btn) return;
            previewEnd();
            setEffect(btn.dataset.effect);
            syncUI();
            const meta = EFFECTS.find(x => x.id === btn.dataset.effect);
            if (btn.dataset.effect !== 'none') {
                window.App.info(`تم تفعيل وضع: ${meta?.label || btn.dataset.effect}`, { duration: 1500 });
            }
        });

        grid.addEventListener('mouseover', (e) => {
            const btn = e.target.closest('.dsp-effect-btn');
            if (!btn) return;
            if (btn.dataset.effect === currentEffect()) return;
            previewStart(btn.dataset.effect);
        });

        grid.addEventListener('mouseleave', () => previewEnd());

        document.addEventListener('click', (e) => {
            if (!panel.contains(e.target)) previewEnd();
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') previewEnd();
        });

        syncUI();
        document.addEventListener('app:modalEffectChanged', syncUI);
        return true;
    }

    /* ══════════ 6. PUBLIC API ══════════ */
    Object.assign(window.App, {
        modalEffects: {
            list: () => EFFECTS.slice(),
            get: () => currentEffect(),
            set: (id) => setEffect(id),
            preview: (id) => previewStart(id),
            clearPreview: () => previewEnd(),
            applyNow: () => applyEffect(currentEffect()),
            isValid,
            isSupported: () => (
                typeof CSS !== 'undefined' &&
                (CSS.supports('backdrop-filter', 'blur(10px)') ||
                 CSS.supports('-webkit-backdrop-filter', 'blur(10px)'))
            )
        }
    });

    /* ══════════ 7. BOOT ══════════ */
    function init() {
        applyEffect(currentEffect());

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

        console.log('[ModalEffects] Ready —', EFFECTS.length, 'effects');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();