/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-EXPENSES.JS v2
   — Empty states محسّنة (AccountantUI)
   — Tooltips على كل label مهم
   — Smart numbers في الإحصائيات (اختياري)
   ═══════════════════════════════════════════════════════════════ */

/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;
function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtInt(v) { return v === null || v === undefined ? 0 : Number(v).toLocaleString('en-EG'); }

/* يستخدم Smart Numbers لو مفعّل */
function fmtAcctMoney(v) {
    return (App.accountantUI && App.accountantUI.isEnabled('smartNumbers'))
        ? App.accountantUI.fmtSmart(v)
        : fmtMoney(v);
}

/* إضافة tooltip على label في stat-card */
function addLabelTip(elementId, text) {
    if (!App.accountantUI || !App.accountantUI.isEnabled('tooltips')) return;
    const el = document.getElementById(elementId);
    if (!el) return;
    const label = el.closest('.stat-info')?.querySelector('.stat-label');
    if (!label || label.querySelector('.tip-icon')) return;
    label.insertAdjacentHTML('beforeend', App.accountantUI.tipIcon(text));
}

function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
function fmtDate(str) {
    if (!str) return '—';
    const d = new Date(str);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });
}
function fmtDateOnly(str) {
    if (!str) return '—';
    const d = new Date(str + 'T00:00:00');
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' });
}

/* ═══ Global State ═══ */
let currentTab = 'salaries';

const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = {
    salaries: document.getElementById('tab-salaries'),
    purchases: document.getElementById('tab-purchases'),
    loans: document.getElementById('tab-loans'),
    maintenance: document.getElementById('tab-maintenance'),
    writeoffs: document.getElementById('tab-writeoffs'),
    summary: document.getElementById('tab-summary')
};

/* ═══ Global Dates ═══ */
function getGlobalDates() {
    return {
        from: document.getElementById('globalDateFrom').value,
        to: document.getElementById('globalDateTo').value
    };
}

function initGlobalDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('globalDateFrom').value = toLocalISO(firstDay);
    document.getElementById('globalDateTo').value = toLocalISO(today);
}

/* ═══ Set Global Range ═══ */
function setGlobalRange(type, evt) {
    const today = new Date();
    let from, to;

    if (type === 'today') {
        from = to = toLocalISO(today);
    } else if (type === 'week') {
        const day = today.getDay();
        const diff = today.getDate() - day + (day === 0 ? -6 : 1);
        from = toLocalISO(new Date(today.getFullYear(), today.getMonth(), diff));
        to = toLocalISO(today);
    } else if (type === 'month') {
        from = toLocalISO(new Date(today.getFullYear(), today.getMonth(), 1));
        to = toLocalISO(new Date(today.getFullYear(), today.getMonth() + 1, 0));
    } else if (type === 'year') {
        from = toLocalISO(new Date(today.getFullYear(), 0, 1));
        to = toLocalISO(new Date(today.getFullYear(), 11, 31));
    } else if (type === 'all') {
        from = '2020-01-01';
        to = '2099-12-31';
    }

    document.getElementById('globalDateFrom').value = from;
    document.getElementById('globalDateTo').value = to;

    document.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    if (evt && evt.target) evt.target.classList.add('active');

    loadCurrentTab();
}

/* ═══ Load Current Tab ═══ */
function loadCurrentTab() {
    switch (currentTab) {
        case 'salaries': loadSalaries(0); break;
        case 'purchases': loadPurchases(0); break;
        case 'loans': loadLoans(0); break;
        case 'maintenance': loadMaintenance(0); break;
        case 'writeoffs': loadWriteOffs(0); break;
        case 'summary': loadSummary(); break;
    }
}

/* ═══ Reset Global Filter ═══ */
function resetGlobalFilter() {
    initGlobalDates();
    document.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    const monthBtn = document.querySelector('.quick-range-btn[data-range="month"]');
    if (monthBtn) monthBtn.classList.add('active');
    loadCurrentTab();
}

/* ═══ Tabs Switching ═══ */
tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTab = btn.dataset.tab;
        Object.values(tabContents).forEach(tc => tc.classList.remove('active'));
        tabContents[currentTab].classList.add('active');
        loadCurrentTab();
    });
});

