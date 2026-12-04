/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const escapeHtml = App.escapeHtml;

/* ═══ Tabs ═══ */
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
});

/* ═══ Date Helpers ═══ */
function daysUntil(dateStr) {
    if (!dateStr) return null;
    const target = new Date(dateStr);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    target.setHours(0, 0, 0, 0);
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
}

function daysBadge(days) {
    if (days === null) return '-';
    if (days < 0) return `<span class="days-remaining days-danger"><i class="fas fa-exclamation-circle"></i> منتهية (${Math.abs(days)} يوم)</span>`;
    if (days <= 7) return `<span class="days-remaining days-danger"><i class="fas fa-fire"></i> ${days} يوم</span>`;
    if (days <= 30) return `<span class="days-remaining days-warning"><i class="fas fa-clock"></i> ${days} يوم</span>`;
    return `<span class="days-remaining days-info"><i class="fas fa-hourglass-half"></i> ${days} يوم</span>`;
}

function statusBadgeForBatch(status) {
    switch (status) {
        case 'ACTIVE': return `<span class="badge badge-success">نشط</span>`;
        case 'EXPIRED': return `<span class="badge badge-danger">منتهي</span>`;
        case 'DEPLETED': return `<span class="badge badge-info">مستنفد</span>`;
        case 'CANCELLED': return `<span class="badge badge-warning">ملغى</span>`;
        default: return `<span class="badge">${escapeHtml(status) || '-'}</span>`;
    }
}

/* ═══════════════════════════════════════════════════════════════
   LEAD TIME PICKER (localStorage-backed)
   ═══════════════════════════════════════════════════════════════ */
const LEAD_TIME_KEY = 'app.alarms.leadTime';
const LEAD_TIME_DEFAULT = 30;
const LEAD_TIME_MIN = 1;
const LEAD_TIME_MAX = 365;

function getLeadTime() {
    const stored = localStorage.getItem(LEAD_TIME_KEY);
    const num = parseInt(stored, 10);
    return (!isNaN(num) && num >= LEAD_TIME_MIN && num <= LEAD_TIME_MAX) ? num : LEAD_TIME_DEFAULT;
}

function setLeadTime(days, silent) {
    days = parseInt(days, 10);
    if (isNaN(days) || days < LEAD_TIME_MIN) days = LEAD_TIME_MIN;
    if (days > LEAD_TIME_MAX) days = LEAD_TIME_MAX;

    localStorage.setItem(LEAD_TIME_KEY, String(days));

    const input = document.getElementById('leadTimeCustom');
    if (input && input.value !== String(days)) input.value = days;

    document.querySelectorAll('.lead-preset').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.days, 10) === days);
    });

    if (!silent) {
        App.info(`نطاق الإنذار: ${days} يوم`, { duration: 1200 });
    }

    return days;
}

/* ✨ إصلاح: debounce لتفادي toast spam */
function initLeadTimePicker() {
    const initial = getLeadTime();
    setLeadTime(initial, true);

    document.querySelectorAll('.lead-preset').forEach(btn => {
        btn.addEventListener('click', () => {
            setLeadTime(btn.dataset.days, true);
            clearTimeout(window._leadDebounce);
            window._leadDebounce = setTimeout(() => {
                loadExpiryAlerts();
                App.info(`نطاق الإنذار: ${btn.dataset.days} يوم`, { duration: 1200 });
            }, 300);
        });
    });

    const input = document.getElementById('leadTimeCustom');

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            setLeadTime(input.value, true);
            clearTimeout(window._leadDebounce);
            window._leadDebounce = setTimeout(() => {
                loadExpiryAlerts();
                App.info(`نطاق الإنذار: ${input.value} يوم`, { duration: 1200 });
            }, 300);
        }
    });

    input.addEventListener('change', () => {
        setLeadTime(input.value, true);
        clearTimeout(window._leadDebounce);
        window._leadDebounce = setTimeout(() => {
            loadExpiryAlerts();
            App.info(`نطاق الإنذار: ${input.value} يوم`, { duration: 1200 });
        }, 300);
    });

    input.addEventListener('input', () => {
        if (input.value.startsWith('-')) input.value = input.value.replace('-', '');
        if (input.value.length > 3) input.value = input.value.slice(0, 3);
    });
}

/* ═══════════════════════════════════════════════════════════════
   LOAD EXPIRY ALERTS
   ═══════════════════════════════════════════════════════════════ */
async function loadExpiryAlerts() {
    const tbody = document.getElementById('expiryBody');
    const leadTime = getLeadTime();

    tbody.innerHTML = `<tr><td colspan="8" class="empty-row"><div class="loading-spinner"><i class="fas fa-spinner"></i> جاري التحميل...</div></td></tr>`;

    try {
        const list = await App.fetch(`/api/alerts/expiry?leadTimeDays=${leadTime}`) || [];

        document.getElementById('statExpiryCount').textContent = list.length;
        document.getElementById('expiryTabCount').textContent = list.length;

        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-row">
                <i class="fas fa-check-circle"></i>
                <div>لا توجد دفعات على وشك الانتهاء خلال ${leadTime} يوم</div>
            </td></tr>`;
            updateGeneralStatus();
            return;
        }

        tbody.innerHTML = list.map((b, idx) => {
            const days = daysUntil(b.expiryDate);
            return `<tr>
                <td>${idx + 1}</td>
                <td><strong>${escapeHtml(b.batchNumber) || '-'}</strong></td>
                <td>${escapeHtml(b.itemName) || '-'}</td>
                <td>${formatDate(b.expiryDate)}</td>
                <td>${daysBadge(days)}</td>
                <td><strong>${b.quantity ?? 0}</strong></td>
                <td>${escapeHtml(b.supplier) || '-'}</td>
                <td>${statusBadgeForBatch(b.status)}</td>
            </tr>`;
        }).join('');

        updateGeneralStatus();
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i>
            <div>فشل التحميل: ${escapeHtml(e.message)}</div>
        </td></tr>`;
        App.error('فشل تحميل إنذارات الصلاحية: ' + e.message);
    }
}

