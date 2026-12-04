/* ═══════════════════════════════════════════════════════════
   admin-audit.js — VERSION 4 (DURATION-AWARE)
   - hides duration column when N/A (LOGIN/LOGOUT/etc.)
   - hides duration row in detail modal when null
   ═══════════════════════════════════════════════════════════ */

console.log('[Audit] VERSION 4 loaded — duration-aware');

/* ═══ Helpers ═══ */
const escapeHtml = (window.App && App.escapeHtml) ? App.escapeHtml : (s => String(s ?? ''));
const API_BASE = '/api/admin/audit-logs';
const PAGE_SIZE = 50;
const REFRESH_INTERVAL = 30000;

/* ✅ عمود "المدة" هو العمود رقم 8 (th + td) */
const DURATION_COL_INDEX = 8;

const ACTION_LABELS = {
    CREATE: 'إنشاء', UPDATE: 'تعديل', DELETE: 'حذف',
    SOFT_DELETE: 'حذف مؤقت', HARD_DELETE: 'حذف نهائي',
    RESTORE: 'استعادة', CANCEL: 'إلغاء', REVERSE: 'تراجع',
    LOGIN: 'دخول', LOGOUT: 'خروج',
    WRITE_OFF: 'إعدام', REPAY: 'سداد'
};

const ROLE_LABELS = {
    ADMIN: 'الإدارة', RECEPTIONIST: 'الاستقبال',
    STOREKEEPER: 'المخزن', ACCOUNTANT: 'المحاسب'
};

// حالة كل تاب
const state = {
    ADMIN:        { page: 0, totalPages: 0, totalElements: 0 },
    RECEPTIONIST: { page: 0, totalPages: 0, totalElements: 0 },
    STOREKEEPER:  { page: 0, totalPages: 0, totalElements: 0 },
    ACCOUNTANT:   { page: 0, totalPages: 0, totalElements: 0 }
};
let activeTab = 'ADMIN';
let autoRefreshOn = false;
let autoRefreshTimer = null;

/* ═══════════════════════════════════════════════════════════
   ✅ FIX #1: التاريخ المحلي (بدل UTC)
   ═══════════════════════════════════════════════════════════ */
function toISODate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/* ═══════════════════════════════════════════════════════════
   ✅ FIX #2: إضافة أيام لتاريخ (للاستخدام في safety buffer)
   ═══════════════════════════════════════════════════════════ */
function addDays(date, days) {
    const d = new Date(date);
    d.setDate(d.getDate() + days);
    return d;
}

/* ═══════════════════════════════════════════════════════════
   Helper: تنسيق التاريخ للعرض
   ═══════════════════════════════════════════════════════════ */
function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleString('ar-EG', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
}

function showSkeleton() {
    document.getElementById('tableBody').innerHTML =
        Array(8).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton" style="height:20px;border-radius:4px;"></div></td>'.repeat(9)}</tr>`
        ).join('');
}

/* ═══════════════════════════════════════════════════════════
   ✅ FIX: CSS لإخفاء عمود "المدة" لما ميكونش ليه لازمة
   ═══════════════════════════════════════════════════════════ */
function injectDurationColumnCss() {
    if (document.getElementById('audit-duration-css')) return;
    const style = document.createElement('style');
    style.id = 'audit-duration-css';
    style.textContent = `
        table.audit-hide-duration-col th:nth-child(${DURATION_COL_INDEX}),
        table.audit-hide-duration-col td:nth-child(${DURATION_COL_INDEX}) {
            display: none !important;
        }
    `;
    document.head.appendChild(style);
}