/* ═══ Apply/Reset Buttons ═══ */
document.getElementById('applyGlobalFilter').addEventListener('click', loadCurrentTab);
document.getElementById('resetGlobalFilter').addEventListener('click', resetGlobalFilter);

/* ═══ Pagination Helper ═══ */
function renderPagination(containerId, data, fnName) {
    const bar = document.getElementById(containerId);
    if (!bar) return;

    const totalPages = data?.totalPages || 0;
    const currentPage = data?.number || 0;
    const totalElements = data?.totalElements || 0;

    if (totalPages <= 1) {
        bar.innerHTML = totalElements > 0
            ? `<span class="page-info">إجمالي ${fmtInt(totalElements)} عنصر</span>`
            : '';
        return;
    }

    bar.innerHTML = `
        <button ${currentPage === 0 ? 'disabled' : ''} onclick="${fnName}(${currentPage - 1})">
            <i class="fas fa-angle-right"></i> السابق
        </button>
        <span class="page-info">صفحة ${currentPage + 1} من ${totalPages} (${fmtInt(totalElements)} عنصر)</span>
        <button ${currentPage >= totalPages - 1 ? 'disabled' : ''} onclick="${fnName}(${currentPage + 1})">
            التالي <i class="fas fa-angle-left"></i>
        </button>
    `;
}

/* ═══ Tab 1: Salaries ═══ */
async function loadSalaries(page = 0) {
    const { from, to } = getGlobalDates();
    const tbody = document.getElementById('salTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/expenses/salaries?' + params.toString());
        renderSalaries(data);
        renderPagination('salPagination', data, 'loadSalaries');
        await loadSalariesStats(from, to);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('salPagination').innerHTML = '';
    }
}

async function loadSalariesStats(from, to) {
    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        const summary = await App.fetch('/api/accountant/expenses/summary?' + params.toString());

        document.getElementById('salTotal').innerHTML = fmtAcctMoney(summary.totalSalaries);
        document.getElementById('salCount').textContent = fmtInt(summary.salariesCount);

        const avg = summary.salariesCount > 0
            ? (Number(summary.totalSalaries) / Number(summary.salariesCount)).toFixed(2)
            : '0.00';
        document.getElementById('salAvg').textContent = avg;

        /* Tooltips */
        addLabelTip('salTotal', 'مجموع مستحقات الشيفتات (حضور × سعر الشيفت)');
        addLabelTip('salAvg', 'متوسط تكلفة الشيفت الواحد في الفترة');
    } catch (e) { /* silent */ }
}

