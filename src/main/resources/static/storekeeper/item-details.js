/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;

function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtNum(v) {
    if (v === null || v === undefined) return '0';
    const n = Number(v);
    if (Number.isNaN(n)) return '0';
    return n % 1 === 0 ? String(n) : n.toFixed(2);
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

const REF_TYPE_LABELS = {
    'PURCHASE_INVOICE':         { label: 'فاتورة شراء',  icon: 'fa-file-import' },
    'PURCHASE_INVOICE_CANCEL':  { label: 'إلغاء شراء',   icon: 'fa-times-circle' },
    'PURCHASE_INVOICE_RESTORE': { label: 'استعادة شراء', icon: 'fa-undo' },
    'EXPORT_INVOICE':           { label: 'فاتورة صرف',   icon: 'fa-file-export' },
    'EXPORT_INVOICE_REVERSE':   { label: 'إلغاء صرف',    icon: 'fa-times-circle' },
    'FREE_SALE':                { label: 'بيع حر',       icon: 'fa-cash-register' },
    'FREE_SALE_REVERSE':        { label: 'إلغاء بيع حر', icon: 'fa-times-circle' },
    'BATCH_EXPIRED':            { label: 'التخلص من هالك', icon: 'fa-dumpster-fire' }
};

function statusBadgeForBatch(status) {
    switch (status) {
        case 'ACTIVE':      return '<span class="badge badge-success">✅ نشطة</span>';
        case 'EXPIRED':     return '<span class="badge badge-danger">⚠️ منتهية</span>';
        case 'DEPLETED':    return '<span class="badge badge-info">📦 مستنفدة</span>';
        case 'CANCELLED':   return '<span class="badge badge-warning">❌ ملغاة</span>';
        case 'WRITTEN_OFF': return '<span class="badge badge-writeoff">🗑️ تم التخلص</span>';
        default:            return `<span class="badge badge-muted">${escapeHtml(status) || '—'}</span>`;
    }
}

function getIconColor(name) {
    const colors = [
        'linear-gradient(135deg, #5c8a6f, #7aa382)',
        'linear-gradient(135deg, #5e81ac, #81a1c1)',
        'linear-gradient(135deg, #c08a5e, #d4a17f)',
        'linear-gradient(135deg, #8f6e9e, #b48ad9)',
        'linear-gradient(135deg, #bf616a, #8f3d46)',
        'linear-gradient(135deg, #d4a94b, #b8862b)',
    ];
    if (!name) return colors[0];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
}

/* ═══ Get item ID from URL ═══ */
const params = new URLSearchParams(window.location.search);
const itemId = params.get('id');

if (!itemId || isNaN(parseInt(itemId))) {
    Swal.fire({
        icon: 'error',
        title: 'خطأ',
        text: 'لم يتم تحديد الصنف',
        confirmButtonText: 'العودة للأصناف'
    }).then(() => window.location.href = 'items.html');
}

document.getElementById('editItemBtn').addEventListener('click', () => {
    if (itemId) {
        window.location.href = `edit.html?editItemId=${encodeURIComponent(itemId)}`;
    } else {
        window.location.href = 'edit.html';
    }
});

/* ═══ Tabs ═══ */
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = {
    info: document.getElementById('tab-info'),
    batches: document.getElementById('tab-batches'),
    transactions: document.getElementById('tab-transactions')
};
const loadedTabs = { info: false, batches: false, transactions: false };

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const name = btn.dataset.tab;
        Object.values(tabContents).forEach(tc => tc.classList.remove('active'));
        tabContents[name].classList.add('active');

        if (name === 'batches' && !loadedTabs.batches) {
            loadedTabs.batches = true;
            loadBatches();
        } else if (name === 'transactions' && !loadedTabs.transactions) {
            loadedTabs.transactions = true;
            loadTransactions();
        }
    });
});

