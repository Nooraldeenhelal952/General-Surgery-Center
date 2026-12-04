/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-REVENUES.JS v2
   — Tooltips + Empty States + Smart Numbers
   ═══════════════════════════════════════════════════════════════ */

/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;
function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtAcctMoney(v) {
    return (App.accountantUI && App.accountantUI.isEnabled('smartNumbers'))
        ? App.accountantUI.fmtSmart(v)
        : fmtMoney(v);
}
function fmtInt(v) {
    if (v === null || v === undefined) return 0;
    return Number(v).toLocaleString('en-EG');
}
function addLabelTip(elementId, text) {
    if (!App.accountantUI || !App.accountantUI.isEnabled('tooltips')) return;
    const el = document.getElementById(elementId);
    if (!el) return;
    const label = el.closest('.stat-card')?.querySelector('.stat-label')
              || el.closest('.stat-info')?.querySelector('.stat-label');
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

/* ═══ Quick Range ═══ */
function quickRange(prefix, type, evt) {
    const today = new Date();
    let from, to;

    if (type === 'today') { from = to = toLocalISO(today); }
    else if (type === 'week') {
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

    document.getElementById(prefix + 'DateFrom').value = from;
    document.getElementById(prefix + 'DateTo').value = to;

    const parent = evt.target.closest('.filter-panel');
    parent.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    evt.target.classList.add('active');

    if (prefix === 'wh') loadWarehouse(0);
    else if (prefix === 'rc') loadReception(0);
    else if (prefix === 'sum') loadSummary();
}

/* ═══ Tabs ═══ */
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = {
    warehouse: document.getElementById('tab-warehouse'),
    reception: document.getElementById('tab-reception'),
    summary: document.getElementById('tab-summary')
};

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const name = btn.dataset.tab;
        Object.values(tabContents).forEach(tc => tc.classList.remove('active'));
        tabContents[name].classList.add('active');

        if (name === 'warehouse' && !tabContents.warehouse.dataset.loaded) loadWarehouse(0);
        else if (name === 'reception' && !tabContents.reception.dataset.loaded) loadReception(0);
        else if (name === 'summary' && !tabContents.summary.dataset.loaded) loadSummary();
    });
});

/* ═══ Warehouse Tab ═══ */
async function loadWarehouse(page) {
    const from = document.getElementById('whDateFrom').value;
    const to = document.getElementById('whDateTo').value;
    const typeFilter = document.getElementById('whTypeFilter').value;

    const tbody = document.getElementById('whTableBody');
    tbody.innerHTML = '<tr><td colspan="10" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const summaryParams = new URLSearchParams();
        if (from) summaryParams.append('from', from);
        if (to) summaryParams.append('to', to);
        const summary = await App.fetch('/api/accountant/revenues/summary?' + summaryParams.toString());

        document.getElementById('whRevenue').innerHTML = fmtAcctMoney(summary.warehouseRevenue);
        document.getElementById('whProfit').innerHTML = fmtAcctMoney(summary.warehouseProfit);
        document.getElementById('whCountLabel').textContent = fmtInt(summary.warehouseInvoiceCount) + ' فاتورة';

        document.getElementById('whSurgery').innerHTML = fmtAcctMoney(summary.surgeryRevenue);
        document.getElementById('whSurgeryCount').textContent = fmtInt(summary.surgeryInvoiceCount) + ' فاتورة';
        document.getElementById('whSurgeryProfit').innerHTML = fmtAcctMoney(summary.surgeryProfit);

        document.getElementById('whFreeSale').innerHTML = fmtAcctMoney(summary.freeSaleRevenue);
        document.getElementById('whFreeSaleCount').textContent = fmtInt(summary.freeSaleInvoiceCount) + ' فاتورة';
        document.getElementById('whFreeSaleProfit').innerHTML = fmtAcctMoney(summary.freeSaleProfit);

        /* Tooltips */
        addLabelTip('whRevenue', 'إجمالي إيرادات المخازن (عمليات + بيع حر)');
        addLabelTip('whProfit', 'الربح الفعلي من المخازن (سعر بيع − تكلفة شراء)');
        addLabelTip('whSurgeryProfit', 'ربح فواتير صرف العمليات الجراحية');
        addLabelTip('whFreeSaleProfit', 'ربح فواتير البيع المباشر للعملاء');

        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/revenues/warehouse?' + params.toString());

        let content = data?.content || [];
        if (typeFilter) {
            content = content.filter(inv => inv.invoiceType === typeFilter);
        }

        renderWarehouseTable({ ...data, content });
        tabContents.warehouse.dataset.loaded = '1';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="10" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('whPagination').innerHTML = '';
    }
}