function renderSalaries(data) {
    const tbody = document.getElementById('salTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7">${
            App.accountantUI.emptyState({
                icon: 'fa-money-bill-wave',
                title: 'لا توجد سجلات رواتب',
                subtitle: 'لم يتم تسجيل حضور في الفترة المحددة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'تأكد من تسجيل الحضور في صفحة الموظفين',
                    'الفترات السابقة ممكن تكون فاضية'
                ]
            })
        }</td></tr>`;
        return;
    }

    const uniqueStaff = new Set(content.map(r => r.staffId)).size;
    document.getElementById('salStaffCount').textContent = fmtInt(uniqueStaff);

    const shiftBadge = (t) => {
        if (t === 'MORNING') return '<span class="badge badge-morning"><i class="fas fa-sun"></i> صباحي</span>';
        if (t === 'MID')     return '<span class="badge badge-mid"><i class="fas fa-cloud-sun"></i> وضي</span>';
        if (t === 'NIGHT')   return '<span class="badge badge-night"><i class="fas fa-moon"></i> مسائي</span>';
        return '<span class="badge">—</span>';
    };

    const startIdx = (data.number || 0) * (data.size || 20);

    tbody.innerHTML = content.map((r, i) => `
        <tr>
            <td>${startIdx + i + 1}</td>
            <td>${fmtDateOnly(r.attendanceDate)}</td>
            <td><strong>${escapeHtml(r.staffName) || '—'}</strong></td>
            <td><span class="badge badge-info">${escapeHtml(r.staffTypeLabel) || '—'}</span></td>
            <td>${shiftBadge(r.shiftType)}</td>
            <td><span class="money">${fmtMoney(r.shiftPrice)}</span></td>
            <td>${escapeHtml(r.notes) || '—'}</td>
        </tr>
    `).join('');
}

/* ═══ Tab 2: Purchases ═══ */
async function loadPurchases(page = 0) {
    const { from, to } = getGlobalDates();
    const tbody = document.getElementById('purTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/expenses/purchases?' + params.toString());
        renderPurchases(data);
        renderPagination('purPagination', data, 'loadPurchases');
        await loadPurchasesStats(from, to);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('purPagination').innerHTML = '';
    }
}

async function loadPurchasesStats(from, to) {
    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        const summary = await App.fetch('/api/accountant/expenses/summary?' + params.toString());
        document.getElementById('purTotal').innerHTML = fmtAcctMoney(summary.totalPurchases);
        document.getElementById('purCount').textContent = fmtInt(summary.purchasesCount);

        addLabelTip('purTotal', 'إجمالي فواتير شراء الأدوية والمستلزمات (النشطة فقط)');
    } catch (e) { /* silent */ }
}

function renderPurchases(data) {
    const tbody = document.getElementById('purTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">${
            App.accountantUI.emptyState({
                icon: 'fa-cart-shopping',
                title: 'لا توجد فواتير شراء',
                subtitle: 'في الفترة المحددة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'الفواتير الملغاة لا تظهر هنا',
                    'تحقق من صفحة المخزن'
                ]
            })
        }</td></tr>`;
        return;
    }

    tbody.innerHTML = content.map(inv => {
        const itemsCount = (inv.items || []).length;
        return `
            <tr>
                <td>#${inv.purchaseId || '—'}</td>
                <td>${fmtDateOnly(inv.purchaseDate)}</td>
                <td>${escapeHtml(inv.supplier) || '—'}</td>
                <td>${escapeHtml(inv.supplierInvoiceNumber) || '—'}</td>
                <td><span class="badge badge-info">${itemsCount} صنف</span></td>
                <td><span class="money">${fmtMoney(inv.totalAmount)}</span></td>
            </tr>`;
    }).join('');
}

/* ═══ Tab 3: Loans ═══ */
async function loadLoans(page = 0) {
    const { from, to } = getGlobalDates();
    const tbody = document.getElementById('loaTableBody');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/expenses/loans?' + params.toString());
        renderLoans(data);
        renderPagination('loaPagination', data, 'loadLoans');
        await loadLoansStats(from, to);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('loaPagination').innerHTML = '';
    }
}

async function loadLoansStats(from, to) {
    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        const summary = await App.fetch('/api/accountant/expenses/summary?' + params.toString());

        document.getElementById('loaGross').innerHTML = fmtAcctMoney(summary.totalLoanAmount);
        document.getElementById('loaRepaid').innerHTML = fmtAcctMoney(summary.totalRepayments);
        document.getElementById('loaCount').textContent = fmtInt(summary.loansCount);

        const netEl = document.getElementById('loaNet');
        const net = Number(summary.totalLoans || 0);
        netEl.innerHTML = fmtAcctMoney(net);
        netEl.classList.toggle('negative', net < 0);
        netEl.classList.toggle('positive', net > 0);

        addLabelTip('loaGross', 'إجمالي السلف الممنوحة للموظفين في الفترة');
        addLabelTip('loaRepaid', 'ما تم استرداده من سلف في الفترة');
        addLabelTip('loaNet', 'السلف − السدادات = صافي المصروف من الخزنة');
    } catch (e) { /* silent */ }
}

