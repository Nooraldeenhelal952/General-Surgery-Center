/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-PROFITABILITY.JS v2
   — Tooltips على كل الأرقام
   — Formula Calc (معادلة بالأرقام)
   — Waterfall Chart (الربح خطوة بخطوة)
   — Smart numbers (اختياري)
   ═══════════════════════════════════════════════════════════════ */

/* ═══ Helpers ═══ */
function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtAcctMoney(v) {
    return (App.accountantUI && App.accountantUI.isEnabled('smartNumbers'))
        ? App.accountantUI.fmtSmart(v)
        : fmtMoney(v);
}
function addLabelTip(elementId, text) {
    if (!App.accountantUI || !App.accountantUI.isEnabled('tooltips')) return;
    const el = document.getElementById(elementId);
    if (!el) return;
    const label = el.closest('.stat-card')?.querySelector('.stat-label')
              || el.closest('.stat-card')?.querySelector('.label');
    if (!label || label.querySelector('.tip-icon')) return;
    label.insertAdjacentHTML('beforeend', App.accountantUI.tipIcon(text));
}
function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/* ═══ Quick Ranges ═══ */
function applyRange(type) {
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

    document.getElementById('from').value = from;
    document.getElementById('to').value = to;
}

/* ═══ Init Dates ═══ */
(function initDates() {
    applyRange('month');
})();

/* ═══ Quick Range Buttons ═══ */
document.querySelectorAll('.quick-range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        applyRange(btn.dataset.range);
        loadProfitability();
    });
});

/* ═══ Load Profitability ═══ */
async function loadProfitability() {
    const from = document.getElementById('from').value;
    const to = document.getElementById('to').value;

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);

        const data = await App.fetch('/api/accountant/profitability?' + params.toString());

        /* Featured Card: Real Net Profit */
        const realProfitEl = document.getElementById('realNetProfit');
        const realCard = document.getElementById('realProfitCard');
        const realProfit = Number(data.realNetProfit || 0);
        realProfitEl.innerHTML = fmtAcctMoney(realProfit);
        realCard.classList.toggle('negative', realProfit < 0);

        /* Margin */
        const marginEl = document.getElementById('realMarginPct');
        const margin = Number(data.realMarginPct || 0);
        marginEl.textContent = margin.toFixed(2) + '%';
        marginEl.style.color = margin < 0 ? 'var(--danger)' : 'var(--success)';

        document.getElementById('totalRevenueHeader').innerHTML = fmtAcctMoney(data.totalRevenue);

        /* Revenue */
        document.getElementById('totalRevenue').innerHTML = fmtAcctMoney(data.totalRevenue);
        document.getElementById('warehouseRevenue').innerHTML = fmtAcctMoney(data.warehouseRevenue);
        document.getElementById('surgeryRevenue').innerHTML = fmtAcctMoney(data.surgeryRevenue);
        document.getElementById('freeSaleRevenue').innerHTML = fmtAcctMoney(data.freeSaleRevenue);
        document.getElementById('receptionRevenue').innerHTML = fmtAcctMoney(data.receptionRevenue);

        /* COGS + Gross Profit */
        document.getElementById('cogs').innerHTML = fmtAcctMoney(data.cogs);
        document.getElementById('grossProfit').innerHTML = fmtAcctMoney(data.grossProfit);

        const grossMarginEl = document.getElementById('grossMarginPct');
        const grossMargin = Number(data.grossMarginPct || 0);
        grossMarginEl.textContent = grossMargin.toFixed(2) + '%';
        grossMarginEl.style.color = grossMargin < 0 ? 'var(--danger)' : '#b8862b';

        document.getElementById('equipmentProfit').innerHTML = fmtAcctMoney(data.equipmentProfit);

        /* Operational Expenses */
        document.getElementById('operationalExpenses').innerHTML = fmtAcctMoney(data.operationalExpenses);
        document.getElementById('salaries').innerHTML = fmtAcctMoney(data.salaries);
        document.getElementById('purchases').innerHTML = fmtAcctMoney(data.purchases);
        document.getElementById('maintenance').innerHTML = fmtAcctMoney(data.maintenance);

        /* Capital */
        document.getElementById('currentInventoryCapital').innerHTML = fmtAcctMoney(data.currentInventoryCapital);
        document.getElementById('currentExpiredStockValue').innerHTML = fmtAcctMoney(data.currentExpiredStockValue);
        document.getElementById('writeOffLoss').innerHTML = fmtAcctMoney(data.writeOffLoss);

        /* ═══ Tooltips ═══ */
        addLabelTip('realNetProfit', 'الربح الحقيقي = إجمالي الإيرادات − COGS − المصروفات التشغيلية');
        addLabelTip('totalRevenue', 'فواتير المخازن (عمليات + بيع حر) + الاستقبال');
        addLabelTip('warehouseRevenue', 'إيراد أصناف + أجهزة (الإجمالي)');
        addLabelTip('cogs', 'تكلفة الأصناف المباعة فقط — بدون أجهزة أو استقبال');
        addLabelTip('grossProfit', 'الإيراد الإجمالي − تكلفة البضاعة المباعة');
        addLabelTip('equipmentProfit', 'إيراد استخدام الأجهزة = سعر الدقيقة × الدقائق');
        addLabelTip('operationalExpenses', 'رواتب + مشتريات + صيانات (Cash Out)');
        addLabelTip('currentInventoryCapital', 'قيمة المخزون الحالي بسعر الشراء');
        addLabelTip('currentExpiredStockValue', 'قيمة الدفعات المنتهية اللي عليها رصيد');
        addLabelTip('writeOffLoss', 'قيمة البضاعة اللي تم إتلافها في الفترة');

        /* ═══ Formula + Waterfall (جديد) ═══ */
        injectFormulaAndWaterfall(data);

        App.success('تم تحديث تحليل الربحية');
    } catch (err) {
        App.error('فشل تحميل تحليل الربحية: ' + err.message);
    }
}

