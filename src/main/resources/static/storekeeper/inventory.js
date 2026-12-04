const escapeHtml = App.escapeHtml;

function formatMoney(value) {
    const num = parseFloat(value) || 0;
    return num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(dateStr) {
    if (!dateStr) return '-';
    try {
        return new Date(dateStr).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' });
    } catch { return '-'; }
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

function statusBadge(status) {
    const map = {
        'ACTIVE':      { color: 'var(--success)', label: '✅ نشطة' },
        'EXPIRED':     { color: 'var(--danger)',  label: '⚠️ منتهية' },
        'DEPLETED':    { color: 'var(--text-muted)', label: '📦 مستنفدة' },
        'CANCELLED':   { color: 'var(--danger)',  label: '❌ ملغاة' },
        'WRITTEN_OFF': { color: 'var(--text-muted)', label: '🗑️ تم التخلص' }
    };
    const m = map[status] || { color: 'var(--text-primary)', label: status || '-' };
    return `<span style="color:${m.color};font-weight:700;">${m.label}</span>`;
}

async function loadItemsForFilter() {
    try {
        const data = await App.fetch('/api/items/search?size=1000&isActive=true');
        const select = document.getElementById('filterItem');
        select.innerHTML = '<option value="">جميع الأصناف</option>';
        if (data?.content) {
            data.content.forEach(item => {
                const opt = document.createElement('option');
                opt.value = item.itemId;
                opt.textContent = item.itemName;
                select.appendChild(opt);
            });
        }
    } catch (e) {
        App.error('فشل تحميل الأصناف للفلتر');
    }
}

function getFilterParams() {
    const from = document.getElementById('filterFrom').value;
    const to = document.getElementById('filterTo').value;
    const itemId = document.getElementById('filterItem').value;
    const params = new URLSearchParams();
    if (from) params.append('from', from);
    if (to) params.append('to', to);
    if (itemId) params.append('itemId', itemId);
    return params;
}

// ✨ إصلاح: كل الطلبات بـ Promise.all بدل التسلسل
async function refreshStats(silent = false) {
    const params = getFilterParams();
    try {
        const capParams = new URLSearchParams();
        const itemId = document.getElementById('filterItem').value;
        if (itemId) capParams.append('itemId', itemId);

        const [capital, rev, itemsProfit, equipProfit, expiredValue] = await Promise.all([
            App.fetch(`/api/inventory/reports/capital-value?${capParams}`),
            App.fetch(`/api/inventory/reports/revenue?${params}`),
            App.fetch(`/api/inventory/reports/profit?${params}`),
            App.fetch(`/api/inventory/reports/equipment-profit?${params}`),
            App.fetch('/api/inventory/reports/expired-stock-value')
        ]);

        document.getElementById('capitalValue').textContent = formatMoney(capital);

        const revNum = parseFloat(rev) || 0;
        const revEl = document.getElementById('revenueValue');
        revEl.textContent = formatMoney(revNum);
        revEl.style.color = revNum === 0 ? 'var(--text-muted)' : 'var(--text-primary)';
        document.getElementById('revenuePeriod').textContent =
            (params.has('from') || params.has('to')) ? 'خلال الفترة المحددة' : 'كل الفترات';

        const itemsProfitNum = parseFloat(itemsProfit) || 0;
        const itemsProfitEl = document.getElementById('itemsProfitValue');
        itemsProfitEl.textContent = formatMoney(itemsProfitNum);
        itemsProfitEl.style.color = itemsProfitNum === 0
            ? 'var(--text-muted)'
            : itemsProfitNum < 0 ? 'var(--danger)' : 'var(--success)';
        document.getElementById('itemsProfitPeriod').textContent =
            (params.has('from') || params.has('to')) ? 'خلال الفترة المحددة' : 'كل الفترات';

        const equipProfitNum = parseFloat(equipProfit) || 0;
        const equipProfitEl = document.getElementById('equipmentProfitValue');
        equipProfitEl.textContent = formatMoney(equipProfitNum);
        equipProfitEl.style.color = equipProfitNum === 0 ? 'var(--text-muted)' : 'var(--success)';
        document.getElementById('equipmentProfitPeriod').textContent =
            (params.has('from') || params.has('to')) ? 'خلال الفترة المحددة' : 'كل الفترات';

        const expiredValueNum = parseFloat(expiredValue) || 0;
        const expiredEl = document.getElementById('expiredStockValue');
        expiredEl.textContent = formatMoney(expiredValueNum);
        expiredEl.style.color = expiredValueNum === 0 ? 'var(--text-muted)' : 'var(--danger)';

        const totalProfit = itemsProfitNum + equipProfitNum;
        const totalEl = document.getElementById('totalProfitValue');
        totalEl.textContent = formatMoney(totalProfit);
        totalEl.style.color = totalProfit === 0
            ? 'var(--text-muted)'
            : totalProfit < 0 ? 'var(--danger)' : 'var(--success)';

        if (!silent) App.success('تم تحديث البيانات بنجاح');
    } catch (e) {
        App.error('فشل تحديث البيانات: ' + e.message);
    }
}

async function loadExpiredBatches() {
    const tbody = document.getElementById('expiredBody');
    const countBadge = document.getElementById('expiredCount');
    const totalBox = document.getElementById('expiredTotalBox');

    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-spinner fa-spin"></i>جاري التحميل...</td></tr>';

    try {
        const list = await App.fetch('/api/inventory/reports/expired-batches') || [];
        countBadge.textContent = list.length;

        if (!list.length) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-state" style="color:var(--success);">
                <i class="fas fa-check-circle"></i>
                <strong>ممتاز!</strong>
                لا توجد دفعات منتهية برصيد
            </td></tr>`;
            totalBox.style.display = 'none';
            return;
        }

        let totalValue = 0;
        tbody.innerHTML = list.map((b, i) => {
            const qty = parseFloat(b.quantity) || 0;
            const price = parseFloat(b.purchasePrice) || 0;
            const value = qty * price;
            totalValue += value;

            return `
                <tr data-batch-id="${b.batchId}">
                    <td>${i + 1}</td>
                    <td><strong style="font-family:ui-monospace,monospace;">${escapeHtml(b.batchNumber) || '-'}</strong></td>
                    <td>${escapeHtml(b.itemName) || '-'}</td>
                    <td style="color:var(--danger);font-weight:700;">${formatDate(b.expiryDate)}</td>
                    <td class="qty-cell">${qty}</td>
                    <td>${formatMoney(price)} ج.م</td>
                    <td class="value-cell">${formatMoney(value)} ج.م</td>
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
            btn.addEventListener('click', () => {
                writeOffBatch(
                    parseInt(btn.dataset.batchId),
                    btn.dataset.batchNumber,
                    btn.dataset.itemName,
                    parseFloat(btn.dataset.qty),
                    parseFloat(btn.dataset.value)
                );
            });
        });

        document.getElementById('expiredTotal').textContent = formatMoney(totalValue) + ' ج.م';
        totalBox.style.display = 'flex';

    } catch (e) {
        console.error(e);
        tbody.innerHTML = `<tr><td colspan="8" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i>
            <strong>فشل التحميل</strong>
            ${escapeHtml(e.message)}
        </td></tr>`;
        totalBox.style.display = 'none';
    }
}