function renderLoans(data) {
    const tbody = document.getElementById('loaTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8">${
            App.accountantUI.emptyState({
                icon: 'fa-hand-holding-usd',
                title: 'لا توجد سلف',
                subtitle: 'لم يتم تسجيل سلف في الفترة المحددة',
                tips: [
                    'تأكد من نطاق التاريخ',
                    'السلف المسددة بالكامل تظهر أيضاً هنا',
                    'تحقق من صفحة السلف'
                ]
            })
        }</td></tr>`;
        return;
    }

    tbody.innerHTML = content.map(l => {
        const statusBadge = l.status === 'Completed'
            ? '<span class="badge badge-success"><i class="fas fa-check-circle"></i> مكتملة</span>'
            : '<span class="badge badge-warning"><i class="fas fa-clock"></i> نشطة</span>';

        return `
            <tr>
                <td>#${l.loanId}</td>
                <td>${fmtDate(l.loanDate)}</td>
                <td><strong>${escapeHtml(l.staffName) || '—'}</strong></td>
                <td><span class="badge badge-info">${escapeHtml(l.staffTypeLabel) || '—'}</span></td>
                <td><span class="money">${fmtMoney(l.loanAmount)}</span></td>
                <td><span class="money positive">${fmtMoney(l.paidAmount)}</span></td>
                <td><span class="money negative">${fmtMoney(l.remainingAmount)}</span></td>
                <td>${statusBadge}</td>
            </tr>`;
    }).join('');
}

/* ═══ Tab 4: Maintenance ═══ */
const roomClassMap = {
    'OPERATION': { label: 'عمليات', cls: 'badge-op' },
    'INTERNAL_STANDARD': { label: 'داخلي عادية', cls: 'badge-std' },
    'INTERNAL_VIP': { label: 'داخلي VIP', cls: 'badge-vip' }
};

async function loadMaintenance(page = 0) {
    const { from, to } = getGlobalDates();
    const tbody = document.getElementById('mntTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/expenses/maintenance?' + params.toString());
        renderMaintenance(data);
        renderPagination('mntPagination', data, 'loadMaintenance');
        await loadMaintenanceStats(from, to);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('mntPagination').innerHTML = '';
    }
}

async function loadMaintenanceStats(from, to) {
    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        const summary = await App.fetch('/api/accountant/expenses/summary?' + params.toString());
        document.getElementById('mntTotal').innerHTML = fmtAcctMoney(summary.totalMaintenance);
        document.getElementById('mntCount').textContent = fmtInt(summary.maintenanceCount);

        addLabelTip('mntTotal', 'تكلفة صيانات الغرف والمعدات في الفترة');
    } catch (e) { /* silent */ }
}

function renderMaintenance(data) {
    const tbody = document.getElementById('mntTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">${
            App.accountantUI.emptyState({
                icon: 'fa-tools',
                title: 'لا توجد سجلات صيانة',
                subtitle: 'لم يتم تسجيل صيانات في الفترة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'السجلات المحذوفة لا تظهر هنا',
                    'تحقق من صفحة الصيانات'
                ]
            })
        }</td></tr>`;
        return;
    }

    tbody.innerHTML = content.map(r => {
        let roomCell;
        if (r.roomId && r.roomNumber) {
            const rc = roomClassMap[r.roomClass] || { label: r.roomClass || '', cls: 'badge-room' };
            roomCell = `${escapeHtml(r.roomNumber)}${rc.label ? ` <span class="badge ${rc.cls}">${rc.label}</span>` : ''}`;
        } else {
            roomCell = `<span class="badge badge-general"><i class="fas fa-globe" style="font-size:0.65rem;margin-left:0.2rem;"></i> عام</span>`;
        }

        return `
            <tr>
                <td>#${r.id}</td>
                <td>${fmtDateOnly(r.maintenanceDate)}</td>
                <td><span class="badge badge-info">${escapeHtml(r.maintenanceTypeName) || '—'}</span></td>
                <td>${roomCell}</td>
                <td><span class="money">${fmtMoney(r.price)}</span></td>
                <td>${escapeHtml(r.notes) || '—'}</td>
            </tr>`;
    }).join('');
}

/* ═══ Tab 5: Write-offs ═══ */
async function loadWriteOffs(page = 0) {
    const { from, to } = getGlobalDates();

    const tbody = document.getElementById('writeOffsTableBody');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const summaryParams = new URLSearchParams();
        if (from) summaryParams.append('from', from);
        if (to) summaryParams.append('to', to);

        const movParams = new URLSearchParams();
        if (from) movParams.append('from', from);
        if (to) movParams.append('to', to);
        movParams.append('page', page);
        movParams.append('size', 20);

        const [summary, expiredBatches, movements] = await Promise.all([
            App.fetch('/api/accountant/expenses/summary?' + summaryParams.toString()),
            App.fetch('/api/accountant/expenses/expired-batches'),
            App.fetch('/api/accountant/expenses/write-offs?' + movParams.toString())
        ]);

        document.getElementById('woCurrentValue').innerHTML = fmtAcctMoney(summary.currentExpiredStockValue);
        document.getElementById('woPeriodLoss').innerHTML = fmtAcctMoney(summary.totalWriteOffLoss);
        document.getElementById('woWriteOffCount').textContent = fmtInt(summary.writeOffCount);
        document.getElementById('woExpiredBatchCount').textContent = fmtInt(summary.currentExpiredBatchCount);

        addLabelTip('woCurrentValue', 'قيمة الدفعات المنتهية الصلاحية اللي عليها رصيد حالياً');
        addLabelTip('woPeriodLoss', 'قيمة البضاعة اللي تم إتلافها في الفترة');
        addLabelTip('woExpiredBatchCount', 'عدد الدفعات اللي انتهت صلاحيتها ولم يتم التخلص منها بعد');

        renderExpiredBatches(expiredBatches);
        renderWriteOffMovements(movements);
        renderPagination('woPagination', movements, 'loadWriteOffs');
    } catch (err) {
        console.error(err);
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('woPagination').innerHTML = '';
    }
}