function renderWarehouseTable(data) {
    const tbody = document.getElementById('whTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="10">${
            App.accountantUI.emptyState({
                icon: 'fa-warehouse',
                title: 'لا توجد فواتير صرف',
                subtitle: 'في الفترة المحددة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'الفواتير الملغاة لا تظهر هنا',
                    'تحقق من صفحة الصادر في المخزن'
                ]
            })
        }</td></tr>`;
        document.getElementById('whPagination').innerHTML = '';
        return;
    }

    const startIdx = (data.number || 0) * (data.size || 20);

    tbody.innerHTML = content.map((inv, idx) => {
        const itemsCount = inv.itemsCount ?? (inv.items || []).length;
        const equipmentsCount = inv.equipmentCount ?? (inv.equipmentUsages || []).length;
        const dateStr = inv.exportDate ? fmtDate(inv.exportDate) : '—';

        const isFreeSale = inv.invoiceType === 'FREE_SALE';
        const typeBadge = isFreeSale
            ? '<span class="badge badge-freesale"><i class="fas fa-cash-register" style="font-size:0.6rem;margin-left:0.2rem;"></i> بيع حر</span>'
            : '<span class="badge badge-surgery"><i class="fas fa-procedures" style="font-size:0.6rem;margin-left:0.2rem;"></i> عملية</span>';

        const entity = isFreeSale
            ? (inv.customerName || '—')
            : (inv.patientFullName || '—');

        const statusBadge = inv.deleted
            ? '<span class="badge badge-danger">ملغاة</span>'
            : '<span class="badge badge-success">نشطة</span>';

        let profit = 0;
        let hasProfit = false;
        (inv.items || []).forEach(item => {
            (item.deductions || []).forEach(d => {
                if (d.status === 'ACTIVE' && d.profit != null) {
                    profit += Number(d.profit) || 0;
                    hasProfit = true;
                }
            });
        });

        const profitCell = hasProfit
            ? `<span class="money ${profit >= 0 ? 'positive' : 'negative'}">${fmtMoney(profit)}</span>`
            : '<span style="color:var(--text-muted);">—</span>';

        return `
            <tr>
                <td>${startIdx + idx + 1}</td>
                <td><strong>#${inv.invoiceId || '—'}</strong></td>
                <td>${dateStr}</td>
                <td>${typeBadge}</td>
                <td>${escapeHtml(entity)}</td>
                <td><span class="badge badge-info">${itemsCount} صنف</span></td>
                <td><span class="badge badge-info">${equipmentsCount} معدة</span></td>
                <td><span class="money">${fmtMoney(inv.totalAmount)}</span></td>
                <td>${profitCell}</td>
                <td>${statusBadge}</td>
            </tr>`;
    }).join('');

    renderPagination('whPagination', data, 'loadWarehouse');
}

function resetWarehouse() {
    document.getElementById('whTypeFilter').value = '';
    resetTab('wh', loadWarehouse);
}

/* ═══ Reception Tab ═══ */
async function loadReception(page) {
    const from = document.getElementById('rcDateFrom').value;
    const to = document.getElementById('rcDateTo').value;

    const tbody = document.getElementById('rcTableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const summaryParams = new URLSearchParams();
        if (from) summaryParams.append('from', from);
        if (to) summaryParams.append('to', to);
        const summary = await App.fetch('/api/accountant/revenues/summary?' + summaryParams.toString());

        document.getElementById('rcTotal').innerHTML = fmtAcctMoney(summary.receptionTotal);
        document.getElementById('rcCount').textContent = fmtInt(summary.receptionInvoiceCount);

        const total = Number(summary.receptionTotal || 0);
        const count = Number(summary.receptionInvoiceCount || 0);
        const avg = count > 0 ? (total / count) : 0;
        document.getElementById('rcAvg').innerHTML = fmtAcctMoney(avg);

        addLabelTip('rcTotal', 'إجمالي فواتير غرف العمليات والإفاقة');
        addLabelTip('rcAvg', 'متوسط قيمة الفاتورة الواحدة');

        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/revenues/reception?' + params.toString());
        renderReceptionTable(data);
        tabContents.reception.dataset.loaded = '1';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="7" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('rcPagination').innerHTML = '';
    }
}

function renderReceptionTable(data) {
    const tbody = document.getElementById('rcTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7">${
            App.accountantUI.emptyState({
                icon: 'fa-hospital-user',
                title: 'لا توجد فواتير استقبال',
                subtitle: 'في الفترة المحددة',
                tips: [
                    'الفواتير تُنشأ تلقائياً عند إكمال العمليات',
                    'جرّب توسيع نطاق التاريخ',
                    'تحقق من صفحة الاستقبال'
                ]
            })
        }</td></tr>`;
        document.getElementById('rcPagination').innerHTML = '';
        return;
    }

    const startIdx = (data.number || 0) * (data.size || 20);

    tbody.innerHTML = content.map((inv, idx) => {
        return `
            <tr>
                <td>${startIdx + idx + 1}</td>
                <td><strong>#${inv.invoiceId || '—'}</strong></td>
                <td>#${inv.surgeryId || '—'}</td>
                <td>${escapeHtml(inv.patientFullName) || '—'}</td>
                <td><span class="money">${fmtMoney(inv.operationRoomFee)}</span></td>
                <td><span class="money">${fmtMoney(inv.recoveryRoomFee)}</span></td>
                <td><span class="money positive">${fmtMoney(inv.totalAmount)}</span></td>
            </tr>`;
    }).join('');

    renderPagination('rcPagination', data, 'loadReception');
}

