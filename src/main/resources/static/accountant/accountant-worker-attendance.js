/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;

function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtInt(v) { return v === null || v === undefined ? 0 : Number(v).toLocaleString('en-EG'); }
function fmtDate(str) {
    if (!str) return '—';
    const d = new Date(str + 'T00:00:00');
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' });
}
function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

const staffTypeMap = {
    'ADMIN': 'اداري', 'ACCOUNTANT': 'محاسب', 'RECEPTIONIST': 'استقبال',
    'STOREKEEPER': 'أمين مخزن', 'OPERATIONS_NURSE': 'ممرض عمليات',
    'OPERATIONS_CLEANER': 'عامل عمليات', 'WARD_NURSE': 'ممرض داخلي',
    'WARD_CLEANER': 'عامل داخلي'
};
const staffTypeLabel = t => staffTypeMap[t] || t || '—';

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

function shiftBadge(type) {
    if (type === 'MORNING') return '<span class="badge badge-morning"><i class="fas fa-sun"></i> صباحي</span>';
    if (type === 'MID') return '<span class="badge badge-mid"><i class="fas fa-cloud-sun"></i> وضي</span>';
    if (type === 'NIGHT') return '<span class="badge badge-night"><i class="fas fa-moon"></i> مسائي</span>';
    return '<span class="badge">—</span>';
}

/* ═══ Read staffId from URL ═══ */
const params = new URLSearchParams(window.location.search);
const staffId = params.get('staffId');

if (!staffId || isNaN(parseInt(staffId))) {
    Swal.fire({
        icon: 'error',
        title: 'خطأ',
        text: 'لم يتم تحديد موظف',
        confirmButtonText: 'العودة'
    }).then(() => window.location.href = 'accountant-workers.html');
}

/* ═══ State ═══ */
let currentSalary = null;
let selectedShiftType = null;

/* ═══ Init Dates ═══ */
(function initDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('dateFrom').value = toLocalISO(firstDay);
    document.getElementById('dateTo').value = toLocalISO(today);
    document.getElementById('attendanceDate').value = toLocalISO(today);
    document.getElementById('attendanceDate').max = toLocalISO(today);
})();

/* ═══ Load Staff Info ═══ */
async function loadStaffInfo() {
    try {
        const staff = await App.fetch(`/api/accountant/staff/${staffId}`);

        document.title = `حضور ${staff.staffFullName} | مركز الفيروز`;
        document.getElementById('pageTitle').innerHTML =
            `<i class="fas fa-clock"></i> حضور: ${escapeHtml(staff.staffFullName)}`;

        const isActive = staff.isActive !== false;
        const avatarEl = document.getElementById('profileAvatar');
        avatarEl.className = 'profile-avatar ' + (isActive ? avatarClass(staff.staffType) : 'inactive');
        avatarEl.innerHTML = `<i class="fas ${avatarIcon(staff.staffType)}"></i>`;

        document.getElementById('profileName').textContent = staff.staffFullName;
        document.getElementById('profileMeta').innerHTML = `
            <span><i class="fas fa-hashtag"></i> ${staff.staffId}</span>
            <span><i class="fas fa-phone"></i> ${escapeHtml(staff.staffPhone) || '—'}</span>
            <span><i class="fas fa-calendar"></i> ${staff.staffDateOfBirth || '—'}</span>
        `;
        document.getElementById('profileBadges').innerHTML = `
            <span class="badge badge-info">${staffTypeLabel(staff.staffType)}</span>
            ${isActive
                ? '<span class="badge badge-success"><i class="fas fa-check" style="font-size:0.6rem;margin-left:0.2rem;"></i> نشط</span>'
                : '<span class="badge badge-danger"><i class="fas fa-times" style="font-size:0.6rem;margin-left:0.2rem;"></i> غير نشط</span>'}
        `;
    } catch (err) {
        document.getElementById('profileName').textContent = 'فشل تحميل البيانات';
    }
}

