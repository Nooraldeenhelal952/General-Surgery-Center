/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-CHARTS.JS
   — التاريخ من الفلتر اللي فوق
   — 4 رسومات: Monthly Trend + Revenue Donut + Expense Donut + Waterfall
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
function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
function shortMoney(v) {
    const n = Number(v) || 0;
    const abs = Math.abs(n);
    if (abs >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'م';
    if (abs >= 1_000) return (n / 1_000).toFixed(0) + 'ألف';
    return n.toFixed(0);
}

/* ═══ Chart Instances ═══ */
let monthlyChart = null;
let revenueChart = null;
let expenseChart = null;
let waterfallChart = null;

/* ═══ Theme Colors (Dynamic from CSS) ═══ */
function getColors() {
    const css = getComputedStyle(document.documentElement);
    return {
        accent: css.getPropertyValue('--accent').trim() || '#5e81ac',
        accentLight: css.getPropertyValue('--accent-light').trim() || '#81a1c1',
        success: css.getPropertyValue('--success').trim() || '#4c8b3f',
        danger: css.getPropertyValue('--danger').trim() || '#bf616a',
        warning: css.getPropertyValue('--warning').trim() || '#ebcb8b',
        info: css.getPropertyValue('--info').trim() || '#81a1c1',
        text: css.getPropertyValue('--text-primary').trim() || '#2e3440',
        textSecondary: css.getPropertyValue('--text-secondary').trim() || '#4c566a',
        textMuted: css.getPropertyValue('--text-muted').trim() || '#7b88a1',
        border: css.getPropertyValue('--border').trim() || '#d8dee9',
        bgCard: css.getPropertyValue('--bg-card').trim() || '#fff'
    };
}

/* ═══ Init Dates ═══ */
(function initDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('chartFrom').value = toLocalISO(firstDay);
    document.getElementById('chartTo').value = toLocalISO(today);

    // تحديد active range
    document.querySelector('.quick-range-btn[data-range="month"]')?.classList.add('active');
})();

/* ═══ Set Range ═══ */
function setRange(type, evt) {
    const today = new Date();
    let from, to;

    if (type === 'month') {
        from = new Date(today.getFullYear(), today.getMonth(), 1);
        to = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    } else if (type === 'quarter') {
        const q = Math.floor(today.getMonth() / 3);
        from = new Date(today.getFullYear(), q * 3, 1);
        to = new Date(today.getFullYear(), q * 3 + 3, 0);
    } else if (type === 'year') {
        from = new Date(today.getFullYear(), 0, 1);
        to = new Date(today.getFullYear(), 11, 31);
    } else if (type === 'last6m') {
        to = today;
        from = new Date(today.getFullYear(), today.getMonth() - 5, 1);
    } else if (type === 'last12m') {
        to = today;
        from = new Date(today.getFullYear(), today.getMonth() - 11, 1);
    }

    document.getElementById('chartFrom').value = toLocalISO(from);
    document.getElementById('chartTo').value = toLocalISO(to);

    document.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    if (evt && evt.target) evt.target.classList.add('active');

    loadAll();
}

/* ═══ Load All ═══ */
async function loadAll() {
    const from = document.getElementById('chartFrom').value;
    const to = document.getElementById('chartTo').value;

    if (!from || !to) {
        App.warning('اختر تاريخ البداية والنهاية');
        return;
    }
    if (from > to) {
        App.warning('تاريخ البداية يجب أن يكون قبل تاريخ النهاية');
        return;
    }

    showLoading();
    hideEmpty();

    try {
        const params = new URLSearchParams();
        params.append('from', from);
        params.append('to', to);

        /* نجيب البيانات من 3 endpoints في parallel */
        const [dashboard, revenueSummary, expenseSummary] = await Promise.all([
            App.fetch('/api/accountant/dashboard?' + params.toString()),
            App.fetch('/api/accountant/revenues/summary?' + params.toString()),
            App.fetch('/api/accountant/expenses/summary?' + params.toString())
        ]);

        updateKPIs(dashboard);
        renderMonthlyChart(revenueSummary.monthly || [], expenseSummary.monthly || []);
        renderRevenueDonut(dashboard);
        renderExpenseDonut(dashboard);
        renderWaterfall(dashboard);

        App.success('تم تحديث الرسومات');
    } catch (err) {
        App.error('فشل تحميل البيانات: ' + err.message);
        showEmpty();
    } finally {
        hideLoading();
    }
}