function resetReception() {
    resetTab('rc', loadReception);
}

/* ═══ Summary Tab ═══ */
async function loadSummary() {
    const from = document.getElementById('sumDateFrom').value;
    const to = document.getElementById('sumDateTo').value;

    const tbody = document.getElementById('monthlyTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);

        const summary = await App.fetch('/api/accountant/revenues/summary?' + params.toString());

        document.getElementById('sumSurgery').innerHTML = fmtAcctMoney(summary.surgeryRevenue);
        document.getElementById('sumFreeSale').innerHTML = fmtAcctMoney(summary.freeSaleRevenue);
        document.getElementById('sumWarehouse').innerHTML = fmtAcctMoney(summary.warehouseRevenue);
        document.getElementById('sumWarehouseProfit').innerHTML = fmtAcctMoney(summary.warehouseProfit);
        document.getElementById('sumReception').innerHTML = fmtAcctMoney(summary.receptionTotal);
        document.getElementById('sumGrand').innerHTML = fmtAcctMoney(summary.grandTotal);

        addLabelTip('sumWarehouse', 'العمليات + البيع الحر');
        addLabelTip('sumWarehouseProfit', 'الربح الفعلي من المخازن');
        addLabelTip('sumGrand', 'المخازن + الاستقبال');

        renderMonthly(summary.monthly || [], summary);
        tabContents.summary.dataset.loaded = '1';
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('monthlyTableFoot').innerHTML = '';
    }
}

function renderMonthly(monthly, summary) {
    const tbody = document.getElementById('monthlyTableBody');
    const tfoot = document.getElementById('monthlyTableFoot');

    if (monthly.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6">${
            App.accountantUI.emptyState({
                icon: 'fa-calendar-times',
                title: 'لا توجد بيانات شهرية',
                subtitle: 'الفترة المحددة فاضية',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'الفواتير بتظهر في الشهر اللي اتعملت فيه'
                ]
            })
        }</td></tr>`;
        tfoot.innerHTML = '';
        return;
    }

    tbody.innerHTML = monthly.map(m => `
        <tr>
            <td><strong>${escapeHtml(m.monthLabel || m.month)}</strong></td>
            <td><span class="money">${fmtMoney(m.surgeryRevenue)}</span></td>
            <td><span class="money">${fmtMoney(m.freeSaleRevenue)}</span></td>
            <td><span class="money">${fmtMoney(m.warehouseRevenue)}</span></td>
            <td><span class="money">${fmtMoney(m.receptionRevenue)}</span></td>
            <td><span class="money positive" style="font-size:1rem;">${fmtMoney(m.total)}</span></td>
        </tr>
    `).join('');

    tfoot.innerHTML = `
        <tr>
            <td>الإجمالي</td>
            <td><span class="money">${fmtMoney(summary.surgeryRevenue)}</span></td>
            <td><span class="money">${fmtMoney(summary.freeSaleRevenue)}</span></td>
            <td><span class="money">${fmtMoney(summary.warehouseRevenue)}</span></td>
            <td><span class="money">${fmtMoney(summary.receptionTotal)}</span></td>
            <td><span class="money positive" style="font-size:1rem;">${fmtMoney(summary.grandTotal)}</span></td>
        </tr>
    `;
}

/* ═══ Generic reset ═══ */
function resetTab(prefix, loader) {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById(prefix + 'DateFrom').value = toLocalISO(firstDay);
    document.getElementById(prefix + 'DateTo').value = toLocalISO(today);

    const tabContent = document.getElementById(prefix + 'DateFrom').closest('.tab-content');
    tabContent.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    const monthBtn = tabContent.querySelector('.quick-range-btn[data-range="month"]');
    if (monthBtn) monthBtn.classList.add('active');

    loader(0);
}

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

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init Dates ═══ */
(function initDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    const from = toLocalISO(firstDay);
    const to = toLocalISO(today);
    ['wh', 'rc', 'sum'].forEach(prefix => {
        document.getElementById(prefix + 'DateFrom').value = from;
        document.getElementById(prefix + 'DateTo').value = to;
    });
})();

/* ═══ Init ═══ */
loadWarehouse(0);