/* ═══ Formula + Waterfall Injection ═══ */
function injectFormulaAndWaterfall(data) {
    const realProfit = Number(data.realNetProfit || 0);
    const warehouseRevenue = Number(data.warehouseRevenue || 0);
    const receptionRevenue = Number(data.receptionRevenue || 0);
    const cogs = Number(data.cogs || 0);
    const equipmentProfit = Number(data.equipmentProfit || 0);
    const salaries = Number(data.salaries || 0);
    const purchases = Number(data.purchases || 0);
    const maintenance = Number(data.maintenance || 0);
    const totalRevenue = Number(data.totalRevenue || 0);

    /* احذف القديم لو موجود */
    document.getElementById('acctFormulaCalc')?.remove();
    document.getElementById('acctWaterfall')?.remove();

    /* Formula Box (لو مفعّل) */
    if (App.accountantUI && App.accountantUI.isEnabled('formulaNumbers')) {
        const formulaHtml = App.accountantUI.formulaCalc({
            title: 'الحساب الفعلي',
            lines: [
                { label: 'إيرادات المخازن', value: fmtMoney(warehouseRevenue), color: 'positive' },
                { label: 'إيراد الاستقبال', value: fmtMoney(receptionRevenue), color: 'positive' },
                { label: 'إجمالي الإيرادات', value: fmtMoney(totalRevenue), type: 'total' },
                { label: 'تكلفة البضاعة (COGS)', value: '− ' + fmtMoney(cogs), color: 'negative' },
                { label: 'ربح الأجهزة', value: '+' + fmtMoney(equipmentProfit), color: 'positive' },
                { label: 'الرواتب', value: '− ' + fmtMoney(salaries), color: 'negative' },
                { label: 'المشتريات', value: '− ' + fmtMoney(purchases), color: 'negative' },
                { label: 'الصيانات', value: '− ' + fmtMoney(maintenance), color: 'negative' },
                { label: 'الربح الحقيقي', value: fmtMoney(realProfit), type: 'total', color: realProfit >= 0 ? 'positive' : 'negative' }
            ]
        });

        const container = document.createElement('div');
        container.id = 'acctFormulaCalc';
        container.innerHTML = formulaHtml;

        /* يظهر بعد featured-card */
        const featured = document.getElementById('realProfitCard');
        if (featured && featured.nextSibling) {
            featured.parentNode.insertBefore(container, featured.nextSibling);
        } else if (featured) {
            featured.parentNode.appendChild(container);
        }
    }

    /* Waterfall (لو مفعّل) */
    if (App.accountantUI && App.accountantUI.isEnabled('waterfall')) {
        const wfHtml = `
            <div style="background: var(--bg-card); border-radius: 1rem; padding: 1.2rem 1.3rem;
                        box-shadow: 0 4px 15px var(--shadow); margin-bottom: 1.5rem;">
                <div style="font-size: 0.9rem; font-weight: 800; margin-bottom: 0.8rem;
                            display: flex; align-items: center; gap: 0.4rem; color: var(--text-primary);">
                    <i class="fas fa-chart-bar" style="color: var(--accent);"></i>
                    <span>الربح خطوة بخطوة</span>
                </div>
                ${App.accountantUI.waterfall([
                    { label: 'إيرادات المخازن', value: warehouseRevenue, cls: 'positive' },
                    { label: 'الاستقبال', value: receptionRevenue, cls: 'positive' },
                    { label: 'COGS', value: -cogs, cls: 'negative' },
                    { label: 'ربح الأجهزة', value: equipmentProfit, cls: 'positive' },
                    { label: 'الرواتب', value: -salaries, cls: 'negative' },
                    { label: 'المشتريات', value: -purchases, cls: 'negative' },
                    { label: 'الصيانات', value: -maintenance, cls: 'negative' },
                    { label: 'الربح الحقيقي', value: realProfit, cls: 'total' }
                ])}
            </div>
        `;

        const container = document.createElement('div');
        container.id = 'acctWaterfall';
        container.innerHTML = wfHtml;

        /* يظهر بعد featured-card أو بعد formula */
        const anchor = document.getElementById('acctFormulaCalc') || document.getElementById('realProfitCard');
        if (anchor && anchor.nextSibling) {
            anchor.parentNode.insertBefore(container, anchor.nextSibling);
        } else if (anchor) {
            anchor.parentNode.appendChild(container);
        }
    }
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Refresh on toggles change ═══ */
document.addEventListener('app:accountantUIChanged', () => {
    if (window.currentData) return;
    loadProfitability();
});

/* ═══ Init ═══ */
loadProfitability();