/* ═══ KPI Update ═══ */
function updateKPIs(d) {
    document.getElementById('kpiRevenue').innerHTML = fmtAcctMoney(d.totalRevenue);
    document.getElementById('kpiExpenses').innerHTML = fmtAcctMoney(d.totalExpenses);
    document.getElementById('kpiProfit').innerHTML = fmtAcctMoney(d.realNetProfit);

    const marginEl = document.getElementById('kpiMargin');
    const margin = Number(d.profitMargin || 0);
    marginEl.textContent = margin.toFixed(2) + '%';
    marginEl.style.color = margin < 0 ? 'var(--danger)' : 'var(--success)';
}

/* ═══ Chart 1: Monthly Trend (Bar + Line) ═══ */
function renderMonthlyChart(revenueMonthly, expenseMonthly) {
    const c = getColors();

    /* merge بالشهر */
    const map = new Map();

    (revenueMonthly || []).forEach(r => {
        const key = r.month;
        map.set(key, {
            month: key,
            label: r.monthLabel || key,
            revenue: Number(r.total || 0),
            expenses: 0,
            profit: 0
        });
    });

    (expenseMonthly || []).forEach(e => {
        const key = e.month;
        if (!map.has(key)) {
            map.set(key, {
                month: key,
                label: e.monthLabel || key,
                revenue: 0,
                expenses: 0,
                profit: 0
            });
        }
        const row = map.get(key);
        row.expenses = Number(e.total || 0);
    });

    /* حساب الربح لكل شهر */
    const rows = Array.from(map.values())
        .sort((a, b) => a.month.localeCompare(b.month));

    rows.forEach(r => {
        r.profit = r.revenue - r.expenses;
    });

    const labels = rows.map(r => r.label);
    const revenues = rows.map(r => r.revenue);
    const expenses = rows.map(r => r.expenses);
    const profits = rows.map(r => r.profit);

    if (monthlyChart) monthlyChart.destroy();

    const ctx = document.getElementById('monthlyChart').getContext('2d');

    monthlyChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [
                {
                    type: 'bar',
                    label: 'الإيرادات',
                    data: revenues,
                    backgroundColor: c.success + 'B3',
                    borderColor: c.success,
                    borderWidth: 2,
                    borderRadius: 6,
                    order: 2
                },
                {
                    type: 'bar',
                    label: 'المصروفات',
                    data: expenses,
                    backgroundColor: c.danger + 'B3',
                    borderColor: c.danger,
                    borderWidth: 2,
                    borderRadius: 6,
                    order: 2
                },
                {
                    type: 'line',
                    label: 'الربح',
                    data: profits,
                    borderColor: c.accent,
                    backgroundColor: c.accent + '33',
                    borderWidth: 3,
                    tension: 0.4,
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    pointBackgroundColor: c.accent,
                    pointBorderColor: c.bgCard,
                    pointBorderWidth: 2,
                    fill: true,
                    order: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 600 },
            interaction: { intersect: false, mode: 'index' },
            plugins: {
                legend: {
                    position: 'top',
                    align: 'end',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 15,
                        font: { size: 12, weight: '700' },
                        color: c.text
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.85)',
                    padding: 12,
                    cornerRadius: 8,
                    titleFont: { size: 13, weight: 'bold' },
                    bodyFont: { size: 12 },
                    callbacks: {
                        label: (ctx) => {
                            const val = Number(ctx.parsed.y || 0);
                            return `${ctx.dataset.label}: ${val.toLocaleString('en-EG', { maximumFractionDigits: 0 })} ج.م`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: (v) => shortMoney(v),
                        color: c.textMuted,
                        font: { size: 11 }
                    },
                    grid: { color: c.border + '55' }
                },
                x: {
                    ticks: {
                        color: c.textMuted,
                        font: { size: 11 }
                    },
                    grid: { display: false }
                }
            }
        }
    });
}