/* ✨ إصلاح: طلب واحد للـ batchCount مع الـ loadItemInfo — بدون race condition */
async function loadItemInfo() {
    try {
        const [item, quantity, capital, profit, batchCount] = await Promise.all([
            App.fetch(`/api/items/${itemId}`),
            App.fetch(`/api/items/${itemId}/available-quantity`).catch(() => 0),
            App.fetch(`/api/inventory/reports/capital-value?itemId=${itemId}`).catch(() => 0),
            App.fetch(`/api/inventory/reports/profit?itemId=${itemId}`).catch(() => 0),
            App.fetch(`/api/item-batches/search?itemId=${itemId}&size=1`).catch(() => null)
        ]);

        renderHero(item);
        renderInfo(item);
        renderKPIs({ quantity, capital, profit });
        document.getElementById('kpiBatches').textContent = batchCount?.totalElements ?? 0;
    } catch (e) {
        App.error('فشل تحميل بيانات الصنف: ' + e.message);
    }
}

/* ═══ Hero ═══ */
function renderHero(item) {
    document.title = `${item.itemName} | مركز الفيروز`;
    document.getElementById('pageTitle').textContent = item.itemName;

    const iconEl = document.getElementById('heroIcon');
    iconEl.style.background = getIconColor(item.categoryName);

    document.getElementById('heroName').textContent = item.itemName;

    const metaParts = [];
    if (item.categoryName) metaParts.push(`<span class="badge badge-cat"><i class="fas fa-tag"></i> ${escapeHtml(item.categoryName)}</span>`);
    if (item.typeName) metaParts.push(`<span class="badge badge-type">${escapeHtml(item.typeName)}</span>`);
    if (item.unitTypeName) metaParts.push(`<span class="badge badge-unit">${escapeHtml(item.unitTypeName)}</span>`);
    document.getElementById('heroMeta').innerHTML = metaParts.join('');

    const badges = [];
    if (item.isActive) {
        badges.push('<span class="badge badge-success"><i class="fas fa-check-circle"></i> نشط</span>');
    } else {
        badges.push('<span class="badge badge-muted"><i class="fas fa-pause-circle"></i> موقوف</span>');
    }
    if (item.reorderLevel) {
        badges.push(`<span class="badge badge-warning"><i class="fas fa-bell"></i> حد إعادة الطلب: ${fmtNum(item.reorderLevel)}</span>`);
    }
    document.getElementById('heroBadges').innerHTML = badges.join('');
}

/* ═══ Info Tab ═══ */
function renderInfo(item) {
    const fields = [
        { label: 'الرقم', value: `#${item.itemId}` },
        { label: 'اسم الصنف', value: escapeHtml(item.itemName) },
        { label: 'الفئة', value: escapeHtml(item.categoryName) || '—' },
        { label: 'النوع', value: escapeHtml(item.typeName) || '—' },
        { label: 'وحدة القياس', value: escapeHtml(item.unitTypeName) || '—' },
        { label: 'مدة الصلاحية', value: item.shelfLifeValue ? `${item.shelfLifeValue} ${shelfLifeUnitLabel(item.shelfLifeUnit)}` : '—' },
        { label: 'حد إعادة الطلب', value: item.reorderLevel ? fmtNum(item.reorderLevel) : '—' },
        { label: 'الحالة', value: item.isActive ? 'نشط' : 'موقوف' },
        { label: 'أنشئ بواسطة', value: escapeHtml(item.createdByUsername) || '—' },
        { label: 'تاريخ الإنشاء', value: fmtDate(item.createdAt) },
        { label: 'آخر تحديث', value: fmtDate(item.updatedAt) },
    ];

    document.getElementById('infoGrid').innerHTML = fields.map(f => `
        <div class="info-field">
            <span class="info-label">${f.label}</span>
            <span class="info-value">${f.value}</span>
        </div>
    `).join('');
}