function renderExpiredBatches(list) {
    const tbody = document.getElementById('expiredBatchesBody');
    document.getElementById('expiredBatchCount').textContent = (list || []).length;

    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8">${
            App.accountantUI.emptyState({
                icon: 'fa-check-circle',
                title: 'ممتاز! لا توجد دفعات منتهية',
                subtitle: 'كل الدفعات إما نشطة أو تم التخلص منها',
                tips: [
                    'الدفعات المنتهية تُعالج تلقائياً عند تحديث حالتها',
                    'تابع التنبيهات لتفادي الهالك مستقبلاً'
                ]
            })
        }</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map((b, i) => `
        <tr>
            <td>${i + 1}</td>
            <td><strong style="font-family:monospace;">${escapeHtml(b.batchNumber) || '—'}</strong></td>
            <td>${escapeHtml(b.itemName) || '—'}</td>
            <td style="color:var(--danger);font-weight:700;">${fmtDateOnly(b.expiryDate)}</td>
            <td>${fmtInt(b.quantity)}</td>
            <td><span class="money">${fmtMoney(b.purchasePrice)}</span></td>
            <td><span class="money negative">${fmtMoney(b.totalValue)}</span></td>
            <td>${escapeHtml(b.supplier) || '—'}</td>
        </tr>
    `).join('');
}

function renderWriteOffMovements(data) {
    const tbody = document.getElementById('writeOffsTableBody');
    const content = data?.content || [];
    document.getElementById('writeOffMovementsCount').textContent = fmtInt(data?.totalElements || 0);

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8">${
            App.accountantUI.emptyState({
                icon: 'fa-dumpster-fire',
                title: 'لا توجد حركات تخلص',
                subtitle: 'لم يتم إتلاف أي بضاعة في الفترة',
                tips: [
                    'الهالك يُسجل عند إتلاف دفعات منتهية الصلاحية',
                    'جرّب توسيع نطاق التاريخ'
                ]
            })
        }</td></tr>`;
        return;
    }

    const startIdx = (data.number || 0) * (data.size || 20);

    tbody.innerHTML = content.map((w, i) => `
        <tr>
            <td>${startIdx + i + 1}</td>
            <td>${fmtDateOnly(w.transactionDate)}</td>
            <td><span class="badge badge-writeoff"><i class="fas fa-dumpster-fire"></i> ${escapeHtml(w.batchNumber) || '—'}</span></td>
            <td>${escapeHtml(w.itemName) || '—'}</td>
            <td>${fmtInt(w.quantity)}</td>
            <td><span class="money">${fmtMoney(w.unitCostSnapshot)}</span></td>
            <td><span class="money negative">${fmtMoney(w.totalValue)}</span></td>
            <td>${escapeHtml(w.createdByUsername) || '—'}</td>
        </tr>
    `).join('');
}

/* ═══ Tab 6: Summary ═══ */
async function loadSummary() {
    const { from, to } = getGlobalDates();
    const tbody = document.getElementById('monthlyTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);

        const summary = await App.fetch('/api/accountant/expenses/summary?' + params.toString());

        document.getElementById('sumSalaries').innerHTML = fmtAcctMoney(summary.totalSalaries);
        document.getElementById('sumPurchases').innerHTML = fmtAcctMoney(summary.totalPurchases);
        document.getElementById('sumMaintenance').innerHTML = fmtAcctMoney(summary.totalMaintenance);
        document.getElementById('sumWriteOff').innerHTML = fmtAcctMoney(summary.totalWriteOffLoss);
        document.getElementById('sumOperational').innerHTML = fmtAcctMoney(summary.operationalTotal);

        /* ✅ FIX: استخدام cashOutTotal (الحقل الصحيح) بدل grandTotalWithoutWriteOff (مهجور) */
        document.getElementById('sumWithoutWriteOff').innerHTML = fmtAcctMoney(summary.cashOutTotal);

        const loansEl = document.getElementById('sumLoans');
        const loansNet = Number(summary.totalLoans || 0);
        loansEl.innerHTML = fmtAcctMoney(loansNet);
        loansEl.classList.toggle('negative', loansNet < 0);
        loansEl.classList.toggle('positive', loansNet > 0);

        const grandEl = document.getElementById('sumGrand');
        const grand = Number(summary.grandTotal || 0);
        grandEl.innerHTML = fmtAcctMoney(grand);
        grandEl.classList.toggle('negative', grand < 0);
        grandEl.classList.toggle('positive', grand > 0);

        /* Tooltips */
        addLabelTip('sumOperational', 'رواتب + مشتريات + صيانات — Cash Out');
        addLabelTip('sumLoans', 'السلف الممنوحة − السدادات (صافي)');
        addLabelTip('sumWithoutWriteOff', 'تشغيلية + سلف (بدون هالك)');
        addLabelTip('sumGrand', 'تشغيلية + سلف + هالك — الإجمالي الاقتصادي');

        renderMonthly(summary.monthly || [], summary);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="7">${
            App.accountantUI.emptyState({
                icon: 'fa-exclamation-circle',
                title: 'فشل تحميل البيانات',
                subtitle: err.message
            })
        }</td></tr>`;
        document.getElementById('monthlyTableFoot').innerHTML = '';
    }
}

