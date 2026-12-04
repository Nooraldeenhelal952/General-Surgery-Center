/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;

function fmtMoney(v) {
    if (v === null || v === undefined) return '—';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const staffTypeMap = {
    'ADMIN': 'اداري',
    'ACCOUNTANT': 'محاسب',
    'RECEPTIONIST': 'استقبال',
    'STOREKEEPER': 'أمين مخزن',
    'OPERATIONS_NURSE': 'ممرض عمليات',
    'OPERATIONS_CLEANER': 'عامل عمليات',
    'WARD_NURSE': 'ممرض داخلي',
    'WARD_CLEANER': 'عامل داخلي'
};
const staffTypeLabel = type => staffTypeMap[type] || type || '—';

function avatarClass(type) {
    if (!type) return 'admin';
    if (type.includes('NURSE')) return 'nurse';
    if (type.includes('CLEANER')) return 'cleaner';
    return 'admin';
}

function avatarIcon(type) {
    if (!type) return 'fa-user';
    if (type.includes('NURSE')) return 'fa-user-nurse';
    if (type.includes('CLEANER')) return 'fa-broom';
    if (type === 'ADMIN' || type === 'ACCOUNTANT') return 'fa-user-tie';
    if (type === 'RECEPTIONIST') return 'fa-headset';
    if (type === 'STOREKEEPER') return 'fa-boxes';
    return 'fa-user';
}

/* ═══ State ═══ */
let staffList = [];

/* ═══ Load Staff ═══ */
async function loadStaff() {
    const name = document.getElementById('searchName').value.trim();
    const phone = document.getElementById('searchPhone').value.trim();
    const staffType = document.getElementById('searchType').value;
    const isActive = document.getElementById('searchStatus').value;

    const params = new URLSearchParams();
    if (name) params.append('name', name);
    if (phone) params.append('phone', phone);
    if (staffType) params.append('staffType', staffType);
    if (isActive !== '') params.append('isActive', isActive);

    const grid = document.getElementById('workersGrid');
    grid.innerHTML = `
        <div class="skeleton-card"><div class="skeleton-line" style="width:60%;"></div><div class="skeleton-line" style="width:80%;"></div><div class="skeleton-line" style="width:40%;"></div></div>
        <div class="skeleton-card"><div class="skeleton-line" style="width:60%;"></div><div class="skeleton-line" style="width:80%;"></div><div class="skeleton-line" style="width:40%;"></div></div>
    `;

    try {
        staffList = (await App.fetch('/api/accountant/staff/all?' + params.toString()))?.content || [];
        updateStats(staffList);
        document.getElementById('totalCount').textContent = staffList.length;
        await renderStaff(staffList);
    } catch (err) {
        grid.innerHTML = `<div class="empty-state">
            <i class="fas fa-exclamation-circle" style="color:var(--danger);"></i>
            <div>${escapeHtml(err.message)}</div>
        </div>`;
    }
}

function updateStats(list) {
    const bar = document.getElementById('statsBar');
    if (!list || list.length === 0) { bar.style.display = 'none'; return; }
    bar.style.display = 'flex';
    document.getElementById('statTotal').textContent = list.length;
    document.getElementById('statActive').textContent = list.filter(s => s.isActive).length;
    document.getElementById('statInactive').textContent = list.filter(s => !s.isActive).length;
}

/* ✨ حساب نطاق الراتب — الأوضح من المتوسط */
function formatSalaryRange(salary) {
    if (!salary) return '—';

    const morning = Number(salary.shiftMorningSalary || 0);
    const mid = Number(salary.shiftMidSalary || 0);
    const night = Number(salary.shiftNightSalary || 0);

    const values = [morning, mid, night].filter(v => v > 0);
    if (values.length === 0) return '—';

    const min = Math.min(...values);
    const max = Math.max(...values);

    if (min === max) {
        return `${fmtMoney(min)} ج.م`;
    }

    return `${fmtMoney(min)} - ${fmtMoney(max)} ج.م`;
}

async function renderStaff(list) {
    const grid = document.getElementById('workersGrid');

    if (!list || list.length === 0) {
        grid.innerHTML = `<div class="empty-state">
            <i class="fas fa-user-slash"></i>
            <div>لا يوجد موظفون مطابقون للبحث</div>
        </div>`;
        return;
    }

    /* Fetch salaries in parallel */
    const salaryPromises = list.map(s =>
        App.fetch(`/api/accountant/staff/${s.staffId}/salary/current`).catch(() => null)
    );
    const salaries = await Promise.all(salaryPromises);

    grid.innerHTML = list.map((s, idx) => {
        const salary = salaries[idx];
        const isActive = s.isActive !== false;
        const cardClass = isActive ? '' : 'inactive';
        const avatarCls = isActive ? avatarClass(s.staffType) : 'inactive';

        /* ✨ نطاق الراتب بدل المتوسط */
        const salaryDisplay = formatSalaryRange(salary);

        return `
            <a href="accountant-worker-attendance.html?staffId=${s.staffId}" class="worker-card ${cardClass}">
                <div class="worker-header">
                    <div class="worker-avatar ${avatarCls}">
                        <i class="fas ${avatarIcon(s.staffType)}"></i>
                    </div>
                    <div class="worker-info">
                        <div class="worker-name">${escapeHtml(s.staffFullName)}</div>
                        <div class="worker-id">#${s.staffId}</div>
                    </div>
                </div>

                <div class="worker-badges">
                    <span class="badge badge-type">${staffTypeLabel(s.staffType)}</span>
                    ${isActive
                        ? '<span class="badge badge-active"><i class="fas fa-circle" style="font-size:0.4rem;margin-left:0.2rem;"></i> نشط</span>'
                        : '<span class="badge badge-inactive"><i class="fas fa-circle" style="font-size:0.4rem;margin-left:0.2rem;"></i> غير نشط</span>'}
                </div>

                <div class="worker-details">
                    <div class="row"><i class="fas fa-phone"></i> ${escapeHtml(s.staffPhone) || '—'}</div>
                </div>

                <div class="worker-salary">
                    <span class="label">نطاق الراتب</span>
                    <span class="value">${salaryDisplay}</span>
                </div>

                <div class="worker-arrow">
                    عرض الحضور <i class="fas fa-arrow-left"></i>
                </div>
            </a>
        `;
    }).join('');
}

/* ═══ Events ═══ */
document.getElementById('searchBtn').addEventListener('click', loadStaff);
document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('searchName').value = '';
    document.getElementById('searchPhone').value = '';
    document.getElementById('searchType').value = '';
    document.getElementById('searchStatus').value = '';
    loadStaff();
});

document.querySelectorAll('.search-field input').forEach(inp => {
    inp.addEventListener('keypress', e => { if (e.key === 'Enter') loadStaff(); });
});

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
loadStaff();