function shelfLifeUnitLabel(u) {
    if (u === 'DAYS') return 'يوم';
    if (u === 'MONTHS') return 'شهر';
    if (u === 'YEARS') return 'سنة';
    return '';
}

/* ═══ KPIs ═══ */
function renderKPIs({ quantity, capital, profit }) {
    document.getElementById('kpiQty').textContent = fmtNum(quantity);
    document.getElementById('kpiCapital').textContent = fmtMoney(capital);
    document.getElementById('kpiProfit').textContent = fmtMoney(profit);
}

/* ═══ Batches ═══ */
async function loadBatches() {
    const tbody = document.getElementById('batchesBody');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const data = await App.fetch(`/api/item-batches/search?itemId=${itemId}&size=200`);
        const batches = data?.content || [];

        // تحديث KPI بالعدد الفعلي (نفس طلب loadItemInfo، بس نتأكد)
        document.getElementById('kpiBatches').textContent = data?.totalElements || batches.length;

        if (batches.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-inbox"></i>لا توجد دفعات لهذا الصنف</td></tr>';
            return;
        }

        const sorted = [...batches].sort((a, b) => {
            const order = { ACTIVE: 0, EXPIRED: 1, DEPLETED: 2, WRITTEN_OFF: 3, CANCELLED: 4 };
            const ao = order[a.status] ?? 99, bo = order[b.status] ?? 99;
            if (ao !== bo) return ao - bo;
            return new Date(a.expiryDate) - new Date(b.expiryDate);
        });

        tbody.innerHTML = sorted.map((b, i) => `
            <tr>
                <td>${i + 1}</td>
                <td><strong style="font-family:ui-monospace;">${escapeHtml(b.batchNumber) || '—'}</strong></td>
                <td>${fmtDateOnly(b.expiryDate)}</td>
                <td><strong>${fmtNum(b.quantity)}</strong></td>
                <td><span class="money">${fmtMoney(b.purchasePrice)}</span></td>
                <td><span class="money">${fmtMoney(b.minSalePrice)}</span></td>
                <td>${escapeHtml(b.supplier) || '—'}</td>
                <td>${statusBadgeForBatch(b.status)}</td>
            </tr>
        `).join('');
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i>${escapeHtml(e.message)}
        </td></tr>`;
    }
}

/* ═══ Transactions ═══ */
async function loadTransactions() {
    const tbody = document.getElementById('txnsBody');
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const data = await App.fetch(`/api/inventory/transactions?itemId=${itemId}&size=200&sort=transactionDate,desc`);
        const txns = data?.content || [];

        if (txns.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-inbox"></i>لا توجد حركات لهذا الصنف</td></tr>';
            return;
        }

        tbody.innerHTML = txns.map((t, i) => {
            const isIn = t.transactionType === 'IN';
            const refInfo = REF_TYPE_LABELS[t.referenceType] || { label: t.referenceType || '—', icon: 'fa-circle' };
            const refText = t.referenceId ? `${refInfo.label} #${t.referenceId}` : refInfo.label;

            return `
                <tr>
                    <td>${i + 1}</td>
                    <td>${fmtDateOnly(t.transactionDate)}</td>
                    <td><span class="txn-type-badge ${isIn ? 'txn-in' : 'txn-out'}"><i class="fas fa-arrow-${isIn ? 'down' : 'up'}"></i>${isIn ? 'IN' : 'OUT'}</span></td>
                    <td><span class="money ${isIn ? 'positive' : 'negative'}">${isIn ? '+' : '−'}${fmtNum(t.quantity)}</span></td>
                    <td><span class="txn-ref"><i class="fas ${refInfo.icon}"></i> ${escapeHtml(refText)}</span></td>
                    <td>${escapeHtml(t.batchNumber) || '—'}</td>
                    <td>${escapeHtml(t.createdByUsername) || '—'}</td>
                </tr>
            `;
        }).join('');
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i>${escapeHtml(e.message)}
        </td></tr>`;
    }
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
loadItemInfo();