/* ═══ Load Salary ═══ */
async function loadSalary() {
    try {
        const salary = await App.fetch(`/api/accountant/staff/${staffId}/salary/current`);
        currentSalary = salary;
        if (!salary) {
            document.getElementById('salaryCard').style.display = 'none';
            return;
        }

        document.getElementById('salaryCard').style.display = 'block';
        document.getElementById('salaryGrid').innerHTML = `
            <div class="salary-item">
                <span class="label"><i class="fas fa-sun" style="color:#d4a94b;"></i> شيفت صباحي</span>
                <span class="value">${fmtMoney(salary.shiftMorningSalary)} ج.م</span>
            </div>
            <div class="salary-item">
                <span class="label"><i class="fas fa-cloud-sun" style="color:#81a1c1;"></i> شيفت وضي</span>
                <span class="value">${fmtMoney(salary.shiftMidSalary)} ج.م</span>
            </div>
            <div class="salary-item">
                <span class="label"><i class="fas fa-moon" style="color:#b48ead;"></i> شيفت مسائي</span>
                <span class="value">${fmtMoney(salary.shiftNightSalary)} ج.م</span>
            </div>
            <div class="salary-item">
                <span class="label">ساري من</span>
                <span class="value" style="font-size:0.95rem;">${salary.effectiveDate || '—'}</span>
            </div>
        `;
    } catch (e) {
        currentSalary = null;
    }
}

/* ═══ Load Attendance ═══ */
async function loadAttendance(page = 0) {
    const from = document.getElementById('dateFrom').value;
    const to = document.getElementById('dateTo').value;

    const tbody = document.getElementById('attendanceTableBody');
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const qp = new URLSearchParams();
        if (from) qp.append('from', from);
        if (to) qp.append('to', to);
        qp.append('page', page);
        qp.append('size', 30);

        const data = await App.fetch(`/api/accountant/staff/${staffId}/attendance?${qp.toString()}`);
        renderTable(data);
        renderPagination(data);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
    }
}

function renderTable(data) {
    const tbody = document.getElementById('attendanceTableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-state">
            <i class="fas fa-inbox"></i>
            <div>لا يوجد سجل حضور في هذه الفترة</div>
        </td></tr>`;
        return;
    }

    tbody.innerHTML = content.map((a, i) => `
        <tr>
            <td>${(data.number * data.size) + i + 1}</td>
            <td>${fmtDate(a.attendanceDate)}</td>
            <td>${shiftBadge(a.shiftType)}</td>
            <td><span class="money">${fmtMoney(a.shiftPrice)}</span></td>
            <td>${escapeHtml(a.notes) || '—'}</td>
            <td>
                <button class="btn-delete" data-id="${a.attendanceId}" title="حذف">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => confirmDelete(parseInt(btn.dataset.id)));
    });
}

function renderPagination(data) {
    const bar = document.getElementById('pagination');
    const totalPages = data?.totalPages || 0;
    const currentPage = data?.number || 0;
    const totalElements = data?.totalElements || 0;

    if (totalPages <= 1) {
        bar.innerHTML = totalElements > 0
            ? `<span class="page-info">إجمالي ${fmtInt(totalElements)} سجل</span>` : '';
        return;
    }

    bar.innerHTML = `
        <button ${currentPage === 0 ? 'disabled' : ''} onclick="loadAttendance(${currentPage - 1})">
            <i class="fas fa-angle-right"></i> السابق
        </button>
        <span class="page-info">صفحة ${currentPage + 1} من ${totalPages} (${fmtInt(totalElements)} سجل)</span>
        <button ${currentPage >= totalPages - 1 ? 'disabled' : ''} onclick="loadAttendance(${currentPage + 1})">
            التالي <i class="fas fa-angle-left"></i>
        </button>
    `;
}

/* ═══ Load Summary ═══ */
async function loadSummary() {
    const from = document.getElementById('dateFrom').value;
    const to = document.getElementById('dateTo').value;

    try {
        const qp = new URLSearchParams();
        if (from) qp.append('from', from);
        if (to) qp.append('to', to);

        const summary = await App.fetch(`/api/accountant/staff/${staffId}/attendance/summary?${qp.toString()}`);

        document.getElementById('statDays').textContent = fmtInt(summary.totalDays);
        document.getElementById('statEarnings').textContent = fmtMoney(summary.totalEarnings);
        document.getElementById('statShifts').textContent = fmtInt(summary.totalShifts);

        const avg = summary.totalDays > 0
            ? (summary.totalEarnings / summary.totalDays).toFixed(2)
            : '0.00';
        document.getElementById('statAvg').textContent = avg;
    } catch (e) {
        ['statDays', 'statEarnings', 'statShifts', 'statAvg'].forEach(id =>
            document.getElementById(id).textContent = '0');
    }
}

/* ═══ Modal ═══ */
const modalOverlay = document.getElementById('modalOverlay');
const attendanceForm = document.getElementById('attendanceForm');
const shiftTypeInput = document.getElementById('shiftType');
const shiftPriceInput = document.getElementById('shiftPrice');
const attendanceDateInput = document.getElementById('attendanceDate');