/* ═══════════════════════════════════════════════════════════
   ⏱️  Init
   ═══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
    // ✅ حقن CSS مرة واحدة
    injectDurationColumnCss();

    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // ✅ FIX #3: تمديد "إلى تاريخ" 3 أيام (safety buffer)
    const safeToDate = addDays(now, 3);

    document.getElementById('fromDate').value = toISODate(firstOfMonth);
    document.getElementById('toDate').value = toISODate(safeToDate);

    console.log('[Audit] Init dates:',
        'from =', document.getElementById('fromDate').value,
        '| to =', document.getElementById('toDate').value,
        '| now =', now.toString()
    );

    // ربط التابات
    document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.role));
    });

    // فلاتر
    document.getElementById('searchBtn').addEventListener('click', applyFilters);
    document.getElementById('resetBtn').addEventListener('click', resetFilters);
    document.getElementById('refreshBtn').addEventListener('click', () => {
        loadStats();
        loadTab(activeTab);
    });
    document.getElementById('autoRefreshBtn').addEventListener('click', toggleAutoRefresh);

    // Pagination
    document.getElementById('prevPageBtn').addEventListener('click', () => {
        if (state[activeTab].page > 0) {
            state[activeTab].page--;
            loadTab(activeTab);
        }
    });
    document.getElementById('nextPageBtn').addEventListener('click', () => {
        if (state[activeTab].page < state[activeTab].totalPages - 1) {
            state[activeTab].page++;
            loadTab(activeTab);
        }
    });

    // Modal
    document.getElementById('detailModalClose').addEventListener('click', closeDetailModal);
    document.getElementById('detailModalOverlay').addEventListener('click', e => {
        if (e.target === e.currentTarget) closeDetailModal();
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeDetailModal();
    });

    // Logout
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    // تحميل أولي
    loadStats();
    loadTab(activeTab);
});

/* ═══════════════════════════════════════════════════════════
   Tabs
   ═══════════════════════════════════════════════════════════ */
function switchTab(role) {
    activeTab = role;
    document.querySelectorAll('.tab-btn').forEach(t =>
        t.classList.toggle('active', t.dataset.role === role));
    loadTab(role);
    loadStats();
}

/* ═══════════════════════════════════════════════════════════
   Filters
   ═══════════════════════════════════════════════════════════ */
function buildQueryParams(page, role) {
    const p = new URLSearchParams();
    p.set('page', page);
    p.set('size', PAGE_SIZE);
    p.set('sort', 'createdAt,desc');
    if (role) p.set('role', role);

    const from = document.getElementById('fromDate').value;
    const to = document.getElementById('toDate').value;
    const action = document.getElementById('actionFilter').value;
    const success = document.getElementById('successFilter').value;

    if (from) p.set('from', from);
    if (to) p.set('to', to);
    if (action) p.set('action', action);
    if (success) p.set('success', success);

    return p;
}

function applyFilters() {
    Object.values(state).forEach(s => s.page = 0);
    loadStats();
    loadTab(activeTab);
}

function resetFilters() {
    const now = new Date();
    const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const safeToDate = addDays(now, 3);

    document.getElementById('fromDate').value = toISODate(firstOfMonth);
    document.getElementById('toDate').value = toISODate(safeToDate);
    document.getElementById('actionFilter').value = '';
    document.getElementById('successFilter').value = '';
    applyFilters();
}

/* ═══════════════════════════════════════════════════════════
   Stats
   ═══════════════════════════════════════════════════════════ */
async function loadStats() {
    try {
        const from = document.getElementById('fromDate').value;
        const to = document.getElementById('toDate').value;
        const params = new URLSearchParams();
        if (from) params.set('from', from);
        if (to) params.set('to', to);

        const data = await App.fetch(`${API_BASE}/stats?${params}`);
        if (!data) return;

        const perRole = data.perRole || {};

        // badges لكل تاب
        ['ADMIN', 'RECEPTIONIST', 'STOREKEEPER', 'ACCOUNTANT'].forEach(role => {
            const badge = document.getElementById(`badge-${role}`);
            if (badge) badge.textContent = (perRole[role] && perRole[role].total) || 0;
        });

        // الإحصائيات للتاب النشط
        const activePerRole = perRole[activeTab] || { total: 0, success: 0, failed: 0 };

        document.getElementById('statTotal').textContent = activePerRole.total ?? 0;
        document.getElementById('statSuccess').textContent = activePerRole.success ?? 0;
        document.getElementById('statFailed').textContent = activePerRole.failed ?? 0;
        document.getElementById('statAvgDuration').textContent = '—';

    } catch (err) {
        console.warn('[Audit] Stats load failed:', err);
    }
}

