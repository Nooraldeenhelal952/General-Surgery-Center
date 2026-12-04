const escapeHtml = App.escapeHtml;

function todayLocal() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(str) {
    if (!str) return '—';
    try {
        return new Date(str).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch { return '—'; }
}

function monthLabel(ym) {
    if (!ym || !ym.includes('-')) return ym || '—';
    const [year, month] = ym.split('-');
    const monthNames = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    const idx = parseInt(month, 10) - 1;
    return `${monthNames[idx] || month} ${year}`;
}

/* ═══ State ═══ */
let currentMovementsPage = 0;
const MOVEMENTS_PAGE_SIZE = 15;

/* ═══ Quick range buttons ═══ */
function setQuickRange(type) {
    const now = new Date();
    let from, to;

    if (type === 'month') {
        from = new Date(now.getFullYear(), now.getMonth(), 1);
        to = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (type === 'year') {
        from = new Date(now.getFullYear(), 0, 1);
        to = new Date(now.getFullYear(), 11, 31);
    } else if (type === 'last30') {
        from = new Date(now); from.setDate(from.getDate() - 30);
        to = now;
    } else {
        from = null; to = null;
    }

    const fmt = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    document.getElementById('filterFrom').value = from ? fmt(from) : '';
    document.getElementById('filterTo').value = to ? fmt(to) : '';
    refreshAll();
}

function resetFilters() {
    document.getElementById('filterFrom').value = '';
    document.getElementById('filterTo').value = '';
    refreshAll();
}

function getFilterParams() {
    const from = document.getElementById('filterFrom').value;
    const to = document.getElementById('filterTo').value;
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    return params;
}

function getPeriodLabel() {
    const from = document.getElementById('filterFrom').value;
    const to = document.getElementById('filterTo').value;
    if (!from && !to) return 'كل الفترات';
    if (from && to) return `${fmtDate(from)} → ${fmtDate(to)}`;
    if (from) return `من ${fmtDate(from)}`;
    return `حتى ${fmtDate(to)}`;
}

/* ═══ Load Stats ═══ */
async function loadStats() {
    const params = getFilterParams();
    try {
        const [expiredValue, lossValue, count] = await Promise.all([
            App.fetch('/api/inventory/reports/expired-stock-value').catch(() => 0),
            App.fetch('/api/inventory/reports/write-off-loss?' + params.toString()).catch(() => 0),
            App.fetch('/api/inventory/reports/write-off-count?' + params.toString()).catch(() => 0)
        ]);

        const expiredNum = parseFloat(expiredValue) || 0;
        const lossNum = parseFloat(lossValue) || 0;
        const countNum = parseInt(count) || 0;

        document.getElementById('statExpiredValue').textContent = fmtMoney(expiredNum);
        document.getElementById('statLossValue').textContent = fmtMoney(lossNum);
        document.getElementById('statCount').textContent = countNum;
        document.getElementById('statAvgLoss').textContent =
            countNum > 0 ? fmtMoney(lossNum / countNum) : '0.00';

        const periodLabel = getPeriodLabel();
        document.getElementById('statLossPeriod').textContent = periodLabel;
        document.getElementById('statCountPeriod').textContent = periodLabel;
    } catch (e) {
        console.error(e);
    }
}

/* ═══ Load Monthly Breakdown ═══ */
async function loadMonthlyLoss() {
    const tbody = document.getElementById('monthlyBody');
    const footer = document.getElementById('monthlyFooter');
    tbody.innerHTML = '<tr><td colspan="6" class="empty-row"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    const params = getFilterParams();

    try {
        const list = await App.fetch('/api/inventory/reports/write-off-loss-by-month?' + params.toString()) || [];

        document.getElementById('monthlyCountBadge').textContent = `${list.length} شهر`;

        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="empty-row">
                <i class="fas fa-check-circle" style="color:var(--success);"></i>
                لا توجد خسائر مسجلة في الفترة المحددة
            </td></tr>`;
            footer.style.display = 'none';
            return;
        }

        const totalLoss = list.reduce((s, m) => s + (parseFloat(m.totalLoss) || 0), 0);
        const totalCount = list.reduce((s, m) => s + (parseInt(m.writeOffCount) || 0), 0);
        const maxLoss = Math.max(...list.map(m => parseFloat(m.totalLoss) || 0));

        tbody.innerHTML = list.map((m, i) => {
            const loss = parseFloat(m.totalLoss) || 0;
            const count = parseInt(m.writeOffCount) || 0;
            const avg = count > 0 ? loss / count : 0;
            const pct = maxLoss > 0 ? (loss / maxLoss) * 100 : 0;

            return `<tr>
                <td>${i + 1}</td>
                <td><strong>${escapeHtml(monthLabel(m.yearMonth))}</strong></td>
                <td class="total-loss-cell">${fmtMoney(loss)} ج.م</td>
                <td>${count}</td>
                <td>${fmtMoney(avg)} ج.م</td>
                <td>
                    <div class="month-bar-wrap">
                        <div class="month-bar"><div class="month-bar-fill" style="width:${pct}%;"></div></div>
                        <span class="month-bar-text">${pct.toFixed(0)}%</span>
                    </div>
                </td>
            </tr>`;
        }).join('');

        document.getElementById('monthlyTotalLoss').textContent = fmtMoney(totalLoss) + ' ج.م';
        document.getElementById('monthlyTotalCount').textContent = totalCount;
        document.getElementById('monthlyAvgOverall').textContent =
            totalCount > 0 ? fmtMoney(totalLoss / totalCount) + ' ج.م' : '0.00 ج.م';
        footer.style.display = 'table-footer-group';
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-row" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> فشل التحميل: ${escapeHtml(e.message)}
        </td></tr>`;
        footer.style.display = 'none';
    }
}

/* ═══ Load Movements ═══ */
async function loadMovements(page = 0) {
    currentMovementsPage = page;
    const tbody = document.getElementById('movementsBody');
    tbody.innerHTML = '<tr><td colspan="9" class="empty-row"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    const params = getFilterParams();
    params.append('page', page);
    params.append('size', MOVEMENTS_PAGE_SIZE);

    try {
        const data = await App.fetch('/api/inventory/reports/write-off-movements?' + params.toString());
        const movements = data?.content || [];

        document.getElementById('movementsCountBadge').textContent =
            `${data?.totalElements || 0} حركة`;

        if (!movements.length) {
            tbody.innerHTML = `<tr><td colspan="9" class="empty-row">
                <i class="fas fa-inbox"></i> لا توجد حركات تخلص مسجلة
            </td></tr>`;
            document.getElementById('movementsPagination').innerHTML = '';
            return;
        }

        tbody.innerHTML = movements.map((m, i) => `
            <tr>
                <td>${i + 1 + (page * MOVEMENTS_PAGE_SIZE)}</td>
                <td>${fmtDate(m.transactionDate)}</td>
                <td><strong style="font-family:ui-monospace,monospace;">${escapeHtml(m.batchNumber) || '—'}</strong></td>
                <td>${escapeHtml(m.itemName) || '—'}</td>
                <td>${escapeHtml(m.itemCategory) || '—'}</td>
                <td>${fmtMoney(m.quantity)}</td>
                <td>${fmtMoney(m.unitCostSnapshot)}</td>
                <td class="total-loss-cell">${fmtMoney(m.totalLoss)} ج.م</td>
                <td>${escapeHtml(m.createdByUsername) || '—'}</td>
            </tr>
        `).join('');

        renderPagination('movementsPagination', data.number, data.totalPages, p => loadMovements(p));
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-row" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> فشل التحميل: ${escapeHtml(e.message)}
        </td></tr>`;
        document.getElementById('movementsPagination').innerHTML = '';
    }
}

/* ═══ Load Expired Batches ═══ */
async function loadExpiredBatches() {
    const tbody = document.getElementById('expiredBatchesBody');
    const footer = document.getElementById('expiredBatchesFooter');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-row"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const list = await App.fetch('/api/inventory/reports/expired-batches') || [];
        document.getElementById('expiredBatchesCountBadge').textContent = `${list.length} دفعة`;

        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-row" style="color:var(--success);">
                <i class="fas fa-check-circle"></i>
                ممتاز! لا توجد دفعات منتهية برصيد
            </td></tr>`;
            footer.style.display = 'none';
            return;
        }

        let totalValue = 0;
        tbody.innerHTML = list.map((b, i) => {
            const qty = parseFloat(b.quantity) || 0;
            const price = parseFloat(b.purchasePrice) || 0;
            const value = qty * price;
            totalValue += value;

            return `
                <tr>
                    <td>${i + 1}</td>
                    <td><strong style="font-family:ui-monospace,monospace;">${escapeHtml(b.batchNumber) || '—'}</strong></td>
                    <td>${escapeHtml(b.itemName) || '—'}</td>
                    <td style="color:var(--danger);font-weight:700;">${fmtDate(b.expiryDate)}</td>
                    <td>${fmtMoney(qty)}</td>
                    <td>${fmtMoney(price)} ج.م</td>
                    <td class="total-loss-cell">${fmtMoney(value)} ج.م</td>
                    <td>
                        <button class="btn-writeoff"
                                data-batch-id="${b.batchId}"
                                data-batch-number="${escapeHtml(b.batchNumber)}"
                                data-item-name="${escapeHtml(b.itemName)}"
                                data-qty="${qty}"
                                data-value="${value}">
                            <i class="fas fa-dumpster-fire"></i> التخلص
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.btn-writeoff').forEach(btn => {
            btn.addEventListener('click', () => writeOffBatch(
                parseInt(btn.dataset.batchId),
                btn.dataset.batchNumber,
                btn.dataset.itemName,
                parseFloat(btn.dataset.qty),
                parseFloat(btn.dataset.value)
            ));
        });

        document.getElementById('expiredBatchesTotal').textContent = fmtMoney(totalValue) + ' ج.م';
        footer.style.display = 'table-footer-group';
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> فشل التحميل: ${escapeHtml(e.message)}
        </td></tr>`;
        footer.style.display = 'none';
    }
}

/* ═══ Write-off Action ═══ */
async function writeOffBatch(batchId, batchNumber, itemName, quantity, value) {
    const ok = await App.confirm({
        title: '⚠️ تأكيد التخلص من الهالك',
        html: `
            <div style="text-align:right;direction:rtl;font-size:0.9rem;line-height:1.8;">
                <div><strong>الدفعة:</strong> ${escapeHtml(batchNumber)}</div>
                <div><strong>الصنف:</strong> ${escapeHtml(itemName)}</div>
                <div><strong>الكمية:</strong> ${quantity}</div>
                <div style="margin-top:0.5rem;padding:0.6rem;background:rgba(191,97,106,0.1);border-radius:0.5rem;color:var(--danger);">
                    <strong>الخسارة المحتسبة:</strong> ${fmtMoney(value)} ج.م
                </div>
                <div style="margin-top:0.5rem;color:var(--text-muted);font-size:0.8rem;">
                    <i class="fas fa-info-circle"></i>
                    سيتم تسجيل الحركة في المخزون ولا يمكن التراجع عنها.
                </div>
            </div>
        `,
        confirmText: 'نعم، تخلص',
        danger: true
    });
    if (!ok) return;

    try {
        await App.fetch(`/api/item-batches/${batchId}/write-off`, { method: 'POST' });
        App.success('✅ تم التخلص من الدفعة وتسجيل الخسارة');
        await refreshAll();
    } catch (e) {
        App.error('فشل التخلص: ' + e.message);
    }
}

/* ═══ Pagination ═══ */
function renderPagination(containerId, currentPage, totalPages, onPageClick) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    if (totalPages <= 1) return;

    const prev = document.createElement('button');
    prev.innerHTML = '<i class="fas fa-chevron-right"></i>';
    prev.disabled = currentPage === 0;
    prev.onclick = () => onPageClick(currentPage - 1);
    container.appendChild(prev);

    const start = Math.max(0, currentPage - 2);
    const end = Math.min(totalPages - 1, currentPage + 2);

    for (let i = start; i <= end; i++) {
        const btn = document.createElement('button');
        btn.textContent = i + 1;
        if (i === currentPage) btn.classList.add('active');
        btn.onclick = () => onPageClick(i);
        container.appendChild(btn);
    }

    const next = document.createElement('button');
    next.innerHTML = '<i class="fas fa-chevron-left"></i>';
    next.disabled = currentPage >= totalPages - 1;
    next.onclick = () => onPageClick(currentPage + 1);
    container.appendChild(next);

    const info = document.createElement('span');
    info.className = 'pagination-info';
    info.textContent = `صفحة ${currentPage + 1} من ${totalPages}`;
    container.appendChild(info);
}

/* ═══ Refresh All ═══ */
async function refreshAll() {
    await Promise.all([
        loadStats(),
        loadMonthlyLoss(),
        loadMovements(0),
        loadExpiredBatches()
    ]);
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
setQuickRange('year');