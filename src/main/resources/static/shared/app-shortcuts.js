(function () {
    'use strict';

    if (!window.App) {
        console.warn('[Shortcuts] window.App not loaded — aborting');
        return;
    }

    /* ══════════ 1. CONFIG ══════════ */
    const KEYS = {
        enabled: 'app.shortcutsEnabled',
        helpSeen: 'app.shortcutsHelpSeen',
        debug: 'app.shortcutsDebug'
    };

    const IS_MAC = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
    const MOD = IS_MAC ? '⌘' : 'Ctrl';
    const ALT = IS_MAC ? '⌥' : 'Alt';
    const SHIFT = IS_MAC ? '⇧' : 'Shift';

    /* ══════════ 2. HELPERS ══════════ */
    const INPUT_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];
    const isEditable = (el) =>
        el && (INPUT_TAGS.includes(el.tagName) || el.isContentEditable);

    const SAFE_TEXT_TYPES = ['text', 'email', 'tel', 'url', 'password', 'search'];

    function isSafeTextField(el) {
        if (!el || el.tagName !== 'INPUT') return false;
        const type = (el.type || 'text').toLowerCase();
        return SAFE_TEXT_TYPES.includes(type);
    }

    function hasOpenAutocomplete(el) {
        if (!el) return false;
        const parent = el.closest('.search-item, .cust-field, .search-group, .items-toolbar, .search-bar');
        if (!parent) return false;
        const dd = parent.querySelector('.autocomplete-dropdown.show, .autocomplete-dropdown:not([hidden]), .cust-autocomplete.show');
        return !!(dd && dd.children.length > 0);
    }

    const isMac = () => IS_MAC;

    const isDebug = () => {
        try { return localStorage.getItem(KEYS.debug) === 'true'; } catch { return false; }
    };

    /* ══════════ 3. ACTION HELPERS ══════════ */
    let palette = null;

    function toggleSettingsPanel() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return;
        panel.classList.toggle('open');
        if (panel.classList.contains('open')) {
            const input = panel.querySelector('#dspSearchInput');
            if (input) setTimeout(() => input.focus(), 80);
        }
    }

    function toggleDarkMode() {
        const current = window.App.getTheme();
        const pair = window.App.getThemePair(current);
        const next = pair || (window.App.isDark(current) ? 'nord' : 'nord-dark');
        window.App.setTheme(next);
        document.querySelectorAll('.dsp-theme-item').forEach(el =>
            el.classList.toggle('active', el.dataset.theme === next));
        window.App.info(`تم التبديل إلى: ${next}`, { duration: 1800 });
    }

    function changeFontSize(dir) {
        const sizes = ['small', 'medium', 'large'];
        const current = window.App.getFontSize();
        const idx = sizes.indexOf(current);
        const next = sizes[Math.max(0, Math.min(sizes.length - 1, idx + dir))];
        if (next === current) return;
        window.App.setFontSize(next);
        window.App.info(`حجم الخط: ${next}`, { duration: 1500 });
    }

    function resetFontSize() {
        window.App.setFontSize('medium');
        window.App.info('حجم الخط: افتراضي', { duration: 1500 });
    }

    function changeLineHeight(dir) {
        const heights = ['1.3', '1.5', '1.8'];
        const current = window.App.getLineHeight();
        const idx = heights.indexOf(current);
        const next = heights[Math.max(0, Math.min(heights.length - 1, idx + dir))];
        if (next === current) return;
        window.App.setLineHeight(next);
        window.App.info(`تباعد الأسطر: ${next}`, { duration: 1500 });
    }

    function focusSearch() {
        const pageSearch = document.querySelector(
            '.search-panel input, .search-bar input, [data-search-input], input[type="search"]'
        );
        if (pageSearch) {
            pageSearch.focus();
            pageSearch.select?.();
            return true;
        }
        return false;
    }

    /* ══════════ SEARCH BUTTON ══════════ */
    function clickSearchButton() {
        const selectors = [
            '.search-actions button.btn-primary-sm',
            '.tab-toolbar button.btn-search-sm',
            '.filter-bar button.btn-apply',
            '.filter-panel button.btn-primary',
            '.search-panel button.btn-search',
            'button[onclick*="searchInvoices"]',
            'button[onclick*="loadItems"]',
            'button[onclick*="loadEquipment"]',
            'button[onclick*="renderCategories"]',
            'button[onclick*="renderTypes"]',
            'button[onclick*="renderUnitTypes"]',
            'button[onclick*="refreshStats"]',
            'button[data-search-btn]',
            '.btn-search-sm',
            '.btn-search',
            '.search-btn'
        ];

        for (const sel of selectors) {
            const btns = document.querySelectorAll(sel);
            for (const btn of btns) {
                if (btn && btn.offsetParent !== null && !btn.disabled) {
                    btn.click();
                    window.App.info('🔍 تم تشغيل البحث', { duration: 1200 });
                    return true;
                }
            }
        }

        const input = document.querySelector(
            '.search-bar input, .search-panel input, [data-search-input], input[type="search"]'
        );
        if (input && input.offsetParent !== null) {
            input.focus();
            const ev = new KeyboardEvent('keydown', {
                key: 'Enter', code: 'Enter', bubbles: true, cancelable: true
            });
            input.dispatchEvent(ev);
            window.App.info('🔍 تم تشغيل البحث', { duration: 1200 });
            return true;
        }

        window.App.warning('لا يوجد زر بحث في هذه الصفحة');
        return false;
    }

    function gotoNavItem(index) {
        const items = document.querySelectorAll('.sidebar .nav-item');
        const item = items[index];
        if (item) item.click();
    }

    function gotoHome() {
        const items = document.querySelectorAll('.sidebar .nav-item');
        if (!items.length) return;
        items[0].click();
    }

    /* ═══════════════════════════════════════════════════════════════
       ✅ FIX #3: saveCurrentForm — يدور على view-modal-overlay كمان
       - قبل: كان بيدور على .modal.open / .modal.show / .view-modal.open (كلاسات مش موجودة)
       - بعد: يدور على .modal-overlay.active / .view-modal-overlay.active (الموجودين فعلاً)
       ═══════════════════════════════════════════════════════════════ */
    function saveCurrentForm() {
        const modalForm = document.querySelector(
            '.modal-overlay.active form, .view-modal-overlay.active form, ' +
            '.modal.open form, .modal.show form, .view-modal.open form'
        );
        if (modalForm) { submitForm(modalForm); return; }
        const primary = document.querySelector('form[data-primary], form.primary-form');
        if (primary) { submitForm(primary); return; }
        const visible = Array.from(document.querySelectorAll('form'))
            .find(f => f.offsetParent !== null);
        if (visible) { submitForm(visible); return; }
        window.App.warning('لا يوجد نموذج نشط');
    }

    function saveAndCloseForm() {
        const modalForm = document.querySelector(
            '.modal-overlay.active form, .view-modal-overlay.active form, ' +
            '.modal.open form, .modal.show form'
        );
        if (modalForm) { submitForm(modalForm, true); return; }
        saveCurrentForm();
    }

    function submitForm(form, closeAfter = false) {
        if (!form) return;
        const submitBtn = form.querySelector('button[type="submit"], button:not([type])');
        if (submitBtn && !submitBtn.disabled) submitBtn.click();
        else if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.submit();
        if (closeAfter) {
            setTimeout(() => {
                const modal = document.querySelector(
                    '.modal-overlay.active, .view-modal-overlay.active, ' +
                    '.modal.open, .modal.show'
                );
                if (modal) {
                    const closeBtn = modal.querySelector('[data-close], .close-btn, .modal-close');
                    if (closeBtn) closeBtn.click();
                }
            }, 350);
        }
    }

    function exportTableCSV() {
        const table = document.querySelector('table');
        if (!table) { window.App.warning('لا يوجد جدول في الصفحة'); return; }
        const rows = Array.from(table.querySelectorAll('tr'));
        const csv = rows.map(row =>
            Array.from(row.querySelectorAll('th,td'))
                .map(cell => {
                    const text = (cell.innerText || '').trim().replace(/"/g, '""');
                    return `"${text}"`;
                })
                .join(',')
        ).join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `table-${new Date().toISOString().slice(0,10)}.csv`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        window.App.success('تم تصدير الجدول');
    }

    function printTable() {
        const table = document.querySelector('table');
        if (!table) { window.App.warning('لا يوجد جدول للطباعة'); return; }
        window.print();
    }

    function refreshData() {
        const refreshBtn = document.querySelector('[data-refresh], .refresh-btn, #btnRefresh');
        if (refreshBtn) { refreshBtn.click(); return; }
        window.App.info('تحديث...', { duration: 800 });
        setTimeout(() => window.location.reload(), 400);
    }

    /* ═══════════════════════════════════════════════════════════════
       ✅ FIX #2: paginate — يدور على أزرار الـ pagination الحقيقية
       - قبل: كان بيدور على .pagination .next / [data-page="next"] (مش موجودين)
       - بعد: يدور على .pagination-container / .pagination-bar buttons
              بأزرار تحديد موقعها في الـ DOM (first/prev/next/last)
       ═══════════════════════════════════════════════════════════════ */
    function paginate(dir) {
        // المحاولة الأولى: selectors مباشرة (لو موجودة)
        let btn = document.querySelector(
            dir > 0
                ? '.pagination .next:not([disabled]), [data-page="next"]:not([disabled])'
                : '.pagination .prev:not([disabled]), [data-page="prev"]:not([disabled])'
        );
        if (btn) { btn.click(); return true; }

        // المحاولة الثانية: من داخل .pagination-container
        // الأزرار في الترتيب: [prev] [1] [2] ... [next] [info]
        const containers = document.querySelectorAll('.pagination-container, .pagination-bar, .pagination');
        for (const container of containers) {
            const buttons = Array.from(container.querySelectorAll('button:not([disabled])'))
                .filter(b => {
                    // استبعد أزرار أرقام الصفحات (اللي فيها نص رقمي)
                    const txt = (b.textContent || '').trim();
                    return !/^\d+$/.test(txt) && b.offsetParent !== null;
                });
            if (buttons.length < 2) continue;

            // في معظم الحالات: أول زرار = prev/first، آخر زرار = next/last
            const target = dir > 0 ? buttons[buttons.length - 1] : buttons[0];
            if (target) { target.click(); return true; }
        }

        return false;
    }

    function paginateFirst() {
        // محاولة selectors مباشرة
        let btn = document.querySelector('.pagination .first, [data-page="first"]');
        if (btn) { btn.click(); return true; }

        // من داخل الحاوية — أول زرار (اللي بيودي لأول صفحة)
        const containers = document.querySelectorAll('.pagination-container, .pagination-bar, .pagination');
        for (const container of containers) {
            const buttons = Array.from(container.querySelectorAll('button:not([disabled])'))
                .filter(b => b.offsetParent !== null);
            if (buttons.length > 0) {
                buttons[0].click();
                return true;
            }
        }
        return false;
    }

    function paginateLast() {
        // محاولة selectors مباشرة
        let btn = document.querySelector('.pagination .last, [data-page="last"]');
        if (btn) { btn.click(); return true; }

        // من داخل الحاوية — آخر زرار (اللي بيودي لآخر صفحة)
        const containers = document.querySelectorAll('.pagination-container, .pagination-bar, .pagination');
        for (const container of containers) {
            const buttons = Array.from(container.querySelectorAll('button:not([disabled])'))
                .filter(b => b.offsetParent !== null);
            if (buttons.length > 0) {
                buttons[buttons.length - 1].click();
                return true;
            }
        }
        return false;
    }

    /* ══════════ ✅ LOGOUT — ينتظر الـ API بمهلة قصوى ══════════ */
    function logout() {
        const path = window.location.pathname;
        const depth = (path.match(/\//g) || []).length;
        const target = depth >= 2 ? '../index.html' : 'index.html';

        const done = () => { window.location.href = target; };

        try {
            Promise.race([
                App.fetch('/api/users/logout', { method: 'POST' }).catch(() => {}),
                new Promise(r => setTimeout(r, 800))
            ]).finally(done);
        } catch (e) {
            done();
        }
    }

    /* ══════════ 4. INJECT HELP BUTTON ══════════ */
    function injectHelpButton() {
        const panel = document.querySelector('.display-settings-panel');
        if (!panel) return false;
        if (panel.querySelector('[data-shortcuts-btn]')) return true;
        const resetSection = panel.querySelector('#dspReset')?.closest('.dsp-section');
        if (!resetSection) return false;
        const section = document.createElement('div');
        section.className = 'dsp-section';
        section.innerHTML = `
            <button class="dsp-shortcuts-btn" type="button" data-shortcuts-btn
                    title="عرض جميع الاختصارات">
                <i class="fas fa-keyboard"></i>
                <span class="label">عرض الاختصارات</span>
                <kbd>${SHIFT}+?</kbd>
            </button>
        `;
        resetSection.before(section);
        section.querySelector('[data-shortcuts-btn]').addEventListener('click', () => {
            panel.classList.remove('open');
            setTimeout(() => showHelp(), 160);
        });
        return true;
    }

    function showHelp() {
        if (typeof Swal === 'undefined') return;
        const buildHtml = (filter = '') => {
            const q = filter.trim().toLowerCase();
            const categories = {};
            SHORTCUTS.forEach(sc => {
                if (q) {
                    const inLabel = sc.label.toLowerCase().includes(q);
                    const inKeys = sc.keys.toLowerCase().includes(q);
                    const inCat = sc.category.toLowerCase().includes(q);
                    if (!inLabel && !inKeys && !inCat) return;
                }
                if (!categories[sc.category]) categories[sc.category] = [];
                categories[sc.category].push(sc);
            });
            if (!Object.keys(categories).length) {
                return `<div style="text-align:center;padding:2rem 1rem;color:var(--text-muted);font-size:.85rem;">
                    <i class="fas fa-search" style="font-size:2rem;opacity:.3;display:block;margin-bottom:.6rem;"></i>
                    لا توجد اختصارات مطابقة</div>`;
            }
            return Object.entries(categories).map(([cat, list]) => `
                <div class="shortcuts-category">
                    <div class="shortcuts-category-title">
                        <i class="fas ${list[0].icon}"></i> ${cat}
                        <span style="margin-right:auto;font-size:.65rem;opacity:.6;">${list.length}</span>
                    </div>
                    ${list.map(sc => `
                        <div class="shortcuts-row">
                            <span class="desc">
                                <i class="fas ${sc.icon}"></i>
                                <span>${sc.label}</span>
                            </span>
                            <kbd>${formatKeys(sc.keys)}</kbd>
                        </div>
                    `).join('')}
                </div>
            `).join('');
        };
        Swal.fire({
            title: '<i class="fas fa-keyboard" style="color:var(--accent);"></i> اختصارات الكيبورد',
            html: `
                <div style="text-align:right;">
                    <div class="shortcuts-search">
                        <input type="text" id="shortcutsSearchInput"
                               placeholder="ابحث عن اختصار أو وظيفة..." autocomplete="off">
                        <i class="fas fa-search"></i>
                    </div>
                    <div class="shortcuts-grid" id="shortcutsList">${buildHtml()}</div>
                    <div class="shortcuts-footer">
                        <i class="fas fa-info-circle"></i>
                        المجموع: <strong>${SHORTCUTS.length}</strong> اختصار
                        • ${isMac() ? '🍎 macOS' : '🪟 Windows / Linux'}
                    </div>
                </div>
            `,
            width: 560,
            showConfirmButton: false,
            showCloseButton: true,
            customClass: { popup: 'shortcuts-popup' },
            didOpen: () => {
                const input = document.getElementById('shortcutsSearchInput');
                const list = document.getElementById('shortcutsList');
                if (!input || !list) return;
                input.focus();
                input.addEventListener('input', (e) => { list.innerHTML = buildHtml(e.target.value); });
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                        e.stopPropagation();
                        if (input.value) {
                            input.value = '';
                            list.innerHTML = buildHtml();
                        } else Swal.close();
                    }
                });
            }
        });
    }

    function formatKeys(combo) {
        return combo
            .replace(/Ctrl/g, MOD)
            .replace(/Alt/g, ALT)
            .replace(/Shift/g, SHIFT)
            .replace(/NumpadEnter/g, 'NumEnter')
            .replace(/ArrowUp/g, '↑')
            .replace(/ArrowDown/g, '↓')
            .replace(/ArrowLeft/g, '←')
            .replace(/ArrowRight/g, '→')
            .replace(/Space/g, '␣');
    }

    /* ══════════ 5. SHORTCUT DEFINITIONS ══════════ */
    const SHORTCUTS = [
        { id: 'toggle-sidebar',   keys: 'Ctrl+B',              label: 'فتح/قفل القائمة الجانبية',  icon: 'fa-bars',        category: 'التنقل',  handler: () => window.App.toggleSidebar() },
        { id: 'cmd-palette',      keys: 'Ctrl+K',              label: 'Command Palette',           icon: 'fa-terminal',    category: 'التنقل',  handler: () => openPalette() },
        { id: 'nav-1',            keys: 'Alt+1',               label: 'الصفحة 1',                  icon: 'fa-hashtag',     category: 'التنقل',  handler: () => gotoNavItem(0) },
        { id: 'nav-2',            keys: 'Alt+2',               label: 'الصفحة 2',                  icon: 'fa-hashtag',     category: 'التنقل',  handler: () => gotoNavItem(1) },
        { id: 'nav-3',            keys: 'Alt+3',               label: 'الصفحة 3',                  icon: 'fa-hashtag',     category: 'التنقل',  handler: () => gotoNavItem(2) },
        { id: 'nav-4',            keys: 'Alt+4',               label: 'الصفحة 4',                  icon: 'fa-hashtag',     category: 'التنقل',  handler: () => gotoNavItem(3) },
        { id: 'nav-5',            keys: 'Alt+5',               label: 'الصفحة 5',                  icon: 'fa-hashtag',     category: 'التنقل',  handler: () => gotoNavItem(4) },
        { id: 'nav-6',            keys: 'Alt+6',               label: 'الصفحة 6',                  icon: 'fa-hashtag',     category: 'التنقل',  handler: () => gotoNavItem(5) },
        { id: 'nav-home',         keys: 'Alt+H',               label: 'الصفحة الرئيسية',           icon: 'fa-home',        category: 'التنقل',  handler: () => gotoHome() },

        /* ─── النماذج ─── */
        { id: 'save-form',        keys: 'Ctrl+S',              label: 'حفظ النموذج',               icon: 'fa-save',        category: 'النماذج', handler: () => saveCurrentForm() },
        { id: 'save-close',       keys: 'Ctrl+Enter',          label: 'حفظ + إغلاق',               icon: 'fa-check-double',category: 'النماذج', handler: () => saveAndCloseForm() },
        { id: 'field-next-down',  keys: 'ArrowDown',           label: 'الحقل التالي (↓)',          icon: 'fa-arrow-down',  category: 'النماذج', handler: () => moveFieldFromElement(document.activeElement, +1), contextual: true },
        { id: 'field-prev-up',    keys: 'ArrowUp',             label: 'الحقل السابق (↑)',          icon: 'fa-arrow-up',    category: 'النماذج', handler: () => moveFieldFromElement(document.activeElement, -1), contextual: true },
        { id: 'field-next-enter', keys: 'Enter',               label: 'الحقل التالي (Enter)',      icon: 'fa-level-down-alt', category: 'النماذج', handler: () => moveFieldFromElement(document.activeElement, +1) },
        { id: 'field-prev-enter', keys: 'Shift+Enter',         label: 'الحقل السابق (Shift+Enter)',icon: 'fa-level-up-alt',category: 'النماذج', handler: () => moveFieldFromElement(document.activeElement, -1) },

        /* ─── البحث ─── */
        { id: 'focus-search',     keys: 'Ctrl+F',              label: 'التركيز على البحث',         icon: 'fa-search',      category: 'البحث',   handler: () => { focusSearch(); } },
        { id: 'run-search',       keys: 'F3',                  label: 'تشغيل البحث',               icon: 'fa-search-plus', category: 'البحث',   handler: () => clickSearchButton() },
        { id: 'run-search-num',   keys: 'Ctrl+NumpadEnter',    label: 'تشغيل البحث (Numpad)',      icon: 'fa-search-plus', category: 'البحث',   handler: () => clickSearchButton() },

        /* ─── الجداول ─── */
        { id: 'export-csv',       keys: 'Ctrl+E',              label: 'تصدير الجدول CSV',          icon: 'fa-file-csv',    category: 'الجداول', handler: () => exportTableCSV() },
        { id: 'print',            keys: 'Ctrl+P',              label: 'طباعة',                     icon: 'fa-print',       category: 'الجداول', handler: () => printTable() },
        { id: 'refresh',          keys: 'Ctrl+R',              label: 'تحديث البيانات',            icon: 'fa-sync',        category: 'الجداول', handler: () => refreshData() },
        { id: 'page-prev',        keys: 'ArrowLeft',           label: 'الصفحة السابقة',            icon: 'fa-chevron-left',category: 'الجداول', handler: () => paginate(-1), contextual: true },
        { id: 'page-next',        keys: 'ArrowRight',          label: 'الصفحة التالية',            icon: 'fa-chevron-right',category:'الجداول', handler: () => paginate(1),  contextual: true },
        { id: 'page-first',       keys: 'Home',                label: 'الصفحة الأولى',             icon: 'fa-angle-double-left', category: 'الجداول', handler: () => paginateFirst(), contextual: true },
        { id: 'page-last',        keys: 'End',                 label: 'الصفحة الأخيرة',            icon: 'fa-angle-double-right',category: 'الجداول', handler: () => paginateLast(),  contextual: true },

        /* ─── العرض ─── */
        { id: 'settings-panel',   keys: 'Ctrl+Shift+Space',    label: 'إعدادات العرض',             icon: 'fa-cog',         category: 'العرض',   handler: () => toggleSettingsPanel() },
        { id: 'toggle-dark',      keys: 'Ctrl+Alt+D',          label: 'تبديل الوضع الليلي',        icon: 'fa-adjust',      category: 'العرض',   handler: () => toggleDarkMode() },
        { id: 'font-inc',         keys: 'Ctrl+=',              label: 'تكبير الخط',                icon: 'fa-search-plus', category: 'العرض',   handler: () => changeFontSize(1) },
        { id: 'font-dec',         keys: 'Ctrl+-',              label: 'تصغير الخط',                icon: 'fa-search-minus',category: 'العرض',   handler: () => changeFontSize(-1) },
        { id: 'font-reset',       keys: 'Ctrl+0',              label: 'الحجم الافتراضي',           icon: 'fa-undo-alt',    category: 'العرض',   handler: () => resetFontSize() },
        { id: 'lh-inc',           keys: 'Ctrl+Alt+ArrowRight', label: 'زيادة تباعد الأسطر',        icon: 'fa-arrows-alt-v',category: 'العرض',   handler: () => changeLineHeight(1) },
        { id: 'lh-dec',           keys: 'Ctrl+Alt+ArrowLeft',  label: 'تقليل تباعد الأسطر',        icon: 'fa-arrows-alt-v',category: 'العرض',   handler: () => changeLineHeight(-1) },

        /* ─── الحساب ─── */
        { id: 'logout',           keys: 'Ctrl+Shift+L',        label: 'تسجيل الخروج',              icon: 'fa-sign-out-alt',category: 'الحساب',  handler: () => logout() },

        /* ─── متنوع ─── */
        { id: 'show-help',        keys: 'Shift+?',             label: 'عرض الاختصارات',            icon: 'fa-keyboard',    category: 'مساعدة',  handler: () => showHelp() }
    ];

    /* ══════════ 6. KEY MATCHING ══════════ */
    function parseKeys(combo) {
        return combo.toLowerCase().split('+').map(k => k.trim()).sort();
    }

    function normalizeKey(e, combo) {
        const code = e.code || '';
        if (code === 'NumpadEnter') return 'numpadenter';
        if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
        if (/^Digit[0-9]$/.test(code)) return code.slice(5);
        if (/^Numpad[0-9]$/.test(code)) return code.slice(6);
        if (code === 'NumpadAdd')      return '=';
        if (code === 'NumpadSubtract') return '-';
        if (code === 'NumpadMultiply') return '*';
        if (code === 'NumpadDivide')   return '/';
        if (code === 'NumpadDecimal')  return '.';
        if (code === 'Space') return 'space';
        let key = e.key.toLowerCase();
        if (combo.toLowerCase().includes('ctrl+=') && (e.key === '=' || e.key === '+')) return '=';
        if (key === ' ') key = 'space';
        return key;
    }

    function matches(e, combo) {
        if (combo === 'Shift+?') return e.shiftKey && e.key === '?';
        const parts = parseKeys(combo);
        const pressed = [];
        if (e.ctrlKey || e.metaKey) pressed.push('ctrl');
        if (e.shiftKey)             pressed.push('shift');
        if (e.altKey)               pressed.push('alt');
        pressed.push(normalizeKey(e, combo));
        pressed.sort();
        if (parts.length !== pressed.length) return false;
        return parts.every((p, i) => p === pressed[i]);
    }

    function findMatch(e) {
        return SHORTCUTS.find(sc => matches(e, sc.keys));
    }

    /* ══════════ 7. COMMAND PALETTE ══════════ */
    function buildPalette() {
        const overlay = document.createElement('div');
        overlay.className = 'cmd-palette-overlay';
        overlay.innerHTML = `
            <div class="cmd-palette" role="dialog" aria-label="Command Palette">
                <div class="cmd-palette-header">
                    <i class="fas fa-search"></i>
                    <input type="text" id="cmdInput" placeholder="ابحث عن أمر أو صفحة..." autocomplete="off">
                    <kbd>Esc</kbd>
                </div>
                <div class="cmd-palette-list" id="cmdList" role="listbox"></div>
                <div class="cmd-palette-footer">
                    <span><kbd>↑</kbd> <kbd>↓</kbd> للتنقل</span>
                    <span><kbd>Enter</kbd> للاختيار</span>
                    <span><kbd>Esc</kbd> للإغلاق</span>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const input = overlay.querySelector('#cmdInput');
        const list = overlay.querySelector('#cmdList');
        let activeIndex = 0;
        let items = [];

        function buildItems() {
            const result = [];
            const navItems = document.querySelectorAll('.sidebar .nav-item');

            navItems.forEach((el, i) => {
                const label = el.querySelector('span')?.textContent?.trim() || el.textContent.trim();
                const icon = el.querySelector('i')?.className || 'fas fa-file';
                const hint = i < 6 ? `${ALT}+${i + 1}` : '';
                result.push({ group: 'الصفحات', label, icon, hint, action: () => el.click() });
            });

            SHORTCUTS.forEach(sc => {
                if (['nav-1','nav-2','nav-3','nav-4','nav-5','nav-6','nav-home'].includes(sc.id)) return;
                if (sc.contextual) return;
                result.push({ group: 'الأوامر', label: sc.label, icon: sc.icon, hint: formatKeys(sc.keys), action: sc.handler });
            });
            return result;
        }

        function render(filter = '') {
            const q = filter.trim().toLowerCase();
            const all = buildItems();
            items = q ? all.filter(it => it.label.toLowerCase().includes(q) || it.group.toLowerCase().includes(q)) : all;
            if (!items.length) {
                list.innerHTML = `<div class="cmd-palette-empty"><i class="fas fa-search"></i>لا توجد نتائج مطابقة</div>`;
                activeIndex = -1;
                return;
            }
            activeIndex = 0;
            let html = '';
            let currentGroup = '';
            items.forEach((it, idx) => {
                if (it.group !== currentGroup) {
                    html += `<div class="cmd-palette-group">${it.group}</div>`;
                    currentGroup = it.group;
                }
                html += `<div class="cmd-palette-item ${idx === 0 ? 'active' : ''}" data-index="${idx}" role="option">
                    <i class="${it.icon}"></i>
                    <span class="label">${window.App.escapeHtml(it.label)}</span>
                    ${it.hint ? `<span class="hint">${it.hint}</span>` : ''}
                </div>`;
            });
            list.innerHTML = html;
        }

        function updateActive(newIdx) {
            if (!items.length) return;
            activeIndex = (newIdx + items.length) % items.length;
            list.querySelectorAll('.cmd-palette-item').forEach(el => {
                el.classList.toggle('active', parseInt(el.dataset.index, 10) === activeIndex);
            });
            const activeEl = list.querySelector('.cmd-palette-item.active');
            if (activeEl) activeEl.scrollIntoView({ block: 'nearest' });
        }

        function runActive() {
            if (activeIndex < 0 || !items[activeIndex]) return;
            const item = items[activeIndex];
            close();
            setTimeout(() => { try { item.action(); } catch (err) { console.error(err); } }, 60);
        }

        input.addEventListener('input', () => render(input.value));
        input.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); updateActive(activeIndex + 1); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); updateActive(activeIndex - 1); }
            else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); runActive(); }
            else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
        });
        list.addEventListener('click', (e) => {
            const el = e.target.closest('.cmd-palette-item');
            if (!el) return;
            activeIndex = parseInt(el.dataset.index, 10);
            runActive();
        });
        overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

        function open() {
            overlay.classList.add('open');
            input.value = '';
            render();
            setTimeout(() => input.focus(), 40);
        }
        function close() { overlay.classList.remove('open'); }

        return { open, close, isOpen: () => overlay.classList.contains('open') };
    }

    function openPalette() {
        if (!palette) palette = buildPalette();
        palette.open();
    }

    /* ══════════ 8. FIELD NAVIGATION ══════════ */
    function getFocusableFields(el) {
        const form = el.closest && el.closest('form');

        const container = form
            || (el.closest && el.closest('.modal, .view-modal, [role="dialog"], .modal-overlay'))
            || (el.closest && el.closest('.search-bar, .search-panel, .filter-bar, .filter-panel, .tab-toolbar, .items-toolbar, .search-group'))
            || document.body;

        const selector = [
            'input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]):not([type=checkbox]):not([type=radio]):not([disabled]):not([readonly])',
            'select:not([disabled])',
            'textarea:not([disabled]):not([readonly])'
        ].join(', ');

        return Array.from(container.querySelectorAll(selector))
            .filter(x => x.offsetParent !== null && !x.closest('[hidden]'));
    }

    function focusField(el) {
        if (!el) return;
        try {
            el.focus({ preventScroll: false });
            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            if (el.tagName === 'INPUT' &&
                ['text','number','search','email','tel','url','password'].includes(el.type)) {
                if (typeof el.select === 'function') el.select();
            }
        } catch {}
    }

    function moveFieldFromElement(el, dir) {
        if (!el || !isEditable(el)) return false;
        const fields = getFocusableFields(el);
        if (!fields.length) return false;
        const idx = fields.indexOf(el);
        if (idx === -1) return false;
        const targetIdx = idx + dir;
        if (targetIdx >= 0 && targetIdx < fields.length) {
            focusField(fields[targetIdx]);
            return true;
        }
        return false;
    }

    /* ═══════════════════════════════════════════════════════════════
       ✅ FIX #4: handleEnter — Ctrl+Enter بيشتغل في textarea
       ✅ FIX #1: SELECT مش بيتنقل منه بالـ Enter
       ═══════════════════════════════════════════════════════════════ */
    function handleEnter(e) {
        const el = e.target;

        /* ✅ FIX #1: SELECT — سيب المتصفح يفتح القائمة بنفسه */
        if (el.tagName === 'SELECT') return;

        /* ✅ FIX #4: TEXTAREA — اسمح بـ Ctrl+Enter للحفظ */
        if (el.tagName === 'TEXTAREA' || el.isContentEditable) {
            if ((e.ctrlKey || e.metaKey) && !e.altKey) {
                const form = el.closest('form');
                if (form) {
                    e.preventDefault();
                    const btn = form.querySelector('button[type="submit"], input[type="submit"], button:not([type]):not([disabled])');
                    if (btn && !btn.disabled) btn.click();
                    else if (typeof form.requestSubmit === 'function') form.requestSubmit();
                }
            }
            return;
        }

        if (palette && palette.isOpen()) return;

        // Ctrl + NumpadEnter → بحث
        if (e.ctrlKey && e.code === 'NumpadEnter') {
            e.preventDefault();
            clickSearchButton();
            return;
        }

        // Ctrl + Enter → حفظ
        if ((e.ctrlKey || e.metaKey) && !e.altKey) {
            const form = el.closest('form');
            if (!form) return;
            e.preventDefault();
            const btn = form.querySelector('button[type="submit"], input[type="submit"], button:not([type]):not([disabled])');
            if (btn && !btn.disabled) btn.click();
            else if (typeof form.requestSubmit === 'function') form.requestSubmit();
            return;
        }

        // Autocomplete dropdown مفتوح
        const ac = document.querySelector('.autocomplete-dropdown.show, .autocomplete-dropdown:not([hidden]), .cust-autocomplete.show');
        if (ac && ac.children.length > 0) {
            const active = ac.querySelector('.item-option.active, .item-option:hover') || ac.querySelector('.item-option');
            if (active) { e.preventDefault(); active.click(); return; }
        }

        if (el.matches('[data-search-input], .search-panel input, .search-bar input, input[type="search"]')) {
            if (el.form && el.form.dataset.noEnterNav !== '1') return;
            e.preventDefault();

            const btn = el.parentElement?.querySelector('[data-search-btn], .search-btn, button[type="submit"]')
                || el.closest('.search-group, .search-item')?.querySelector('button')
                || el.closest('.search-bar, .search-panel, .filter-bar, .filter-panel, .items-toolbar, .tab-toolbar')
                    ?.querySelector('button[data-search-btn], button.btn-search, button.btn-search-sm, button.btn-apply, button.btn-primary, button.btn-primary-sm');

            if (btn) { btn.click(); return; }

            clickSearchButton();
            return;
        }

        const form = el.closest('form');
        if (!form) return;

        const fields = getFocusableFields(el);
        const idx = fields.indexOf(el);
        if (idx === -1) return;

        e.preventDefault();

        if (e.shiftKey) {
            if (idx > 0) focusField(fields[idx - 1]);
            return;
        }

        if (idx < fields.length - 1) {
            focusField(fields[idx + 1]);
        } else {
            const btn = form.querySelector('button[type="submit"], input[type="submit"], button:not([type]):not([disabled])');
            if (btn) btn.focus();
        }
    }

    /* ══════════ 10. ARROW NAVIGATION ══════════ */
    function handleArrowNavigation(e) {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return false;

        const el = e.target;

        if (!isSafeTextField(el)) return false;

        if (hasOpenAutocomplete(el)) return false;

        const fields = getFocusableFields(el);
        if (fields.length < 2) return false;

        const idx = fields.indexOf(el);
        if (idx === -1) return false;

        const dir = e.key === 'ArrowDown' ? +1 : -1;
        const targetIdx = idx + dir;

        if (targetIdx >= 0 && targetIdx < fields.length) {
            e.preventDefault();
            e.stopPropagation();
            focusField(fields[targetIdx]);

            if (isDebug()) {
                console.log('[Shortcut] ArrowNav:', e.key, '→ field', targetIdx);
            }
            return true;
        }

        if (dir > 0 && idx === fields.length - 1) {
            e.preventDefault();
            e.stopPropagation();
            return true;
        }

        if (dir < 0 && idx === 0) {
            e.preventDefault();
            e.stopPropagation();
            return true;
        }

        return false;
    }

    /* ══════════ 11. KEY EVENT LISTENER ══════════ */
    let enabled = true;

    function onKeyDown(e) {
        if (!enabled) return;

        if (isDebug()) {
            console.log('[Shortcut keydown]', {
                key: e.key, code: e.code,
                alt: e.altKey, ctrl: e.ctrlKey, shift: e.shiftKey,
                target: e.target?.tagName, type: e.target?.type
            });
        }

        if (handleArrowNavigation(e)) return;

        if (e.key === 'Enter') {
            handleEnter(e);
            return;
        }

        if (isEditable(e.target) && e.key !== 'Escape') {
            if (!e.ctrlKey && !e.altKey && !e.metaKey) return;
        }

        if (e.key === 'Escape') {
            if (palette && palette.isOpen()) { palette.close(); e.preventDefault(); return; }
            const panel = document.querySelector('.display-settings-panel.open');
            if (panel) { panel.classList.remove('open'); }
            return;
        }

        const match = findMatch(e);
        if (!match) return;

        if (match.contextual) {
            if (isEditable(e.target)) return;
            const inTable = e.target.closest('.table-wrap, .table-container, .pagination, .pagination-bar, .invoices-table-wrap');
            if (!inTable && !document.activeElement?.closest?.('.table-wrap, .table-container, .pagination, .pagination-bar, .invoices-table-wrap')) return;
        }

        e.preventDefault();
        e.stopPropagation();

        try {
            match.handler();
            if (isDebug()) console.log('[Shortcut] fired:', match.id);
        } catch (err) {
            console.error('[Shortcuts]', match.id, err);
        }
    }

    /* ══════════ 12. PUBLIC API ══════════ */
    Object.assign(window.App, {
        shortcuts: {
            list: () => SHORTCUTS.slice(),
            showHelp,
            openPalette: () => openPalette(),
            runSearch: () => clickSearchButton(),
            nextField: () => moveFieldFromElement(document.activeElement, +1),
            prevField: () => moveFieldFromElement(document.activeElement, -1),
            enable: () => { enabled = true; try { localStorage.setItem(KEYS.enabled, 'true'); } catch {} },
            disable: () => { enabled = false; try { localStorage.setItem(KEYS.enabled, 'false'); } catch {} },
            isEnabled: () => enabled,
            isMac,
            setDebug: (on) => { try { localStorage.setItem(KEYS.debug, on ? 'true' : 'false'); } catch {} },
            isDebug,
            logout
        }
    });

    /* ══════════ 13. BOOT ══════════ */
    function init() {
        try {
            const saved = localStorage.getItem(KEYS.enabled);
            if (saved === 'false') enabled = false;
        } catch {}

        document.addEventListener('keydown', onKeyDown, true);

        if (!injectHelpButton()) {
            setTimeout(injectHelpButton, 100);
            setTimeout(injectHelpButton, 500);
            try {
                const obs = new MutationObserver(() => {
                    if (injectHelpButton()) obs.disconnect();
                });
                obs.observe(document.body, { childList: true, subtree: true });
            } catch {}
        }

        try {
            const seen = localStorage.getItem(KEYS.helpSeen);
            if (!seen && enabled) {
                setTimeout(() => {
                    window.App.info(
                        `اضغط <kbd>${SHIFT} + ?</kbd> لعرض الاختصارات أو <kbd>${MOD} + K</kbd> للأوامر السريعة`,
                        { duration: 7000, title: '💡 اختصارات الكيبورد' }
                    );
                    try { localStorage.setItem(KEYS.helpSeen, '1'); } catch {}
                }, 2500);
            }
        } catch {}

        console.log(`[Shortcuts] Ready — ${SHORTCUTS.length} shortcuts${isMac() ? ' (Mac)' : ''}`);
        if (isDebug()) console.log('[Shortcuts] 🐛 Debug mode is ON');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();