/* ✨ helper: تحديث حقل السعر */
function setShiftPriceDisplay(text, price, state) {
    shiftPriceInput.textContent = text;
    shiftPriceInput.dataset.price = price !== null && price !== undefined ? String(price) : '';
    shiftPriceInput.classList.remove('error', 'has-value');
    if (state === 'error') shiftPriceInput.classList.add('error');
    else if (state === 'value') shiftPriceInput.classList.add('has-value');
}

document.getElementById('addAttendanceBtn').addEventListener('click', () => {
    selectedShiftType = null;
    shiftTypeInput.value = '';
    setShiftPriceDisplay('— اختر نوع الشيفت —', null, null);
    document.getElementById('attendanceNotes').value = '';
    attendanceDateInput.value = toLocalISO(new Date());

    document.querySelectorAll('.shift-option').forEach(btn => btn.classList.remove('active'));

    if (!currentSalary) {
        Swal.fire({
            icon: 'warning',
            title: 'لا يوجد راتب ساري',
            html: 'الموظف ليس لديه راتب ساري حاليًا.<br>يجب إضافة راتب من <b>لوحة الأدمن</b> قبل تسجيل الحضور.',
            confirmButtonText: 'حسناً'
        });
        return;
    }

    modalOverlay.classList.add('active');
});

document.getElementById('modalClose').addEventListener('click', () => modalOverlay.classList.remove('active'));
modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) modalOverlay.classList.remove('active');
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') modalOverlay.classList.remove('active');
});

document.querySelectorAll('.shift-option').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.shift-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedShiftType = btn.dataset.shift;
        shiftTypeInput.value = selectedShiftType;
        updatePricePreview();
    });
});

attendanceDateInput.addEventListener('change', updatePricePreview);

async function updatePricePreview() {
    const date = attendanceDateInput.value;
    const shift = selectedShiftType;

    if (!date || !shift) {
        setShiftPriceDisplay('— اختر الشيفت والتاريخ —', null, null);
        return;
    }

    try {
        const salary = await App.fetch(`/api/accountant/staff/${staffId}/salary/at?date=${date}`);

        if (!salary) {
            setShiftPriceDisplay('⚠️ لا يوجد راتب ساري في هذا التاريخ', null, 'error');
            return;
        }

        let price = 0;
        if (shift === 'MORNING') price = salary.shiftMorningSalary;
        else if (shift === 'MID') price = salary.shiftMidSalary;
        else if (shift === 'NIGHT') price = salary.shiftNightSalary;

        setShiftPriceDisplay(`${fmtMoney(price)} ج.م`, price, 'value');
    } catch (e) {
        setShiftPriceDisplay('⚠️ لا يوجد راتب ساري في هذا التاريخ', null, 'error');
    }
}

attendanceForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!selectedShiftType) {
        App.warning('اختر نوع الشيفت أولاً');
        return;
    }

    const priceVal = shiftPriceInput.dataset.price;
    if (!priceVal || shiftPriceInput.classList.contains('error')) {
        App.error('لا يوجد راتب ساري في هذا التاريخ');
        return;
    }

    const payload = {
        attendanceDate: attendanceDateInput.value,
        shiftType: selectedShiftType,
        notes: document.getElementById('attendanceNotes').value.trim() || null
    };

    const submitBtn = document.getElementById('submitBtn');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch(`/api/accountant/staff/${staffId}/attendance`, {
            method: 'POST',
            body: JSON.stringify(payload)
        });

        modalOverlay.classList.remove('active');
        App.success('تم تسجيل الحضور بنجاح');

        loadAttendance(0);
        loadSummary();
    } catch (err) {
        App.error(err.message || 'فشل تسجيل الحضور');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

/* ═══ Delete ═══ */
async function confirmDelete(attendanceId) {
    const ok = await App.confirm({
        title: 'حذف سجل الحضور؟',
        text: 'لن يمكنك التراجع عن هذا الإجراء.',
        confirmText: 'نعم، احذف',
        danger: true
    });

    if (!ok) return;

    try {
        await App.fetch(`/api/accountant/staff/attendance/${attendanceId}`, { method: 'DELETE' });
        App.success('تم حذف السجل بنجاح');
        loadAttendance(0);
        loadSummary();
    } catch (e) {
        App.error(e.message || 'فشل الحذف');
    }
}

/* ═══ Events ═══ */
document.getElementById('applyFilter').addEventListener('click', () => {
    loadAttendance(0);
    loadSummary();
});
document.getElementById('resetFilter').addEventListener('click', () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('dateFrom').value = toLocalISO(firstDay);
    document.getElementById('dateTo').value = toLocalISO(today);
    loadAttendance(0);
    loadSummary();
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
loadStaffInfo();
loadSalary();
loadAttendance(0);
loadSummary();