async function writeOffBatch(batchId, batchNumber, itemName, quantity, value) {
    const ok = await App.confirm({
        title: '⚠️ تأكيد التخلص من الهالك',
        html: `
            <div style="text-align:right;direction:rtl;font-size:0.9rem;line-height:1.8;">
                <div><strong>الدفعة:</strong> ${escapeHtml(batchNumber)}</div>
                <div><strong>الصنف:</strong> ${escapeHtml(itemName)}</div>
                <div><strong>الكمية:</strong> ${quantity}</div>
                <div style="margin-top:0.5rem;padding:0.6rem;background:rgba(191,97,106,0.1);border-radius:0.5rem;color:var(--danger);">
                    <strong>الخسارة المحتسبة:</strong> ${formatMoney(value)} ج.م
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
        await Promise.all([loadExpiredBatches(), refreshStats(true)]);
    } catch (e) {
        App.error('فشل التخلص: ' + e.message);
    }
}

let allBatches = [];

async function loadBatchesForSelect() {
    const sel = document.getElementById('batchSelect');
    const currentVal = sel.value;
    sel.innerHTML = '<option value="">جاري التحميل...</option>';

    try {
        const data = await App.fetch('/api/item-batches/search?size=500');
        sel.innerHTML = '<option value="">اختر دفعة...</option>';

        if (data?.content?.length) {
            allBatches = [...data.content].sort((a, b) =>
                (b.batchNumber || '').localeCompare(a.batchNumber || '')
            );

            allBatches.forEach(b => {
                const opt = document.createElement('option');
                opt.value = b.batchId;
                const status = b.status || '';
                const statusLabel = status === 'ACTIVE' ? '✅' :
                                   status === 'EXPIRED' ? '⚠️' :
                                   status === 'DEPLETED' ? '📦' :
                                   status === 'CANCELLED' ? '❌' :
                                   status === 'WRITTEN_OFF' ? '🗑️' : '';
                opt.textContent = `${statusLabel} ${b.batchNumber} — ${b.itemName} (متاح: ${b.quantity || 0})`;
                opt.dataset.search = `${b.batchNumber || ''} ${b.itemName || ''}`.toLowerCase();
                sel.appendChild(opt);
            });

            if (currentVal && allBatches.some(b => String(b.batchId) === String(currentVal))) {
                sel.value = currentVal;
            } else {
                App.success(`تم تحميل ${allBatches.length} دفعة`);
            }
        } else {
            App.warning('لا توجد دفعات');
        }
    } catch (e) {
        sel.innerHTML = '<option value="">فشل التحميل</option>';
        App.error('فشل تحميل الدفعات: ' + e.message);
    }
}

document.getElementById('batchSearchInput').addEventListener('input', function () {
    const q = this.value.trim().toLowerCase();
    const sel = document.getElementById('batchSelect');
    const options = Array.from(sel.options);

    options.forEach(opt => {
        if (!opt.value) return;
        const matches = !q || (opt.dataset.search || '').includes(q);
        opt.hidden = !matches;
        opt.style.display = matches ? '' : 'none';
    });

    if (q) {
        const first = options.find(o => o.value && !o.hidden);
        if (first) sel.value = first.value;
    }
});

function loadSelectedBatch() {
    const id = document.getElementById('batchSelect').value;
    if (!id) {
        App.error('الرجاء اختيار دفعة أولاً');
        return;
    }
    loadBatchBreakdown(id);
}

async function loadBatchBreakdown(batchId) {
    const container = document.getElementById('batchDetailContainer');
    container.innerHTML = `<div class="empty-state"><i class="fas fa-spinner fa-spin"></i>جاري التحميل...</div>`;

    try {
        const [data, txnsPage] = await Promise.all([
            App.fetch(`/api/inventory/reports/batch-breakdown/${batchId}`),
            App.fetch(`/api/inventory/transactions?batchId=${batchId}&size=200&sort=transactionDate,desc`)
                .catch(() => null)
        ]);

        if (!data) {
            container.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i>لا توجد بيانات لهذه الدفعة</div>';
            return;
        }

        const transactions = txnsPage?.content || (Array.isArray(txnsPage) ? txnsPage : []);
        const profitNum = parseFloat(data.totalProfitGenerated) || 0;
        const profitClass = profitNum > 0 ? 'positive' : profitNum < 0 ? 'negative' : '';

        const txnsHtml = transactions.length === 0
            ? `<div class="empty-state" style="padding:1.5rem 1rem;"><i class="fas fa-inbox" style="font-size:2rem;"></i>لا توجد حركات مسجلة</div>`
            : `
                <div class="bdp-txns-wrap">
                    <div class="scroll-inner">
                        <table class="bdp-txns">
                            <thead>
                                <tr>
                                    <th style="width:35px;">#</th>
                                    <th style="width:70px;">النوع</th>
                                    <th style="width:90px;">الكمية</th>
                                    <th>المرجع</th>
                                    <th style="width:110px;">التاريخ</th>
                                    <th style="width:100px;">بواسطة</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${transactions.map((t, i) => {
                                    const isIn = t.transactionType === 'IN';
                                    const refInfo = REF_TYPE_LABELS[t.referenceType] || { label: t.referenceType || '-', icon: 'fa-circle' };
                                    const refLink = t.referenceId ? `${refInfo.label} #${t.referenceId}` : refInfo.label;
                                    return `
                                        <tr>
                                            <td>${i + 1}</td>
                                            <td>
                                                <span class="txn-type-badge ${isIn ? 'txn-in' : 'txn-out'}">
                                                    <i class="fas fa-arrow-${isIn ? 'down' : 'up'}"></i>
                                                    ${isIn ? 'IN' : 'OUT'}
                                                </span>
                                            </td>
                                            <td><span class="txn-qty ${isIn ? 'in' : 'out'}">${isIn ? '+' : '−'}${formatMoney(t.quantity)}</span></td>
                                            <td>
                                                <span class="txn-ref"><i class="fas ${refInfo.icon}"></i>${escapeHtml(refLink)}</span>
                                                ${t.notes ? `<div style="font-size:0.7rem;color:var(--text-muted);margin-top:0.15rem;">${escapeHtml(t.notes)}</div>` : ''}
                                            </td>
                                            <td style="font-size:0.75rem;color:var(--text-secondary);">${formatDate(t.transactionDate)}</td>
                                            <td style="font-size:0.75rem;color:var(--text-secondary);">${escapeHtml(t.createdByUsername) || '-'}</td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;

        container.innerHTML = `
            <div class="bdp-header">
                <div class="bdp-header-left">
                    <div class="bdp-header-icon"><i class="fas fa-cube"></i></div>
                    <div>
                        <div class="bdp-batch-num">${escapeHtml(data.batchNumber) || '#' + data.batchId}</div>
                        <div class="bdp-item-name">${escapeHtml(data.itemName) || 'صنف غير معروف'}</div>
                    </div>
                </div>
                <div>${statusBadge(data.status)}</div>
            </div>

            <div class="bdp-section">
                <div class="bdp-section-title"><i class="fas fa-info-circle"></i> البيانات الأساسية</div>
                <div class="bdp-grid">
                    <div class="bdp-field"><span class="bdp-label">سعر الشراء</span><span class="bdp-value">${formatMoney(data.purchasePrice)} ج.م</span></div>
                    <div class="bdp-field"><span class="bdp-label">أقل سعر بيع</span><span class="bdp-value">${formatMoney(data.minSalePrice)} ج.م</span></div>
                    <div class="bdp-field"><span class="bdp-label">الكمية المتبقية</span><span class="bdp-value accent">${formatMoney(data.currentQuantityRemaining)}</span></div>
                    <div class="bdp-field"><span class="bdp-label">تاريخ الاستلام</span><span class="bdp-value" style="font-size:0.85rem;">${formatDate(data.receivedDate)}</span></div>
                    <div class="bdp-field"><span class="bdp-label">تاريخ الانتهاء</span><span class="bdp-value" style="font-size:0.85rem;">${formatDate(data.expiryDate)}</span></div>
                </div>
            </div>

            <div class="bdp-section">
                <div class="bdp-section-title"><i class="fas fa-coins"></i> البيانات المالية</div>
                <div class="bdp-grid">
                    <div class="bdp-field"><span class="bdp-label">رأس المال المستثمر</span><span class="bdp-value">${formatMoney(data.capitalTiedUp)} ج.م</span></div>
                    <div class="bdp-field"><span class="bdp-label">الربح المحقق</span><span class="bdp-value ${profitClass}">${formatMoney(data.totalProfitGenerated)} ج.م</span></div>
                </div>
            </div>

            <div class="bdp-section">
                <div class="bdp-section-title">
                    <i class="fas fa-exchange-alt"></i> حركات الدفعة
                    <span class="count-badge">${transactions.length}</span>
                </div>
                ${txnsHtml}
            </div>
        `;

        App.success(`✅ تم تحميل تفاصيل الدفعة (${transactions.length} حركة)`);

    } catch (e) {
        console.error(e);
        container.innerHTML = `<div class="empty-state" style="color:var(--danger);"><i class="fas fa-exclamation-circle"></i><strong>فشل التحميل</strong>${escapeHtml(e.message)}</div>`;
        App.error('فشل تحميل تفاصيل الدفعة');
    }
}

document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

document.getElementById('filterItem').addEventListener('change', () => refreshStats(false));
document.querySelectorAll('#filterFrom, #filterTo').forEach(el => {
    el.addEventListener('change', () => refreshStats(false));
});

document.getElementById('batchSelect').addEventListener('change', function () {
    if (this.value) {
        loadBatchBreakdown(this.value);
    } else {
        document.getElementById('batchDetailContainer').innerHTML = `
            <div class="empty-state">
                <i class="fas fa-cube"></i>
                <strong>اختر دفعة من القائمة</strong>
                لعرض تفاصيلها وحركاتها
            </div>`;
    }
});

loadItemsForFilter();
loadBatchesForSelect();
refreshStats(true);
loadExpiredBatches();