/* ═══════════════════════════════════════════════════════════
   admin-monitoring.js — Maximum Savings Edition
   - Adaptive polling (3s active / 10s idle)
   - Fast/Slow split (3s / 15s)
   - Lazy recent (fetch بس لما تفتحه)
   - Pause when hidden + safety net
   - Single /fast endpoint (overview + dbPool مدمجين)
   - Small payload (limit=20)
   ═══════════════════════════════════════════════════════════ */

console.log('[Monitoring] Maximum Savings Edition loaded');

const escapeHtml = (window.App && App.escapeHtml)
    ? App.escapeHtml
    : (s => String(s ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

const MONITOR_API = '/api/admin/monitoring';

// ── Adaptive intervals ──
const FAST_ACTIVE = 3000;    // نشط: 3 ثواني
const FAST_IDLE = 10000;     // خامل: 10 ثواني
const SLOW_INTERVAL = 15000; // endpoints: 15 ثانية
const IDLE_AFTER_MS = 60000; // 60s بدون نشاط = خامل
const MAX_POINTS = 30;       // 30 × 3s = 90s

let autoRefreshOn = true;
let fastTimer = null;
let slowTimer = null;
let recentTimer = null;

let currentFastInterval = FAST_ACTIVE;
let lastUserActivity = Date.now();
let recentExpanded = false;

// Charts
let liveChart, endpointsChart, statusChart;

// History
const historyLabels = [];
const cpuHistory = [];
const memHistory = [];

/* ═══ Init ═══ */
document.addEventListener('DOMContentLoaded', () => {
    console.log('[Monitoring] init...');

    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) { }
        finally { window.location.href = '../index.html'; }
    });

    document.getElementById('refreshBtn').addEventListener('click', loadAll);
    document.getElementById('autoRefreshBtn').addEventListener('click', toggleAutoRefresh);

    document.getElementById('recentToggle').addEventListener('click', (e) => {
        e.stopPropagation();
        toggleRecent();
    });
    document.getElementById('recentToggleHeader').addEventListener('click', toggleRecent);

    // ── Activity tracking (adaptive) ──
    ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(evt => {
        document.addEventListener(evt, () => {
            lastUserActivity = Date.now();
            if (currentFastInterval !== FAST_ACTIVE && autoRefreshOn && !document.hidden) {
                console.log('[Monitoring] user active → fast mode');
                restartFastTimer(FAST_ACTIVE);
                updateLiveIndicator(true);
            }
        }, { passive: true });
    });

    // ── Pause when hidden ──
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            stopAutoRefresh();
            updateLiveIndicator(false);
            console.log('[Monitoring] paused (tab hidden)');
        } else if (autoRefreshOn) {
            startAutoRefresh();
            loadAll();
            updateLiveIndicator(true);
            console.log('[Monitoring] resumed');
        }
    });

    // ── Idle detection (كل 10 ثواني) ──
    setInterval(() => {
        if (!autoRefreshOn || document.hidden || !fastTimer) return;
        const idleFor = Date.now() - lastUserActivity;
        if (idleFor > IDLE_AFTER_MS && currentFastInterval !== FAST_IDLE) {
            console.log('[Monitoring] user idle → slow mode');
            restartFastTimer(FAST_IDLE);
            updateLiveIndicator('idle');
        }
    }, 10000);

    initCharts();
    loadAll();
    startAutoRefresh();
});