/* ═══════════════════════════════════════════════════════════
   Load Tab Data
   ═══════════════════════════════════════════════════════════ */
async function loadTab(role) {
    showSkeleton();
    document.getElementById('paginationBar').style.display = 'none';

    try {
        const params = buildQueryParams(state[role].page, role);
        const fullUrl = `${API_BASE}/search?${params}`;

        console.log('[Audit] Fetching:', fullUrl);

        const page = await App.fetch(fullUrl);

        if (!page) {
            renderEmpty('فشل تحميل البيانات');
            return;
        }

        state[role].totalPages = page.totalPages ?? 0;
        state[role].totalElements = page.totalElements ?? 0;

        console.log('[Audit] Result:',
            'total =', state[role].totalElements,
            '| items in page =', (page.content || []).length
        );

        renderTable(role, page.content || [], page);

    } catch (err) {
        renderEmpty(`فشل التحميل: ${escapeHtml(err.message || '')}`);
    }
}

/* ═══════════════════════════════════════════════════════════
   Render Table
   ═══════════════════════════════════════════════════════════ */
function renderTable(role, items, page) {
    const tbody = document.getElementById('tableBody');
    const tableEl = tbody.closest('table');

    if (!items || items.length === 0) {
        renderEmpty('لا توجد عمليات في الفترة المحددة');
        document.getElementById('paginationBar').style.display = 'none';
        // مفيش صفوف → العمود يفضل ظاهر عادي (مش مشكلة)
        if (tableEl) tableEl.classList.remove('audit-hide-duration-col');
        return;
    }

    /* ✅ هل فيه أي صف عنده مدة؟ */
    const hasAnyDuration = items.some(i => i.durationMs != null);

    /* ✅ إخفاء/إظهار عمود "المدة" بناءً على وجود أي قيمة */
    if (tableEl) {
        tableEl.classList.toggle('audit-hide-duration-col', !hasAnyDuration);
    }

    // حساب متوسط المدة من العناصر الحالية
    const durations = items.map(i => i.durationMs).filter(d => d != null);
    if (durations.length > 0) {
        const avg = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
        document.getElementById('statAvgDuration').textContent = avg + 'ms';
    } else {
        document.getElementById('statAvgDuration').textContent = '—';
    }

    // حساب النجاح/الفشل من الصفحة الحالية
    const successCount = items.filter(i => i.success === true).length;
    const failedCount = items.filter(i => i.success === false).length;
    document.getElementById('statTotal').textContent = page.totalElements ?? items.length;
    document.getElementById('statSuccess').textContent = successCount;
    document.getElementById('statFailed').textContent = failedCount;

    tbody.innerHTML = items.map(item => {
        const actionLabel = ACTION_LABELS[item.action] || item.action || '—';
        const actionClass = `badge-${item.action || 'UNKNOWN'}`;

        const status = item.success
            ? `<span class="badge-status ok"><i class="fas fa-check"></i> نجح</span>`
            : `<span class="badge-status err" title="${escapeHtml(item.errorMessage || '')}"><i class="fas fa-times"></i> فشل</span>`;

        /* ✅ المدة: لو null نعرض — باهت (يدعم الحالة المختلطة) */
        const durationCell = item.durationMs != null
            ? `<span>${item.durationMs}ms</span>`
            : `<span style="color: var(--text-muted, #9aa0a6);">—</span>`;

        return `
        <tr onclick='openDetailModal(${JSON.stringify(JSON.stringify(item))})' style="cursor: pointer;">
            <td class="mono">${escapeHtml(formatDateTime(item.createdAt))}</td>
            <td><strong>${escapeHtml(item.username || '—')}</strong></td>
            <td><span class="badge-action ${actionClass}">${escapeHtml(actionLabel)}</span></td>
            <td>${escapeHtml(item.entityType || '—')}</td>
            <td class="mono">${item.entityId ?? '—'}</td>
            <td>${escapeHtml(item.description || '—')}</td>
            <td>${status}</td>
            <td class="mono">${durationCell}</td>
            <td class="mono">${escapeHtml(item.ipAddress || '—')}</td>
        </tr>
        `;
    }).join('');

    // Pagination
    const bar = document.getElementById('paginationBar');
    bar.style.display = 'flex';
    document.getElementById('pageInfo').textContent =
        `صفحة ${state[role].page + 1} من ${Math.max(state[role].totalPages, 1)} — إجمالي ${state[role].totalElements} عملية`;
    document.getElementById('prevPageBtn').disabled = state[role].page === 0;
    document.getElementById('nextPageBtn').disabled =
        state[role].page >= state[role].totalPages - 1;
}

