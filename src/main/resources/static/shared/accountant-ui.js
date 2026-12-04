/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-UI.JS v1.1
   — 6 features with independent toggles
   — Each toggle has a description
   — Integrated into existing Display Settings Panel
   — Helper APIs for rendering
   ═══════════════════════════════════════════════════════════════ */

(function () {
    'use strict';

    if (!window.App) {
        console.warn('[AccountantUI] App not loaded — aborting');
        return;
    }

    const NS = 'app.accountantUI';

    const FEATURES = [
        {
            id: 'tooltips',
            label: 'Tooltips توضيحية',
            icon: 'fa-info-circle',
            def: true,
            desc: 'علامة (؟) جنب الأرقام — وقف عليها لتعرف معناها'
        },
        {
            id: 'legend',
            label: 'Legend الألوان',
            icon: 'fa-palette',
            def: true,
            desc: 'شريط ألوان فوق الصفحة يوضح معنى كل لون'
        },
        {
            id: 'smartNumbers',
            label: 'أرقام مختصرة (ألف/م)',
            icon: 'fa-compress',
            def: false,
            desc: 'يعرض 1,234,567 كـ 1.23 م — الرقم الكامل يظهر بالماوس'
        },
        {
            id: 'formulaNumbers',
            label: 'معادلة بالأرقام',
            icon: 'fa-calculator',
            def: true,
            desc: 'يعرض الحساب بأرقامك الفعلية بدل الصيغة النظرية'
        },
        {
            id: 'waterfall',
            label: 'Waterfall chart',
            icon: 'fa-chart-bar',
            def: false,
            desc: 'رسم بياني يوضح الربح خطوة بخطوة'
        },
        {
            id: 'emptyStates',
            label: 'Empty states محسّنة',
            icon: 'fa-inbox',
            def: true,
            desc: 'رسائل أوضح مع اقتراحات لما الصفحة تكون فاضية'
        }
    ];

    const get = (id, fb) => { try { return localStorage.getItem(`${NS}.${id}`) ?? fb; } catch { return fb; } };
    const set = (id, v) => { try { localStorage.setItem(`${NS}.${id}`, String(v)); } catch {} };

    const isOn = (id) => {
        const feat = FEATURES.find(f => f.id === id);
        const def = feat ? String(feat.def) : 'false';
        return get(id, def) === 'true';
    };

    function apply() {
        if (!document.body) return;
        FEATURES.forEach(f => {
            document.body.setAttribute(
                `data-acct-${f.id.replace(/([A-Z])/g, '-$1').toLowerCase()}`,
                isOn(f.id) ? 'on' : 'off'
            );
        });
    }

    /* ═══ Helper: Tip Icon ═══ */
    function tipIcon(text) {
        if (!text) return '';
        const safe = window.App.escapeHtml(String(text));
        return `<span class="tip-icon" data-tip="${safe}">؟</span>`;
    }

    /* ═══ Helper: Smart Numbers ═══ */
    function fmtSmart(v) {
        if (v === null || v === undefined) return '<span class="smart-num">0</span>';
        const n = Number(v);
        if (isNaN(n)) return `<span class="smart-num">${window.App.escapeHtml(String(v))}</span>`;
        const abs = Math.abs(n);
        const full = n.toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        let display;
        if (abs >= 1_000_000) {
            display = (n / 1_000_000).toFixed(2) + '<span class="unit">م</span>';
        } else if (abs >= 100_000) {
            display = (n / 1_000).toFixed(1) + '<span class="unit">ألف</span>';
        } else {
            display = full;
        }
        return `<span class="smart-num" title="${full}">${display}</span>`;
    }

    function fmtMoneyByMode(v) {
        return isOn('smartNumbers') ? fmtSmart(v) : window.App.fmtMoney(v);
    }

    /* ═══ Helper: Waterfall Chart ═══ */
    function waterfall(items) {
        if (!Array.isArray(items) || items.length === 0) return '';
        const maxVal = Math.max(...items.map(i => Math.abs(Number(i.value) || 0)), 1);
        return `<div class="wf-chart">
            ${items.map(i => {
                const v = Number(i.value) || 0;
                const w = (Math.abs(v) / maxVal) * 100;
                const cls = i.cls || (v > 0 ? 'positive' : v < 0 ? 'negative' : 'neutral');
                const display = i.display || window.App.fmtMoney(v);
                return `<div class="wf-row">
                    <div class="wf-label">${window.App.escapeHtml(i.label)}</div>
                    <div class="wf-bar-wrapper">
                        <div class="wf-bar ${cls}" style="width:${Math.max(w, 3)}%">${display}</div>
                    </div>
                </div>`;
            }).join('')}
        </div>`;
    }

    /* ═══ Helper: Formula with Real Numbers ═══ */
    function formulaCalc(config) {
        if (!config || !Array.isArray(config.lines)) return '';
        const title = config.title || 'المعادلة';
        return `<div class="formula-calc">
            <div class="fc-title"><i class="fas fa-calculator"></i> ${window.App.escapeHtml(title)}</div>
            ${config.lines.map(l => `
                <div class="fc-line ${l.type || ''}">
                    <span class="fc-label">${window.App.escapeHtml(l.label)}</span>
                    <span class="fc-value ${l.color || ''}">${l.value || ''}</span>
                </div>
            `).join('')}
        </div>`;
    }

    /* ═══ Helper: Empty State v2 ═══ */
    function emptyState(config) {
        config = config || {};
        const icon = config.icon || 'fa-inbox';
        const title = config.title || 'لا توجد بيانات';
        const subtitle = config.subtitle || '';
        const tips = Array.isArray(config.tips) ? config.tips : [];
        return `<div class="empty-state-v2">
            <i class="fas ${icon} es-icon"></i>
            <div class="es-title">${window.App.escapeHtml(title)}</div>
            ${subtitle ? `<div class="es-sub">${window.App.escapeHtml(subtitle)}</div>` : ''}
            ${tips.length ? `<ul class="es-tips">${tips.map(t => `<li>${window.App.escapeHtml(t)}</li>`).join('')}</ul>` : ''}
        </div>`;
    }

    /* ═══ Helper: Legend ═══ */
    function legend(items, hint) {
        if (!Array.isArray(items) || items.length === 0) return '';
        return `<div class="acct-legend">
            ${items.map(i => `<div class="legend-item">
                <span class="legend-dot" style="background:${i.color}"></span>
                <span>${window.App.escapeHtml(i.label)}</span>
            </div>`).join('')}
            ${hint ? `<div class="legend-hint">
                <i class="fas fa-info-circle"></i>
                ${window.App.escapeHtml(hint)}
            </div>` : ''}
        </div>`;
    }

    /* ═══ Settings Injection ═══ */
    function injectSettings() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return false;
        if (panel.querySelector('[data-accountant-ui="1"]')) return true;
        const resetSection = panel.querySelector('#dspReset')?.closest('.dsp-section');
        if (!resetSection) return false;

        const section = document.createElement('div');
        section.className = 'dsp-section';
        section.setAttribute('data-accountant-ui', '1');
        section.innerHTML = `
            <div class="dsp-title">
                <i class="fas fa-wand-magic"></i> تحسينات المحاسب
                <span style="margin-right:auto;font-size:.6rem;font-weight:700;color:var(--text-muted);background:var(--bg-hover);padding:.1rem .5rem;border-radius:1rem;">
                    ${FEATURES.length} خيار
                </span>
            </div>
            <div id="dspAcctList">
                ${FEATURES.map(f => `
                    <div class="dsp-toggle-row"
                         data-acct-row="${f.id}"
                         style="margin-bottom:8px;align-items:flex-start;padding:.7rem .8rem;">
                        <label style="flex-direction:column;align-items:flex-start;gap:3px;cursor:pointer;flex:1;min-width:0;">
                            <span style="display:flex;align-items:center;gap:.4rem;font-size:.82rem;font-weight:700;color:var(--text-primary);">
                                <i class="fas ${f.icon}" style="color:var(--accent);"></i>
                                ${f.label}
                            </span>
                            <small style="font-size:.68rem;color:var(--text-muted);font-weight:500;line-height:1.4;padding-right:1.3rem;">
                                ${f.desc}
                            </small>
                        </label>
                        <button type="button"
                                class="dsp-switch"
                                data-acct-toggle="${f.id}"
                                style="margin-top:.2rem;"></button>
                    </div>
                `).join('')}
            </div>
            <div style="font-size:.65rem;color:var(--text-muted);margin-top:.5rem;text-align:center;line-height:1.4;">
                <i class="fas fa-lightbulb" style="color:var(--warning);"></i>
                إعداداتك محفوظة في المتصفح
            </div>
        `;
        resetSection.before(section);

        const listEl = section.querySelector('#dspAcctList');

        function syncUI() {
            FEATURES.forEach(f => {
                const btn = listEl.querySelector(`[data-acct-toggle="${f.id}"]`);
                if (btn) btn.classList.toggle('active', isOn(f.id));
            });
        }

        listEl.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-acct-toggle]');
            if (!btn) return;
            const id = btn.dataset.acctToggle;
            set(id, !isOn(id));
            apply();
            syncUI();
            document.dispatchEvent(new CustomEvent('app:accountantUIChanged', {
                detail: { id, on: isOn(id) }
            }));
        });

        syncUI();
        document.addEventListener('app:accountantUIChanged', syncUI);
        return true;
    }

    /* ═══ Public API ═══ */
    Object.assign(window.App, {
        accountantUI: {
            isEnabled: isOn,
            set: (id, on) => { set(id, !!on); apply(); },
            apply,
            features: () => FEATURES.slice(),
            tipIcon,
            fmtSmart,
            fmtMoney: fmtMoneyByMode,
            waterfall,
            formulaCalc,
            emptyState,
            legend
        }
    });

    /* ═══ Boot ═══ */
    function init() {
        apply();

        if (!injectSettings()) {
            setTimeout(injectSettings, 100);
            setTimeout(injectSettings, 500);
            try {
                const obs = new MutationObserver(() => {
                    if (injectSettings()) obs.disconnect();
                });
                obs.observe(document.body, { childList: true, subtree: true });
            } catch {}
        }

        console.log('[AccountantUI] Ready — ' + FEATURES.length + ' features');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();