function renderMonthly(monthly, summary) {
    const tbody = document.getElementById('monthlyTableBody');
    const tfoot = document.getElementById('monthlyTableFoot');

    if (monthly.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7">${
            App.accountantUI.emptyState({
                icon: 'fa-calendar-times',
                title: 'لا توجد بيانات شهرية',
                subtitle: 'لم يتم تسجيل مصروفات في الفترة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'التفاصيل الشهرية تظهر لما يكون فيه حركات'
                ]
            })
        }</td></tr>`;
        tfoot.innerHTML = '';
        return;
    }

    tbody.innerHTML = monthly.map(m => {
        const loans = Number(m.loans || 0);
        const loansCls = loans < 0 ? 'money negative' : (loans > 0 ? 'money positive' : 'money');
        const writeOff = Number(m.writeOffLoss || 0);
        return `
            <tr>
                <td><strong>${escapeHtml(m.monthLabel || m.month)}</strong></td>
                <td><span class="money">${fmtMoney(m.salaries)}</span></td>
                <td><span class="money">${fmtMoney(m.purchases)}</span></td>
                <td><span class="${loansCls}">${fmtMoney(loans)}</span></td>
                <td><span class="money">${fmtMoney(m.maintenance)}</span></td>
                <td><span class="money negative">${fmtMoney(writeOff)}</span></td>
                <td><span class="money negative" style="font-size:1rem;">${fmtMoney(m.total)}</span></td>
            </tr>`;
    }).join('');

    const loansSumCls = Number(summary.totalLoans || 0) < 0 ? 'money negative' : 'money positive';
    tfoot.innerHTML = `
        <tr>
            <td>الإجمالي</td>
            <td><span class="money">${fmtMoney(summary.totalSalaries)}</span></td>
            <td><span class="money">${fmtMoney(summary.totalPurchases)}</span></td>
            <td><span class="${loansSumCls}">${fmtMoney(summary.totalLoans)}</span></td>
            <td><span class="money">${fmtMoney(summary.totalMaintenance)}</span></td>
            <td><span class="money negative">${fmtMoney(summary.totalWriteOffLoss)}</span></td>
            <td><span class="money negative" style="font-size:1rem;">${fmtMoney(summary.grandTotal)}</span></td>
        </tr>
    `;
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
initGlobalDates();
loadSalaries(0);