function renderEmpty(message) {
    document.getElementById('tableBody').innerHTML = `
        <tr><td colspan="9">
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <div>${escapeHtml(message)}</div>
            </div>
        </td></tr>`;
}

/* ═══════════════════════════════════════════════════════════
   Detail Modal
   ═══════════════════════════════════════════════════════════ */
function openDetailModal(itemJson) {
    const item = typeof itemJson === 'string' ? JSON.parse(itemJson) : itemJson;

    const actionLabel = ACTION_LABELS[item.action] || item.action || '—';
    const statusHtml = item.success
        ? '<span class="badge-status ok"><i class="fas fa-check"></i> نجحت</span>'
        : '<span class="badge-status err"><i class="fas fa-times"></i> فشلت</span>';

    /* ✅ سطر المدة يظهر بس لو عنده قيمة */
    const durationRow = item.durationMs != null
        ? `<div class="detail-row">
               <span class="label">المدة</span>
               <span class="value">${item.durationMs}ms</span>
           </div>`
        : '';

    const content = document.getElementById('detailContent');
    content.innerHTML = `
        <div class="detail-row"><span class="label">التاريخ</span>
            <span class="value">${escapeHtml(formatDateTime(item.createdAt))}</span></div>
        <div class="detail-row"><span class="label">المستخدم</span>
            <span class="value">${escapeHtml(item.username || '—')}</span></div>
        <div class="detail-row"><span class="label">الدور</span>
            <span class="value">${escapeHtml(ROLE_LABELS[item.role] || item.role || '—')}</span></div>
        <div class="detail-row"><span class="label">الحركة</span>
            <span class="value"><span class="badge-action badge-${escapeHtml(item.action || '')}">${escapeHtml(actionLabel)}</span></span></div>
        <div class="detail-row"><span class="label">الكيان</span>
            <span class="value">${escapeHtml(item.entityType || '—')}</span></div>
        <div class="detail-row"><span class="label">ID</span>
            <span class="value">${item.entityId ?? '—'}</span></div>
        <div class="detail-row"><span class="label">الوصف</span>
            <span class="value">${escapeHtml(item.description || '—')}</span></div>
        <div class="detail-row"><span class="label">الحالة</span>
            <span class="value">${statusHtml}</span></div>
        ${item.errorMessage ? `
        <div class="detail-row"><span class="label">رسالة الخطأ</span>
            <span class="value" style="color: var(--danger);">${escapeHtml(item.errorMessage)}</span></div>` : ''}
        ${durationRow}
        <div class="detail-row"><span class="label">IP</span>
            <span class="value">${escapeHtml(item.ipAddress || '—')}</span></div>
        <div class="detail-row"><span class="label">User Agent</span>
            <span class="value" style="font-size:0.72rem;color:var(--text-muted);">${escapeHtml(item.userAgent || '—')}</span></div>
    `;

    document.getElementById('detailModalOverlay').classList.add('active');
}

