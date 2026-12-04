/* ═══ Helpers ═══ */
function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/* يستخدم Smart Numbers لو مفعّل، وإلا الأرقام العادية */
function fmtAcctMoney(v) {
    return (App.accountantUI && App.accountantUI.isEnabled('smartNumbers'))
        ? App.accountantUI.fmtSmart(v)
        : fmtMoney(v);
}

function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/* ═══ State ═══ */
let currentData = null;
let activeDetail = null;

/* ═══ Init Dates ═══ */
(function initDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('dashFrom').value = toLocalISO(firstDay);
    document.getElementById('dashTo').value = toLocalISO(today);
})();

/* ═══ Load Dashboard ═══ */
async function loadDashboard() {
    const from = document.getElementById('dashFrom').value;
    const to = document.getElementById('dashTo').value;

    try {
        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);

        const data = await App.fetch('/api/accountant/dashboard?' + params.toString());
        currentData = data;

        /* Featured Card 1: Real Net Profit */
        const realProfit = Number(data.realNetProfit || 0);
        document.getElementById('realNetProfit').innerHTML = fmtAcctMoney(realProfit);
        document.getElementById('profitCard').classList.toggle('negative', realProfit < 0);

        const realMargin = Number(data.profitMargin || 0);
        const marginEl = document.getElementById('realProfitMargin');
        marginEl.textContent = realMargin.toFixed(2) + '%';
        marginEl.style.color = realMargin < 0 ? 'var(--danger)' : 'var(--success)';

        /* Featured Card 2: Cash Flow */
        const cashFlow = Number(data.cashFlowNet || 0);
        document.getElementById('cashFlowNet').innerHTML = fmtAcctMoney(cashFlow);
        document.getElementById('cashFlowCard').classList.toggle('negative', cashFlow < 0);

        /* Featured Card 3: Total Revenue */
        document.getElementById('totalRevenue').innerHTML = fmtAcctMoney(data.totalRevenue);

        /* Bottom Cards */
        document.getElementById('currentInventoryCapital').innerHTML = fmtAcctMoney(data.currentInventoryCapital);
        document.getElementById('currentExpiredStockValue').innerHTML = fmtAcctMoney(data.currentExpiredStockValue);

        /* لو فيه تفاصيل مفتوحة — حدثها */
        if (activeDetail) {
            renderDetail(activeDetail);
        }

        App.success('تم تحديث البيانات');
    } catch (err) {
        App.error('فشل تحميل الملخص: ' + err.message);
    }
}

/* ═══ Accordion Toggle ═══ */
function toggleDetail(type) {
    if (!currentData) {
        App.warning('انتظر تحميل البيانات');
        return;
    }

    if (activeDetail === type) {
        closeDetail();
        return;
    }

    activeDetail = type;

    document.querySelectorAll('.featured-card').forEach(c => {
        c.classList.toggle('active', c.dataset.type === type);
    });

    renderDetail(type);
    document.getElementById('detailSection').style.display = 'block';

    setTimeout(() => {
        document.getElementById('detailSection').scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }, 100);
}

function closeDetail() {
    activeDetail = null;
    document.getElementById('detailSection').style.display = 'none';
    document.querySelectorAll('.featured-card').forEach(c => c.classList.remove('active'));
}

/* ═══ Render Detail by Type ═══ */
function renderDetail(type) {
    const d = currentData;
    if (!d) return;

    const titleEl = document.getElementById('detailTitle');
    const bodyEl = document.getElementById('detailBody');

    if (type === 'profit') {
        titleEl.innerHTML = '<i class="fas fa-sack-dollar"></i> تفاصيل الربح الحقيقي';
        bodyEl.innerHTML = renderProfitDetail(d);
    } else if (type === 'cash') {
        titleEl.innerHTML = '<i class="fas fa-money-bill-transfer"></i> تفاصيل التدفق النقدي';
        bodyEl.innerHTML = renderCashDetail(d);
    } else if (type === 'revenue') {
        titleEl.innerHTML = '<i class="fas fa-coins"></i> تفاصيل الإيرادات';
        bodyEl.innerHTML = renderRevenueDetail(d);
    }
}