/* ═══ Chart 2: Revenue Donut ═══ */
function renderRevenueDonut(d) {
    const c = getColors();

    const data = [
        { label: 'عمليات', value: Number(d.surgeryRevenue || 0), color: c.accent },
        { label: 'بيع حر', value: Number(d.freeSaleRevenue || 0), color: c.success },
        { label: 'استقبال', value: Number(d.receptionRevenue || 0), color: c.warning }
    ].filter(x => x.value > 0);

    if (revenueChart) revenueChart.destroy();

    if (data.length === 0) {
        const ctx = document.getElementById('revenueChart').getContext('2d');
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        return;
    }

    const ctx = document.getElementById('revenueChart').getContext('2d');

    revenueChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(x => x.label),
            datasets: [{
                data: data.map(x => x.value),
                backgroundColor: data.map(x => x.color + 'D9'),
                borderColor: data.map(x => x.color),
                borderWidth: 2,
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 600 },
            cutout: '62%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 12,
                        font: { size: 11, weight: '700' },
                        color: c.text,
                        generateLabels: (chart) => {
                            const data = chart.data;
                            return data.labels.map((label, i) => {
                                const value = data.datasets[0].data[i];
                                const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
                                const pct = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return {
                                    text: `${label} — ${pct}%`,
                                    fillStyle: data.datasets[0].backgroundColor[i],
                                    strokeStyle: data.datasets[0].borderColor[i],
                                    lineWidth: 2,
                                    pointStyle: 'circle',
                                    hidden: false,
                                    index: i
                                };
                            });
                        }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.85)',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: (ctx) => {
                            const val = Number(ctx.parsed || 0);
                            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${val.toLocaleString('en-EG')} ج.م (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

/* ═══ Chart 3: Expense Donut ═══ */
function renderExpenseDonut(d) {
    const c = getColors();

    const data = [
        { label: 'رواتب', value: Number(d.salaries || 0), color: c.danger },
        { label: 'مشتريات', value: Number(d.purchases || 0), color: c.warning },
        { label: 'صيانات', value: Number(d.maintenance || 0), color: c.info },
        { label: 'سلف (صافي)', value: Math.max(0, Number(d.loansNet || 0)), color: c.accentLight },
        { label: 'هالك', value: Number(d.writeOffLoss || 0), color: '#8b0000' }
    ].filter(x => x.value > 0);

    if (expenseChart) expenseChart.destroy();

    if (data.length === 0) {
        const ctx = document.getElementById('expenseChart').getContext('2d');
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        return;
    }

    const ctx = document.getElementById('expenseChart').getContext('2d');

    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: data.map(x => x.label),
            datasets: [{
                data: data.map(x => x.value),
                backgroundColor: data.map(x => x.color + 'D9'),
                borderColor: data.map(x => x.color),
                borderWidth: 2,
                hoverOffset: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 600 },
            cutout: '62%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 12,
                        font: { size: 11, weight: '700' },
                        color: c.text,
                        generateLabels: (chart) => {
                            const data = chart.data;
                            return data.labels.map((label, i) => {
                                const value = data.datasets[0].data[i];
                                const total = data.datasets[0].data.reduce((a, b) => a + b, 0);
                                const pct = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return {
                                    text: `${label} — ${pct}%`,
                                    fillStyle: data.datasets[0].backgroundColor[i],
                                    strokeStyle: data.datasets[0].borderColor[i],
                                    lineWidth: 2,
                                    pointStyle: 'circle',
                                    hidden: false,
                                    index: i
                                };
                            });
                        }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.85)',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: (ctx) => {
                            const val = Number(ctx.parsed || 0);
                            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${val.toLocaleString('en-EG')} ج.م (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

/* ═══ Chart 4: Waterfall ═══ */
function renderWaterfall(d) {
    const c = getColors();

    /* Build the waterfall steps */
    const totalRevenue = Number(d.totalRevenue || 0);
    const cogs = Number(d.cogs || 0);
    const equipmentProfit = Number(d.equipmentProfit || 0);
    const salaries = Number(d.salaries || 0);
    const purchases = Number(d.purchases || 0);
    const maintenance = Number(d.maintenance || 0);
    const realNetProfit = Number(d.realNetProfit || 0);

    /* حساب الإحداثيات للـ waterfall */
    let running = 0;
    const labels = [];
    const dataRanges = [];
    const colors = [];
    const displayValues = [];

    function addStep(label, value, type) {
        labels.push(label);
        if (type === 'total') {
            /* إجمالي — من 0 للقيمة */
            dataRanges.push([0, value]);
            colors.push(c.accent + 'D9');
            displayValues.push(value);
            running = value;
        } else {
            /* delta — من القيمة الحالية للقيمة الجديدة */
            const start = running;
            const end = running + value;
            dataRanges.push([Math.min(start, end), Math.max(start, end)]);
            colors.push(value >= 0 ? c.success + 'D9' : c.danger + 'D9');
            displayValues.push(value);
            running = end;
        }
    }

    addStep('الإيرادات', totalRevenue, 'total');
    addStep('COGS', -cogs, 'delta');
    addStep('ربح الأجهزة', equipmentProfit, 'delta');
    addStep('الرواتب', -salaries, 'delta');
    addStep('المشتريات', -purchases, 'delta');
    addStep('الصيانات', -maintenance, 'delta');
    addStep('الربح', realNetProfit, 'total');

    if (waterfallChart) waterfallChart.destroy();

    const ctx = document.getElementById('waterfallChart').getContext('2d');

    waterfallChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'القيمة',
                data: dataRanges,
                backgroundColor: colors,
                borderColor: colors.map(c => c.replace('D9', '')),
                borderWidth: 2,
                borderRadius: 4,
                barPercentage: 0.7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 600 },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.85)',
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: (ctx) => {
                            const val = displayValues[ctx.dataIndex];
                            const sign = val >= 0 ? '+' : '';
                            return `${sign}${val.toLocaleString('en-EG')} ج.م`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: (v) => shortMoney(v),
                        color: c.textMuted,
                        font: { size: 11 }
                    },
                    grid: { color: c.border + '55' }
                },
                x: {
                    ticks: {
                        color: c.textMuted,
                        font: { size: 11, weight: '600' },
                        maxRotation: 0
                    },
                    grid: { display: false }
                }
            }
        }
    });
}

/* ═══ Loading / Empty States ═══ */
function showLoading() {
    ['monthlyChart', 'revenueChart', 'expenseChart', 'waterfallChart'].forEach(id => {
        const canvas = document.getElementById(id);
        const parent = canvas.parentElement;
        if (parent.querySelector('.chart-loading')) return;
        const loader = document.createElement('div');
        loader.className = 'chart-loading';
        loader.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري التحميل...';
        parent.appendChild(loader);
    });
}
function hideLoading() {
    document.querySelectorAll('.chart-loading').forEach(el => el.remove());
}
function showEmpty() {
    document.querySelectorAll('.chart-empty').forEach(el => el.remove());
}
function hideEmpty() {
    document.querySelectorAll('.chart-empty').forEach(el => el.remove());
}

/* ═══ Export ═══ */
document.getElementById('exportBtn')?.addEventListener('click', () => {
    window.print();
});

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Theme Change → Redraw Charts ═══ */
document.addEventListener('app:themeChanged', () => {
    /* نعيد الرسم عشان نحدث الألوان */
    const from = document.getElementById('chartFrom').value;
    const to = document.getElementById('chartTo').value;
    if (from && to) {
        setTimeout(loadAll, 200);
    }
});

/* ═══ Init ═══ */
loadAll();