/* ═══════════════════════════════════════════════════════════════
   LOAD LOW STOCK ALERTS
   ═══════════════════════════════════════════════════════════════ */
async function loadLowStockAlerts() {
    const tbody = document.getElementById('lowStockBody');
    tbody.innerHTML = `<tr><td colspan="8" class="empty-row"><div class="loading-spinner"><i class="fas fa-spinner"></i> جاري التحميل...</div></td></tr>`;

    try {
        const list = await App.fetch('/api/alerts/low-stock') || [];

        document.getElementById('statLowStockCount').textContent = list.length;
        document.getElementById('lowStockTabCount').textContent = list.length;

        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-row">
                <i class="fas fa-check-circle"></i>
                <div>لا توجد أصناف تحتاج إعادة طلب حالياً</div>
            </td></tr>`;
            updateGeneralStatus();
            return;
        }

        tbody.innerHTML = list.map((item, idx) => {
            const reorder = parseFloat(item.reorderLevel) || 0;
            const current = parseFloat(item.currentQuantity ?? 0) || 0;
            const pct = reorder > 0 ? Math.min(100, (current / reorder) * 100) : 0;
            const cls = pct === 0 ? 'danger' : pct < 50 ? 'danger' : pct < 100 ? 'warning' : 'success';

            return `<tr>
                <td>${idx + 1}</td>
                <td><strong>${escapeHtml(item.itemName) || '-'}</strong></td>
                <td>${escapeHtml(item.categoryName) || '-'}</td>
                <td>${escapeHtml(item.typeName) || '-'}</td>
                <td>${escapeHtml(item.unitTypeName) || '-'}</td>
                <td>${reorder}</td>
                <td>${item.currentQuantity != null ? current : '-'}</td>
                <td>
                    <div class="stock-bar-wrap">
                        <div class="stock-bar">
                            <div class="stock-fill ${cls}" style="width:${pct}%;"></div>
                        </div>
                        <span class="stock-bar-text">${pct.toFixed(0)}%</span>
                    </div>
                </td>
            </tr>`;
        }).join('');

        updateGeneralStatus();
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i>
            <div>فشل التحميل: ${escapeHtml(e.message)}</div>
        </td></tr>`;
        App.error('فشل تحميل إنذارات المخزون: ' + e.message);
    }
}

/* ═══════════════════════════════════════════════════════════════
   UPDATE GENERAL STATUS
   ═══════════════════════════════════════════════════════════════ */
function updateGeneralStatus() {
    const expiryCount = parseInt(document.getElementById('statExpiryCount').textContent) || 0;
    const lowStockCount = parseInt(document.getElementById('statLowStockCount').textContent) || 0;
    const statusEl = document.getElementById('statGeneralStatus');
    const cardEl = statusEl.closest('.stat-card');

    cardEl.classList.remove('danger', 'warning', 'success');

    if (expiryCount === 0 && lowStockCount === 0) {
        statusEl.textContent = 'لا توجد إنذارات ✅';
        cardEl.classList.add('success');
    } else if (expiryCount > 0 && lowStockCount > 0) {
        statusEl.textContent = 'تحتاج متابعة ⚠️';
        cardEl.classList.add('danger');
    } else if (expiryCount > 0) {
        statusEl.textContent = 'دفعات قاربت على الانتهاء';
        cardEl.classList.add('warning');
    } else {
        statusEl.textContent = 'مخزون منخفض';
        cardEl.classList.add('warning');
    }
}

/* ═══════════════════════════════════════════════════════════════
   ✅ refreshAll(silent)
   - silent = false (زر التحديث): يعرض spinner + toast
   - silent = true (auto-refresh كل 5 دقايق): صامت تماماً
   ═══════════════════════════════════════════════════════════════ */
async function refreshAll(silent = false) {
    const btn = document.getElementById('refreshBtn');

    if (!silent) {
        btn.classList.add('refreshing');
    }

    try {
        await Promise.all([loadExpiryAlerts(), loadLowStockAlerts()]);
        if (!silent) {
            App.success('✅ تم تحديث الإنذارات');
        }
    } catch (e) {
        if (!silent) {
            App.error('حدث خطأ أثناء التحديث');
        } else {
            console.warn('Auto-refresh failed:', e);
        }
    } finally {
        if (!silent) {
            setTimeout(() => btn.classList.remove('refreshing'), 800);
        }
    }
}

/* ═══════════════════════════════════════════════════════════════
   LOGOUT
   ═══════════════════════════════════════════════════════════════ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══════════════════════════════════════════════════════════════
   INIT
   ═══════════════════════════════════════════════════════════════ */
initLeadTimePicker();
loadExpiryAlerts();
loadLowStockAlerts();

// ✅ auto-refresh كل 5 دقايق — صامت (silent = true)
setInterval(() => refreshAll(true), 5 * 60 * 1000);