/* ═══ Profit Detail ═══ */
function renderProfitDetail(d) {
    const warehouseProfit = Number(d.warehouseProfit || 0);
    const surgeryProfit = Number(d.surgeryProfit || 0);
    const freeSaleProfit = Number(d.freeSaleProfit || 0);
    const equipmentProfit = Number(d.equipmentProfit || 0);
    const receptionRevenue = Number(d.receptionRevenue || 0);
    const operationalExpenses = Number(d.operationalExpenses || 0);
    const realNetProfit = Number(d.realNetProfit || 0);

    /* Waterfall chart */
    const waterfallHtml = (App.accountantUI && App.accountantUI.isEnabled('waterfall')) ? `
        <div style="margin: 1.5rem 0; padding: 1.2rem 1.3rem;
                    background: var(--bg-hover); border-radius: 10px;">
            <div style="font-size: 0.85rem; font-weight: 800;
                        margin-bottom: 0.8rem; display: flex;
                        align-items: center; gap: 0.4rem;">
                <i class="fas fa-chart-bar" style="color: var(--accent);"></i>
                <span>الربح خطوة بخطوة</span>
            </div>
            ${App.accountantUI.waterfall([
                { label: 'ربح المخزن', value: warehouseProfit, cls: 'positive' },
                { label: 'ربح الأجهزة', value: equipmentProfit, cls: 'positive' },
                { label: 'إيراد الاستقبال', value: receptionRevenue, cls: 'positive' },
                { label: 'المصروفات', value: -operationalExpenses, cls: 'negative' },
                { label: 'الربح الحقيقي', value: realNetProfit, cls: 'total' }
            ])}
        </div>
    ` : '';

    /* Formula with real numbers */
    const formulaCalcHtml = (App.accountantUI && App.accountantUI.isEnabled('formulaNumbers'))
        ? App.accountantUI.formulaCalc({
            title: 'الحساب الفعلي',
            lines: [
                { label: 'ربح المخزن', value: fmtMoney(warehouseProfit), color: 'positive' },
                { label: 'ربح الأجهزة', value: fmtMoney(equipmentProfit), color: 'positive' },
                { label: 'إيراد الاستقبال', value: fmtMoney(receptionRevenue), color: 'positive' },
                { label: 'إجمالي الداخل', value: fmtMoney(warehouseProfit + equipmentProfit + receptionRevenue), type: 'total' },
                { label: 'المصروفات التشغيلية', value: '− ' + fmtMoney(operationalExpenses), color: 'negative' },
                { label: 'الربح الحقيقي', value: fmtMoney(realNetProfit), type: 'total', color: realNetProfit >= 0 ? 'positive' : 'negative' }
            ]
        })
        : '';

    return `
        <div class="formula-box">
            <div class="formula-line">
                <i class="fas fa-calculator"></i>
                <span><strong>الربح الحقيقي</strong> = (أرباح المبيعات + إيراد الاستقبال) − المصروفات التشغيلية</span>
            </div>
            <div class="formula-line">
                <i class="fas fa-info-circle"></i>
                <span>على أساس الاستحقاق (Accrual Basis) — لا يشمل السلف أو الهالك</span>
            </div>
        </div>

        ${formulaCalcHtml}

        <div class="detail-grid">
            <div class="detail-section-mini">
                <div class="mini-title success"><i class="fas fa-arrow-up"></i> الأرباح والإيرادات</div>
                <div class="detail-row">
                    <span class="label">ربح المخزن (العمليات + البيع الحر)</span>
                    <span class="value positive">+ ${fmtMoney(warehouseProfit)}</span>
                </div>
                <div class="detail-row sub">
                    <span class="label">↳ ربح العمليات</span>
                    <span class="value">${fmtMoney(surgeryProfit)}</span>
                </div>
                <div class="detail-row sub">
                    <span class="label">↳ ربح البيع الحر</span>
                    <span class="value">${fmtMoney(freeSaleProfit)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">ربح المعدات</span>
                    <span class="value positive">+ ${fmtMoney(equipmentProfit)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">إيراد الاستقبال</span>
                    <span class="value positive">+ ${fmtMoney(receptionRevenue)}</span>
                </div>
            </div>

            <div class="detail-section-mini">
                <div class="mini-title danger"><i class="fas fa-arrow-down"></i> المصروفات التشغيلية</div>
                <div class="detail-row">
                    <span class="label">الرواتب</span>
                    <span class="value negative">− ${fmtMoney(d.salaries)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">المشتريات</span>
                    <span class="value negative">− ${fmtMoney(d.purchases)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">الصيانات</span>
                    <span class="value negative">− ${fmtMoney(d.maintenance)}</span>
                </div>
                <div class="detail-row total">
                    <span class="label">إجمالي التشغيلية</span>
                    <span class="value negative">− ${fmtMoney(operationalExpenses)}</span>
                </div>
            </div>
        </div>

        ${waterfallHtml}

        <div class="detail-total ${realNetProfit < 0 ? 'danger' : 'success'}">
            <div class="total-label">الربح الحقيقي</div>
            <div class="total-value">${fmtMoney(realNetProfit)} ج.م</div>
        </div>
    `;
}