function closeDetailModal() {
    document.getElementById('detailModalOverlay').classList.remove('active');
}

/* ═══════════════════════════════════════════════════════════
   Auto Refresh
   ═══════════════════════════════════════════════════════════ */
function toggleAutoRefresh() {
    const btn = document.getElementById('autoRefreshBtn');
    const text = document.getElementById('autoRefreshText');

    autoRefreshOn = !autoRefreshOn;

    if (autoRefreshOn) {
        btn.classList.add('active');
        text.textContent = 'تحديث تلقائي: يعمل';
        autoRefreshTimer = setInterval(() => {
            loadStats();
            loadTab(activeTab);
        }, REFRESH_INTERVAL);
    } else {
        btn.classList.remove('active');
        text.textContent = 'تحديث تلقائي: متوقف';
        clearInterval(autoRefreshTimer);
        autoRefreshTimer = null;
    }
}

/* ═══════════════════════════════════════════════════════════
   ✨ تفريغ سجل العمليات
   ═══════════════════════════════════════════════════════════ */

const cleanupBtn = document.getElementById('cleanupBtn');
if (cleanupBtn) {
    cleanupBtn.addEventListener('click', openCleanupModal);
}

async function openCleanupModal() {
    // ═══ الخطوة 1: اختيار النطاق ═══
    const result = await Swal.fire({
        title: '🗑️ تفريغ سجل العمليات',
        html: `
            <div style="text-align: right; padding: 8px;">
                <p style="margin-bottom: 15px; color: #666; font-size: 14px;">
                    اختر نطاق الحذف — السجلات المطابقة سيتم حذفها نهائيًا
                </p>
                <div style="margin-bottom: 12px;">
                    <label style="display: block; margin-bottom: 6px; font-weight: bold; font-size: 13px;">
                        النطاق:
                    </label>
                    <select id="swal-range"
                            class="swal2-select"
                            style="width: 100%; padding: 10px; font-size: 14px;
                                   border: 2px solid #ddd; border-radius: 8px;">
                        <option value="30">احتفظ بآخر 30 يوم</option>
                        <option value="60">احتفظ بآخر 60 يوم</option>
                        <option value="90" selected>احتفظ بآخر 90 يوم</option>
                        <option value="180">احتفظ بآخر 180 يوم</option>
                        <option value="365">احتفظ بسنة كاملة</option>
                        <option value="all">⚠️ حذف كل السجلات (بلا استثناء)</option>
                    </select>
                </div>
                <div id="swal-preview"
                     style="margin-top: 10px; padding: 10px;
                            background: #fef3c7; border-radius: 6px;
                            font-size: 13px; color: #92400e;">
                    <i class="fas fa-calculator"></i>
                    جاري حساب عدد السجلات...
                </div>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'متابعة',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#bf616a',
        cancelButtonColor: '#6c757d',
        focusConfirm: false,
        didOpen: () => {
            const select = document.getElementById('swal-range');
            select.addEventListener('change', updatePreview);
            updatePreview();
        },
        preConfirm: () => {
            const val = document.getElementById('swal-range').value;
            if (!val) {
                Swal.showValidationMessage('اختر النطاق أولاً');
                return false;
            }
            return val;
        }
    });

    if (!result.isConfirmed) return;

    const selection = result.value;

    // ═══ الخطوة 2: التأكيد النهائي ═══
    let before = null;
    let confirmAll = false;

    if (selection === 'all') {
        const confirmResult = await Swal.fire({
            title: '⚠️ تحذير نهائي',
            html: `
                <p style="color: #bf616a; font-weight: bold; font-size: 16px; margin-bottom: 10px;">
                    سيتم حذف جميع سجلات العمليات نهائيًا!
                </p>
                <p style="margin-bottom: 15px; color: #666; font-size: 13px;">
                    لا يمكن التراجع عن هذه العملية.
                </p>
                <p style="margin-bottom: 10px; font-size: 13px;">
                    للتأكيد، اكتب <code style="background: #f0f0f0; padding: 3px 8px; border-radius: 4px;">DELETE</code>:
                </p>
                <input type="text" id="swal-confirm-text"
                       class="swal2-input"
                       placeholder="اكتب DELETE"
                       style="text-align: center; font-weight: bold;">
            `,
            showCancelButton: true,
            confirmButtonText: 'حذف الكل نهائيًا',
            cancelButtonText: 'إلغاء',
            confirmButtonColor: '#bf616a',
            preConfirm: () => {
                const val = document.getElementById('swal-confirm-text').value.trim();
                if (val !== 'DELETE') {
                    Swal.showValidationMessage('اكتب DELETE بحروف كبيرة');
                    return false;
                }
                return true;
            }
        });

        if (!confirmResult.isConfirmed) return;
        confirmAll = true;

    } else {
        const days = parseInt(selection);
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - days);
        before = toISODate(cutoff);

        const confirmResult = await Swal.fire({
            title: 'تأكيد الحذف',
            html: `
                <p style="margin-bottom: 10px;">
                    سيتم حذف السجلات <b style="color: #bf616a;">الأقدم من ${before}</b>
                </p>
                <p style="color: #666; font-size: 13px;">
                    أي سجل أُضيف في ${before} أو بعده سيبقى محفوظًا.
                </p>
                <p style="color: #bf616a; font-size: 13px; margin-top: 10px;">
                    لا يمكن التراجع عن هذه العملية.
                </p>
            `,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'نعم، احذف',
            cancelButtonText: 'إلغاء',
            confirmButtonColor: '#bf616a'
        });

        if (!confirmResult.isConfirmed) return;
    }

    await executeCleanup(before, confirmAll);
}

async function updatePreview() {
    const select = document.getElementById('swal-range');
    const preview = document.getElementById('swal-preview');
    if (!select || !preview) return;

    const val = select.value;

    try {
        if (val === 'all') {
            const data = await App.fetch(`${API_BASE}/count`);
            preview.innerHTML = `
                <i class="fas fa-exclamation-triangle"></i>
                سيتم حذف <b>${data.count ?? 0}</b> سجل — جميع السجلات
            `;
            preview.style.background = '#fee2e2';
            preview.style.color = '#991b1b';
        } else {
            const days = parseInt(val);
            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - days);
            const before = toISODate(cutoff);

            const data = await App.fetch(`${API_BASE}/count?before=${before}`);
            preview.innerHTML = `
                <i class="fas fa-calculator"></i>
                سيتم حذف <b>${data.count ?? 0}</b> سجل أقدم من ${before}
            `;
            preview.style.background = '#fef3c7';
            preview.style.color = '#92400e';
        }
    } catch (e) {
        preview.innerHTML = `<i class="fas fa-info-circle"></i> تعذر حساب العدد — اضغط "متابعة" للمحاولة`;
    }
}

async function executeCleanup(before, confirmAll) {
    try {
        Swal.fire({
            title: 'جاري الحذف...',
            html: 'يتم حذف السجلات، يرجى الانتظار',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        const params = new URLSearchParams();
        if (before) params.set('before', before);
        if (confirmAll) params.set('confirmAll', 'true');

        const res = await App.fetch(`${API_BASE}/cleanup?${params}`, {
            method: 'DELETE'
        });

        await Swal.fire({
            icon: 'success',
            title: '✅ تم الحذف',
            html: `
                <p style="font-size: 15px; margin-bottom: 8px;">
                    تم حذف <b style="color: #bf616a; font-size: 20px;">${res.deleted ?? 0}</b> سجل
                </p>
                <p style="color: #666; font-size: 13px;">${res.scope || ''}</p>
            `,
            timer: 3000,
            showConfirmButton: true,
            confirmButtonText: 'تم'
        });

        loadStats();
        loadTab(activeTab);

    } catch (err) {
        Swal.fire({
            icon: 'error',
            title: 'فشل الحذف',
            text: err.message || 'حدث خطأ غير متوقع'
        });
    }
}