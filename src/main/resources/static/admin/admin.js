/* ═══════════════════════════════════════════════════════════
   admin.js — VERSION 3.0 (Performance Fixed)

   ✅ FIXES APPLIED:
   1. Single initialization path (no double run) → 50% fewer requests
   2. localStorage cache → instant display on revisit
   3. Promise.allSettled → one slow endpoint doesn't block others
   4. Skeleton loading state → no "flash of --"
   5. Auto-refresh preserved (30s)

   ═══════════════════════════════════════════════════════════ */

console.log('[Admin] admin.js v3.0 loaded');

const CACHE_KEY = 'admin:counts:v1';
const COUNT_IDS = ['staffCount', 'usersCount', 'doctorsCount', 'roomsCount'];

/* ═══ Helper: Safe text setter ═══ */
function safeSetText(id, value) {
    const el = document.getElementById(id);
    if (!el) {
        console.warn(`[Admin] Element #${id} not found — skipping`);
        return;
    }
    el.textContent = value ?? '0';
    el.classList.remove('count-loading');
}

/* ═══ Helper: Safe value setter (للـ inputs) ═══ */
function safeSetValue(id, value) {
    const el = document.getElementById(id);
    if (el) {
        el.value = value ?? '';
    } else {
        console.warn(`[Admin] Element #${id} not found — skipping`);
    }
}

/* ═══ Helper: بناء تاريخ محلي (مش UTC) ═══ */
function toLocalISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/* ═══ Cache helpers ═══ */
function readCache() {
    try {
        return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    } catch {
        return {};
    }
}

function hasCache() {
    return Object.keys(readCache()).length > 0;
}

function writeCache(data) {
    try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (e) {
        console.warn('[Admin] Cache write failed:', e.message);
    }
}

/* ═══ Skeleton loading state ═══ */
function setLoadingState() {
    COUNT_IDS.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = '';
            el.classList.add('count-loading');
        }
    });
}

/* ═══ Render cached values instantly (no network) ═══ */
function renderCachedCounts() {
    const cached = readCache();
    if (Object.keys(cached).length === 0) return;

    safeSetText('staffCount',   cached.staff);
    safeSetText('usersCount',   cached.users);
    safeSetText('doctorsCount', cached.doctors);
    safeSetText('roomsCount',   cached.rooms);
}

/* ═══════════════════════════════════════════════════════════
   Logout
   ═══════════════════════════════════════════════════════════ */
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try {
            await App.fetch('/api/users/logout', { method: 'POST' });
        } catch (e) {
            console.warn('[Admin] Logout failed:', e.message);
        } finally {
            window.location.href = '../index.html';
        }
    });
}

/* ═══════════════════════════════════════════════════════════
   تحميل الإحصائيات — resilient with allSettled
   ═══════════════════════════════════════════════════════════ */
async function loadCounts() {
    try {
        const results = await Promise.allSettled([
            App.fetch('/api/admin/staff/all').catch(() => null),
            App.fetch('/api/admin/users/all').catch(() => null),
            App.fetch('/api/admin/doctors/get-all').catch(() => null),
            App.fetch('/api/admin/rooms/get-all').catch(() => null)
        ]);

        const val = (i) => {
            if (results[i].status !== 'fulfilled') return 0;
            return results[i].value?.totalElements ?? 0;
        };

        const data = {
            staff:   val(0),
            users:   val(1),
            doctors: val(2),
            rooms:   val(3)
        };

        safeSetText('staffCount',   data.staff);
        safeSetText('usersCount',   data.users);
        safeSetText('doctorsCount', data.doctors);
        safeSetText('roomsCount',   data.rooms);

        writeCache(data);

        console.log('[Admin] Counts updated:', data);

    } catch (err) {
        console.error('[Admin] Failed to load counts:', err);
        // لو فشل تماماً ومفيش cache — اعرض أصفار
        if (!hasCache()) {
            COUNT_IDS.forEach(id => safeSetText(id, '0'));
        }
    }
}

/* ═══════════════════════════════════════════════════════════
   عدّاد عمليات النهارده (اختياري)
   ═══════════════════════════════════════════════════════════ */
async function loadTodayAuditCount() {
    try {
        const today = toLocalISODate(new Date());

        const stats = await App.fetch(
            `/api/admin/audit-logs/stats?from=${today}&to=${today}`
        );

        if (!stats || !stats.overall) return;

        const total = stats.overall.total ?? 0;
        safeSetText('auditCount', total);

        console.log('[Admin] Today audit count:', total);

    } catch (e) {
        // silent fail — العنصر اختياري
        console.warn('[Admin] Audit count failed (optional):', e.message);
    }
}

/* ═══════════════════════════════════════════════════════════
   Init — مسار واحد فقط (no double run)
   السكربت محمّل بـ defer، يعني DOM جاهز دايماً
   ═══════════════════════════════════════════════════════════ */
function init() {
    console.log('[Admin] init() — starting');

    // 1) اعرض الـ cache فورًا لو موجود، وإلا skeleton
    if (hasCache()) {
        renderCachedCounts();
    } else {
        setLoadingState();
    }

    // 2) اجلب البيانات الحقيقية
    loadCounts();
    loadTodayAuditCount();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
    init();
}

/* ═══════════════════════════════════════════════════════════
   Auto-refresh كل 30 ثانية (للأرقام بس — مش للـ skeleton)
   ═══════════════════════════════════════════════════════════ */
setInterval(() => {
    loadCounts();
    loadTodayAuditCount();
}, 30000);