/* ═══ Cash Flow Detail ═══ */
function renderCashDetail(d) {
    const totalRevenue = Number(d.totalRevenue || 0);
    const operationalExpenses = Number(d.operationalExpenses || 0);
    const loansNet = Number(d.loansNet || 0);
    const writeOffLoss = Number(d.writeOffLoss || 0);
    const cashFlowNet = Number(d.cashFlowNet || 0);

    const cashOutflow = operationalExpenses + loansNet;

    return `
        <div class="formula-box">
            <div class="formula-line">
                <i class="fas fa-calculator"></i>
                <span><strong>التدفق النقدي</strong> = الإيرادات المحصلة − (المصروفات التشغيلية + السلف)</span>
            </div>
            <div class="formula-line">
                <i class="fas fa-info-circle"></i>
                <span>بيقيس الفلوس اللي دخلت وخرجت من الخزنة فعلياً. <strong>لا يشمل الهالك</strong> لأنه خسارة مخزون غير نقدية.</span>
            </div>
        </div>

        <div class="detail-grid">
            <div class="detail-section-mini">
                <div class="mini-title success"><i class="fas fa-arrow-up"></i> الداخل (Cash In)</div>
                <div class="detail-row">
                    <span class="label">إجمالي الإيرادات المحصلة</span>
                    <span class="value positive">+ ${fmtMoney(totalRevenue)}</span>
                </div>
            </div>

            <div class="detail-section-mini">
                <div class="mini-title danger"><i class="fas fa-arrow-down"></i> الخارج (Cash Out)</div>
                <div class="detail-row">
                    <span class="label">المصروفات التشغيلية</span>
                    <span class="value negative">− ${fmtMoney(operationalExpenses)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">السلف (صافي)</span>
                    <span class="value negative">− ${fmtMoney(loansNet)}</span>
                </div>
                <div class="detail-row total">
                    <span class="label">إجمالي الكاش الخارج</span>
                    <span class="value negative">− ${fmtMoney(cashOutflow)}</span>
                </div>
            </div>
        </div>

        <div class="detail-total ${cashFlowNet < 0 ? 'danger' : 'success'}">
            <div class="total-label">صافي التدفق النقدي</div>
            <div class="total-value">${fmtMoney(cashFlowNet)} ج.م</div>
        </div>

        ${writeOffLoss > 0 ? `
        <div style="margin-top:1.5rem; padding:1rem 1.2rem; background:var(--bg-hover); border-radius:0.8rem; border-right:4px solid var(--danger);">
            <div style="font-size:0.85rem; font-weight:700; color:var(--danger); margin-bottom:0.5rem; display:flex; align-items:center; gap:0.4rem;">
                <i class="fas fa-exclamation-triangle"></i>
                <span>خسائر الهالك (Non-Cash)</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:0.85rem;">
                <span style="color:var(--text-secondary);">قيمة البضاعة التالفة</span>
                <span style="font-family:ui-monospace; font-weight:800; color:var(--danger);">${fmtMoney(writeOffLoss)} ج.م</span>
            </div>
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:0.6rem; line-height:1.5;">
                <i class="fas fa-info-circle" style="font-size:0.7rem;"></i>
                الهالك <strong>يخفض الربح</strong> (P&L) لكن <strong>لا يؤثر على التدفق النقدي</strong>.
                عشان تقيس أداءك المالي الكامل، شوف "الربح الحقيقي".
            </div>
        </div>
        ` : ''}
    `;
}

/* ═══ Revenue Detail ═══ */
function renderRevenueDetail(d) {
    const surgeryRevenue = Number(d.surgeryRevenue || 0);
    const freeSaleRevenue = Number(d.freeSaleRevenue || 0);
    const warehouseRevenue = Number(d.warehouseRevenue || 0);
    const receptionRevenue = Number(d.receptionRevenue || 0);
    const totalRevenue = Number(d.totalRevenue || 0);
    const cogs = Number(d.cogs || 0);
    const grossProfit = Number(d.grossProfit || 0);
    const grossMarginPct = Number(d.grossMarginPct || 0);

    return `
        <div class="detail-grid">
            <div class="detail-section-mini">
                <div class="mini-title primary"><i class="fas fa-coins"></i> مصادر الإيرادات</div>
                <div class="detail-row">
                    <span class="label">إيرادات العمليات</span>
                    <span class="value">${fmtMoney(surgeryRevenue)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">إيرادات البيع الحر</span>
                    <span class="value">${fmtMoney(freeSaleRevenue)}</span>
                </div>
                <div class="detail-row sub">
                    <span class="label">↳ إجمالي المخازن</span>
                    <span class="value positive">${fmtMoney(warehouseRevenue)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">إيرادات الاستقبال</span>
                    <span class="value">${fmtMoney(receptionRevenue)}</span>
                </div>
                <div class="detail-row total">
                    <span class="label">إجمالي الإيرادات</span>
                    <span class="value positive">${fmtMoney(totalRevenue)}</span>
                </div>
            </div>

            <div class="detail-section-mini">
                <div class="mini-title warning"><i class="fas fa-percent"></i> الهامش</div>
                <div class="detail-row">
                    <span class="label">
                        تكلفة البضاعة (COGS)
                        <span class="tip-icon" data-tip="تكلفة الأصناف المباعة فقط (بدون أجهزة أو استقبال)"></span>
                    </span>
                    <span class="value negative">− ${fmtMoney(cogs)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">الربح الإجمالي</span>
                    <span class="value positive">${fmtMoney(grossProfit)}</span>
                </div>
                <div class="detail-row">
                    <span class="label">هامش الربح الإجمالي</span>
                    <span class="value">${grossMarginPct.toFixed(2)}%</span>
                </div>
            </div>
        </div>

        <div class="detail-total primary">
            <div class="total-label">إجمالي الإيرادات</div>
            <div class="total-value">${fmtMoney(totalRevenue)} ج.م</div>
        </div>
    `;
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
loadDashboard();