/* ═══ Init Charts ═══ */
function initCharts() {
    Chart.defaults.font.family = "'Segoe UI', Tahoma, Arial, sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.color = '#6b7280';

    // ── Live (CPU + Memory) ──
    const liveCtx = document.getElementById('liveChart').getContext('2d');
    liveChart = new Chart(liveCtx, {
        type: 'line',
        data: {
            labels: historyLabels,
            datasets: [
                {
                    label: 'CPU %',
                    data: cpuHistory,
                    borderColor: '#5e81ac',
                    backgroundColor: 'rgba(94,129,172,0.12)',
                    borderWidth: 2,
                    tension: 0.4, fill: true,
                    pointRadius: 0, pointHoverRadius: 4
                },
                {
                    label: 'Memory %',
                    data: memHistory,
                    borderColor: '#4caf50',
                    backgroundColor: 'rgba(76,175,80,0.12)',
                    borderWidth: 2,
                    tension: 0.4, fill: true,
                    pointRadius: 0, pointHoverRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 300 },
            interaction: { intersect: false, mode: 'index' },
            scales: {
                y: {
                    beginAtZero: true, max: 100,
                    ticks: { callback: v => v + '%', stepSize: 25 },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                x: {
                    grid: { display: false },
                    ticks: { maxRotation: 0, autoSkip: true, maxTicksLimit: 8 }
                }
            },
            plugins: {
                legend: {
                    position: 'top', align: 'end',
                    labels: { usePointStyle: true, pointStyle: 'circle', padding: 15 }
                },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.8)', padding: 10, cornerRadius: 8,
                    callbacks: {
                        label: ctx => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(1)}%`
                    }
                }
            }
        }
    });

    // ── Top Endpoints ──
    const epCtx = document.getElementById('endpointsChart').getContext('2d');
    endpointsChart = new Chart(epCtx, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'الوقت الكلي (ms)',
                data: [],
                backgroundColor: 'rgba(94,129,172,0.75)',
                borderColor: '#5e81ac',
                borderWidth: 1,
                borderRadius: 6
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 400 },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: { callback: v => v >= 1000 ? (v / 1000).toFixed(1) + 's' : v + 'ms' },
                    grid: { color: 'rgba(0,0,0,0.05)' }
                },
                y: {
                    grid: { display: false },
                    ticks: {
                        font: { size: 10 },
                        callback: function (val) {
                            const label = this.getLabelForValue(val);
                            return label.length > 25 ? label.substring(0, 25) + '…' : label;
                        }
                    }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.8)', padding: 10, cornerRadius: 8,
                    callbacks: {
                        label: ctx => {
                            const ms = ctx.parsed.x;
                            return ms >= 1000 ? (ms / 1000).toFixed(2) + 's' : ms.toFixed(0) + 'ms';
                        }
                    }
                }
            }
        }
    });

    // ── Status Distribution ──
    const stCtx = document.getElementById('statusChart').getContext('2d');
    statusChart = new Chart(stCtx, {
        type: 'doughnut',
        data: {
            labels: ['2xx نجاح', '3xx تحويل', '4xx عميل', '5xx سيرفر'],
            datasets: [{
                data: [0, 0, 0, 0],
                backgroundColor: [
                    'rgba(76,175,80,0.85)',
                    'rgba(94,129,172,0.85)',
                    'rgba(212,169,75,0.85)',
                    'rgba(191,97,106,0.85)'
                ],
                borderColor: 'white',
                borderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            animation: { duration: 400 },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { usePointStyle: true, pointStyle: 'circle', padding: 10, font: { size: 11 } }
                },
                tooltip: {
                    backgroundColor: 'rgba(0,0,0,0.8)', padding: 10, cornerRadius: 8,
                    callbacks: {
                        label: ctx => {
                            const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                            const pct = total > 0 ? ((ctx.parsed / total) * 100).toFixed(1) : 0;
                            return `${ctx.label}: ${ctx.parsed} (${pct}%)`;
                        }
                    }
                }
            }
        }
    });
}

/* ═══ Adaptive timers ═══ */
function startAutoRefresh() {
    stopAutoRefresh();
    restartFastTimer(currentFastInterval);
    slowTimer = setInterval(loadEndpoints, SLOW_INTERVAL);
    if (recentExpanded) startRecentTimer();
}

function stopAutoRefresh() {
    if (fastTimer) { clearInterval(fastTimer); fastTimer = null; }
    if (slowTimer) { clearInterval(slowTimer); slowTimer = null; }
    if (recentTimer) { clearInterval(recentTimer); recentTimer = null; }
}

function restartFastTimer(interval) {
    if (fastTimer) clearInterval(fastTimer);
    currentFastInterval = interval;
    fastTimer = setInterval(loadFast, interval);
}

function toggleAutoRefresh() {
    autoRefreshOn = !autoRefreshOn;
    const btn = document.getElementById('autoRefreshBtn');
    const text = document.getElementById('autoRefreshText');

    if (autoRefreshOn) {
        btn.classList.add('active');
        text.textContent = 'تحديث تلقائي';
        if (!document.hidden) startAutoRefresh();
        updateLiveIndicator(true);
    } else {
        btn.classList.remove('active');
        text.textContent = 'متوقف';
        stopAutoRefresh();
        updateLiveIndicator(false);
    }
}

function updateLiveIndicator(state) {
    const ind = document.getElementById('liveIndicator');
    if (!ind) return;
    if (state === false) {
        ind.style.opacity = '0.4';
        ind.title = 'متوقف';
    } else if (state === 'idle') {
        ind.style.opacity = '0.7';
        ind.title = 'وضع خامل — تحديث كل 10 ثواني';
    } else {
        ind.style.opacity = '1';
        ind.title = 'مباشر — تحديث كل 3 ثواني';
    }
}

/* ═══ Loaders ═══ */
async function loadAll() {
    const tasks = [loadFast(), loadEndpoints()];
    if (recentExpanded) tasks.push(loadRecent());
    await Promise.allSettled(tasks);
}

async function loadFast() {
    if (document.hidden) return; // safety net
    try {
        const d = await App.fetch(`${MONITOR_API}/fast`);
        applyOverview(d.overview);
        applyDbPool(d.dbPool);
    } catch (e) {
        console.error('[Monitoring] fast failed:', e);
    }
}

function applyOverview(d) {
    document.getElementById('cpuValue').textContent = d.cpu.processPercent + '%';
    const cpuBar = document.getElementById('cpuBar');
    cpuBar.style.width = Math.min(100, d.cpu.systemPercent) + '%';
    cpuBar.className = 'mini-bar-fill' + barClass(d.cpu.systemPercent);

    document.getElementById('memValue').textContent = d.memory.heapPercent + '%';
    const memBar = document.getElementById('memBar');
    memBar.style.width = Math.min(100, d.memory.heapPercent) + '%';
    memBar.className = 'mini-bar-fill' + barClass(d.memory.heapPercent);

    document.getElementById('threadsValue').textContent = d.threads.live;
    document.getElementById('threadsSub').textContent = `Peak: ${d.threads.peak}`;
    document.getElementById('uptimeValue').textContent = d.uptime.human;

    document.getElementById('requestsValue').textContent =
        (d.http.totalRequests || 0).toLocaleString('en-EG');
    document.getElementById('requestsSub').textContent =
        `متوسط: ${d.http.avgDurationMs}ms`;

    document.getElementById('errorsValue').textContent =
        (d.http.totalErrors || 0).toLocaleString('en-EG');
    document.getElementById('errorsSub').textContent =
        `${d.http.errorRate}% من الطلبات`;

    const label = new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    });

    historyLabels.push(label);
    cpuHistory.push(d.cpu.systemPercent);
    memHistory.push(d.memory.heapPercent);

    if (historyLabels.length > MAX_POINTS) {
        historyLabels.shift();
        cpuHistory.shift();
        memHistory.shift();
    }

    liveChart.update('none');
}

function barClass(pct) {
    if (pct > 85) return ' danger';
    if (pct > 70) return ' warning';
    return '';
}

function applyDbPool(d) {
    document.getElementById('dbActive').textContent = d.active ?? 0;
    document.getElementById('dbIdle').textContent = d.idle ?? 0;
    document.getElementById('dbPending').textContent = d.pending ?? 0;
    document.getElementById('dbMax').textContent = d.max ?? 0;
    document.getElementById('dbTimeout').textContent = d.timeoutCount ?? 0;
}

async function loadEndpoints() {
    if (document.hidden) return;
    try {
        // limit=20 بدل 50 → payload أصغر ~60%
        const list = await App.fetch(`${MONITOR_API}/endpoints?limit=20`);

        const byUri = {};
        const statusGroups = { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 };

        list.forEach(e => {
            const key = `${e.method} ${e.uri}`;
            if (!byUri[key]) byUri[key] = { totalMs: 0, count: 0 };
            byUri[key].totalMs += e.totalMs || 0;
            byUri[key].count += e.count || 0;

            const prefix = (e.status || '0').charAt(0) + 'xx';
            if (statusGroups[prefix] !== undefined) {
                statusGroups[prefix] += e.count || 0;
            }
        });

        const sorted = Object.entries(byUri)
            .sort((a, b) => b[1].totalMs - a[1].totalMs)
            .slice(0, 10);

        endpointsChart.data.labels = sorted.map(([k]) => k);
        endpointsChart.data.datasets[0].data = sorted.map(([, v]) => v.totalMs);
        endpointsChart.update('none');

        statusChart.data.datasets[0].data = [
            statusGroups['2xx'],
            statusGroups['3xx'],
            statusGroups['4xx'],
            statusGroups['5xx']
        ];
        statusChart.update('none');
    } catch (e) {
        console.error('[Monitoring] endpoints failed:', e);
    }
}

async function loadRecent() {
    if (document.hidden) return;
    const container = document.getElementById('recentList');
    try {
        const list = await App.fetch(`${MONITOR_API}/recent?limit=20`);

        if (!list || list.length === 0) {
            container.innerHTML = '<div class="empty-state">لا توجد طلبات</div>';
            return;
        }

        container.innerHTML = list.map(r => {
            const statusCls = r.status < 300 ? 'success'
                            : r.status < 400 ? 'warning' : 'error';
            const statusBadge = r.status < 300 ? 's2xx'
                              : r.status < 400 ? 's3xx'
                              : r.status < 500 ? 's4xx' : 's5xx';
            const durCls = r.durationMs < 200 ? 'fast'
                         : r.durationMs < 1000 ? 'medium' : 'slow';

            return `
                <div class="recent-item ${statusCls}">
                    <span class="recent-time">${escapeHtml(formatTime(r.timestamp))}</span>
                    <span class="recent-method ${escapeHtml(r.method)}">${escapeHtml(r.method)}</span>
                    <span class="recent-uri" title="${escapeHtml(r.uri)}">${escapeHtml(r.uri)}</span>
                    <span class="recent-status ${statusBadge}">${r.status}</span>
                    <span class="recent-duration ${durCls}">${r.durationMs}ms</span>
                </div>
            `;
        }).join('');
    } catch (e) {
        console.error('[Monitoring] recent failed:', e);
        container.innerHTML = '<div class="empty-state">فشل التحميل</div>';
    }
}

function startRecentTimer() {
    if (recentTimer) return;
    loadRecent();
    recentTimer = setInterval(loadRecent, SLOW_INTERVAL);
}

function stopRecentTimer() {
    if (recentTimer) { clearInterval(recentTimer); recentTimer = null; }
}

function toggleRecent() {
    const content = document.getElementById('recentContent');
    const btn = document.getElementById('recentToggle');
    const text = document.getElementById('recentToggleText');

    recentExpanded = content.classList.toggle('open');
    btn.classList.toggle('open', recentExpanded);
    text.textContent = recentExpanded ? 'إخفاء' : 'عرض';

    if (recentExpanded) {
        startRecentTimer();
    } else {
        stopRecentTimer();
    }
}

/* ═══ Helpers ═══ */
function formatTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleTimeString('ar-EG', {
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
}