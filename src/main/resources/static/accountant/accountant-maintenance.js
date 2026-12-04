/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-MAINTENANCE.JS v2
   — Tooltips + Empty States + Smart Numbers
   ═══════════════════════════════════════════════════════════════ */

/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;
function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtAcctMoney(v) {
    return (App.accountantUI && App.accountantUI.isEnabled('smartNumbers'))
        ? App.accountantUI.fmtSmart(v)
        : fmtMoney(v);
}
function fmtInt(v) { return v === null || v === undefined ? 0 : Number(v).toLocaleString('en-EG'); }
function addLabelTip(elementId, text) {
    if (!App.accountantUI || !App.accountantUI.isEnabled('tooltips')) return;
    const el = document.getElementById(elementId);
    if (!el) return;
    const label = el.closest('.stat-card')?.querySelector('.stat-label')
              || el.closest('.stat-info')?.querySelector('.stat-label');
    if (!label || label.querySelector('.tip-icon')) return;
    label.insertAdjacentHTML('beforeend', App.accountantUI.tipIcon(text));
}
function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
function fmtDate(str) {
    if (!str) return '—';
    const d = new Date(str + 'T00:00:00');
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' });
}

const roomClassMap = {
    'OPERATION': { label: 'عمليات', cls: 'badge-op' },
    'INTERNAL_STANDARD': { label: 'داخلي عادية', cls: 'badge-std' },
    'INTERNAL_VIP': { label: 'داخلي VIP', cls: 'badge-vip' }
};

/* ═══ State ═══ */
let currentPage = 0;
let roomsCache = [];
let typesCache = [];
let recordsCache = [];

/* ═══ Quick Ranges ═══ */
function quickRange(type, evt) {
    const today = new Date();
    let from, to;

    if (type === 'today') { from = to = toLocalISO(today); }
    else if (type === 'week') {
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

    document.getElementById('dateFrom').value = from;
    document.getElementById('dateTo').value = to;

    document.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    if (evt && evt.target) evt.target.classList.add('active');

    loadList(0);
}

/* ═══ Load Rooms ═══ */
async function loadRooms() {
    try {
        roomsCache = await App.fetch('/api/accountant/maintenance/rooms');
        const filterSel = document.getElementById('filterRoom');
        const formSel = document.getElementById('fRoom');

        const optionsHtml = roomsCache.map(r => {
            const cls = roomClassMap[r.roomClass]?.label || r.roomClass || '';
            return `<option value="${r.roomId}">${escapeHtml(r.roomNumber)}${cls ? ' - ' + cls : ''}</option>`;
        }).join('');

        filterSel.innerHTML = '<option value="">كل الغرف</option>' + optionsHtml;
        formSel.innerHTML = '<option value="">— صيانة عامة (بدون غرفة) —</option>' + optionsHtml;
    } catch (err) {
        App.error('فشل تحميل قائمة الغرف: ' + err.message);
    }
}

/* ═══ Load Types ═══ */
async function loadTypes() {
    try {
        typesCache = await App.fetch('/api/accountant/maintenance/types?onlyActive=true') || [];

        const sel = document.getElementById('fType');
        const current = sel.value;
        sel.innerHTML = '<option value="">اختر النوع...</option>' +
            typesCache.map(t => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('');
        if (current) sel.value = current;

        const filterSel = document.getElementById('filterType');
        const filterCurrent = filterSel.value;
        filterSel.innerHTML = '<option value="">كل الأنواع</option>' +
            typesCache.map(t => `<option value="${escapeHtml(t.name)}">${escapeHtml(t.name)}</option>`).join('');
        if (filterCurrent) filterSel.value = filterCurrent;
    } catch (e) {
        typesCache = [];
    }
}

/* ═══ Load List ═══ */
async function loadList(page = 0) {
    currentPage = page;
    const from = document.getElementById('dateFrom').value;
    const to = document.getElementById('dateTo').value;
    const type = document.getElementById('filterType').value;
    const roomId = document.getElementById('filterRoom').value;

    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const sParams = new URLSearchParams();
        if (from) sParams.append('from', from);
        if (to) sParams.append('to', to);

        const summary = await App.fetch('/api/accountant/maintenance/summary?' + sParams.toString());

        document.getElementById('statTotalCost').innerHTML = fmtAcctMoney(summary.totalCost);
        document.getElementById('statTotalCount').textContent = fmtInt(summary.totalCount);
        document.getElementById('statMonthCost').innerHTML = fmtAcctMoney(summary.thisMonthCost);
        document.getElementById('statMonthCount').textContent = fmtInt(summary.thisMonthCount);

        addLabelTip('statTotalCost', 'إجمالي تكلفة الصيانات في الفترة المحددة');
        addLabelTip('statTotalCount', 'عدد سجلات الصيانة في الفترة');
        addLabelTip('statMonthCost', 'تكلفة الصيانات في الشهر المختار');
        addLabelTip('statMonthCount', 'عدد سجلات صيانة الشهر المختار');

        const params = new URLSearchParams();
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        if (type) params.append('type', type);
        if (roomId) params.append('roomId', roomId);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch('/api/accountant/maintenance?' + params.toString());
        recordsCache = data?.content || [];
        renderTable(data);
        renderPagination(data);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="7" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('pagination').innerHTML = '';
    }
}

function renderTable(data) {
    const tbody = document.getElementById('tableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7">${
            App.accountantUI.emptyState({
                icon: 'fa-tools',
                title: 'لا توجد سجلات صيانة',
                subtitle: 'في الفترة المحددة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'غيّر فلتر النوع أو الغرفة',
                    'السجلات المحذوفة لا تظهر هنا'
                ]
            })
        }</td></tr>`;
        return;
    }

    tbody.innerHTML = content.map(r => {
        let roomCell;
        if (r.roomId && r.roomNumber) {
            const rc = roomClassMap[r.roomClass] || { label: r.roomClass || '', cls: 'badge-room' };
            roomCell = `${escapeHtml(r.roomNumber)}${rc.label ? ` <span class="badge ${rc.cls}">${rc.label}</span>` : ''}`;
        } else {
            roomCell = `<span class="badge badge-general"><i class="fas fa-globe" style="font-size:0.65rem;margin-left:0.2rem;"></i> عام</span>`;
        }

        return `
            <tr>
                <td>#${r.id}</td>
                <td><span class="badge badge-type">${escapeHtml(r.maintenanceTypeName) || '—'}</span></td>
                <td>${fmtDate(r.maintenanceDate)}</td>
                <td>${roomCell}</td>
                <td><span class="money">${fmtMoney(r.price)}</span></td>
                <td>${escapeHtml(r.notes) || '—'}</td>
                <td>
                    <div class="actions-cell">
                        <button class="btn-icon edit" data-id="${r.id}" title="تعديل">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon delete" data-id="${r.id}" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>`;
    }).join('');

    tbody.querySelectorAll('.btn-icon.edit').forEach(b =>
        b.addEventListener('click', () => openEdit(parseInt(b.dataset.id))));
    tbody.querySelectorAll('.btn-icon.delete').forEach(b =>
        b.addEventListener('click', () => confirmDelete(parseInt(b.dataset.id))));
}

function renderPagination(data) {
    const bar = document.getElementById('pagination');
    const totalPages = data?.totalPages || 0;
    const currentPg = data?.number || 0;
    const totalElements = data?.totalElements || 0;

    if (totalPages <= 1) {
        bar.innerHTML = totalElements > 0
            ? `<span class="page-info">إجمالي ${fmtInt(totalElements)} سجل</span>` : '';
        return;
    }

    bar.innerHTML = `
        <button ${currentPg === 0 ? 'disabled' : ''} onclick="loadList(${currentPg - 1})">
            <i class="fas fa-angle-right"></i> السابق
        </button>
        <span class="page-info">صفحة ${currentPg + 1} من ${totalPages} (${fmtInt(totalElements)} سجل)</span>
        <button ${currentPg >= totalPages - 1 ? 'disabled' : ''} onclick="loadList(${currentPg + 1})">
            التالي <i class="fas fa-angle-left"></i>
        </button>
    `;
}

/* ═══ Modal ═══ */
const modalOverlay = document.getElementById('modalOverlay');
const form = document.getElementById('maintenanceForm');
const fType = document.getElementById('fType');
const fDate = document.getElementById('fDate');
const fPrice = document.getElementById('fPrice');
const fRoom = document.getElementById('fRoom');
const fNotes = document.getElementById('fNotes');
const recordIdInput = document.getElementById('recordId');
const modalTitle = document.getElementById('modalTitle');

function openAdd() {
    recordIdInput.value = '';
    modalTitle.textContent = 'إضافة صيانة';
    form.reset();
    fDate.value = toLocalISO(new Date());
    fDate.max = toLocalISO(new Date());
    modalOverlay.classList.add('active');
    setTimeout(() => fType.focus(), 200);
}

function openEdit(id) {
    const record = recordsCache.find(r => r.id === id);
    if (!record) { App.error('السجل غير موجود'); return; }
    recordIdInput.value = record.id;
    modalTitle.textContent = 'تعديل صيانة';
    fType.value = record.maintenanceTypeId ?? '';
    fDate.value = record.maintenanceDate || '';
    fDate.max = toLocalISO(new Date());
    fPrice.value = record.price ?? '';
    fRoom.value = record.roomId ?? '';
    fNotes.value = record.notes || '';
    modalOverlay.classList.add('active');
}

function closeModal() {
    modalOverlay.classList.remove('active');
}

document.getElementById('addBtn').addEventListener('click', openAdd);
document.getElementById('modalClose').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        closeModal();
        closeTypesManager();
    }
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const maintenanceTypeId = fType.value ? parseInt(fType.value) : null;
    const date = fDate.value;
    const price = parseFloat(fPrice.value);
    const roomId = fRoom.value ? parseInt(fRoom.value) : null;
    const notes = fNotes.value.trim() || null;

    if (!maintenanceTypeId) { App.warning('اختر نوع الصيانة'); fType.focus(); return; }
    if (!date) { App.warning('أدخل التاريخ'); fDate.focus(); return; }
    if (isNaN(price) || price < 0) { App.warning('أدخل سعراً صحيحاً'); fPrice.focus(); return; }

    const payload = {
        maintenanceTypeId,
        maintenanceDate: date,
        price,
        roomId,
        notes
    };

    const id = recordIdInput.value;
    const isEdit = !!id;
    const submitBtn = document.getElementById('submitBtn');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch(
            isEdit ? `/api/accountant/maintenance/${id}` : '/api/accountant/maintenance',
            {
                method: isEdit ? 'PUT' : 'POST',
                body: JSON.stringify(payload)
            }
        );
        closeModal();
        App.success(isEdit ? 'تم تحديث الصيانة بنجاح' : 'تم تسجيل الصيانة بنجاح');
        loadList(currentPage);
    } catch (err) {
        App.error(err.message || 'فشل حفظ السجل');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

/* ═══ Delete ═══ */
async function confirmDelete(id) {
    const confirmed = await App.confirm({
        title: 'حذف سجل الصيانة؟',
        text: 'لن يمكنك التراجع عن هذا الإجراء.',
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!confirmed) return;

    try {
        await App.fetch(`/api/accountant/maintenance/${id}`, { method: 'DELETE' });
        App.success('تم حذف السجل بنجاح');
        loadList(currentPage);
    } catch (err) {
        App.error(err.message || 'فشل الحذف');
    }
}

/* ═══ Types Manager ═══ */
const typesModalOverlay = document.getElementById('typesModalOverlay');
const typesList = document.getElementById('typesList');
const addTypeForm = document.getElementById('addTypeForm');
const newTypeName = document.getElementById('newTypeName');

document.getElementById('manageTypesBtn').addEventListener('click', openTypesManager);
document.getElementById('quickAddTypeBtn').addEventListener('click', () => {
    openTypesManager();
});
document.getElementById('typesModalClose').addEventListener('click', closeTypesManager);
typesModalOverlay.addEventListener('click', e => {
    if (e.target === typesModalOverlay) closeTypesManager();
});

function openTypesManager() {
    typesModalOverlay.classList.add('active');
    renderTypesList();
    setTimeout(() => newTypeName.focus(), 200);
}

function closeTypesManager() {
    typesModalOverlay.classList.remove('active');
    newTypeName.value = '';
}

async function renderTypesList() {
    typesList.innerHTML = '<div style="text-align:center;padding:1rem;color:var(--text-muted);"><i class="fas fa-spinner fa-spin"></i></div>';

    try {
        const allTypes = await App.fetch('/api/accountant/maintenance/types?onlyActive=false');

        if (!allTypes || allTypes.length === 0) {
            typesList.innerHTML = App.accountantUI.emptyState({
                icon: 'fa-tags',
                title: 'لا توجد أنواع صيانة',
                subtitle: 'أضف نوع من الحقل فوق'
            });
            return;
        }

        typesList.innerHTML = allTypes.map(t => `
            <div class="type-item">
                <span class="type-name">
                    ${escapeHtml(t.name)}
                    ${!t.isActive ? '<span class="badge badge-muted" style="margin-right:0.5rem;">معطّل</span>' : ''}
                </span>
                <button class="btn-icon delete" data-id="${t.id}" data-name="${escapeHtml(t.name)}" title="حذف">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        `).join('');

        typesList.querySelectorAll('.btn-icon.delete').forEach(btn => {
            btn.addEventListener('click', () =>
                deleteType(parseInt(btn.dataset.id), btn.dataset.name));
        });
    } catch (err) {
        typesList.innerHTML = `<div style="color:var(--danger);text-align:center;padding:1rem;">${escapeHtml(err.message)}</div>`;
    }
}

addTypeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = newTypeName.value.trim();
    if (!name) return;

    const btn = addTypeForm.querySelector('button[type="submit"]');
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';

    try {
        await App.fetch('/api/accountant/maintenance/types', {
            method: 'POST',
            body: JSON.stringify({ name })
        });
        newTypeName.value = '';
        App.success('تم إضافة النوع بنجاح');
        await loadTypes();
        await renderTypesList();
    } catch (err) {
        App.error(err.message || 'فشل إضافة النوع');
    } finally {
        btn.disabled = false;
        btn.innerHTML = original;
    }
});

async function deleteType(id, name) {
    const confirmed = await App.confirm({
        title: 'حذف نوع الصيانة؟',
        text: `"${name}" — لو النوع مستخدم في سجلات، مش هيتحذف.`,
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!confirmed) return;

    try {
        await App.fetch(`/api/accountant/maintenance/types/${id}`, { method: 'DELETE' });
        App.success('تم حذف النوع بنجاح');
        await loadTypes();
        await renderTypesList();
    } catch (err) {
        App.error(err.message || 'فشل الحذف');
    }
}

/* ═══ Filter Events ═══ */
document.getElementById('applyFilterBtn').addEventListener('click', () => loadList(0));
document.getElementById('resetBtn').addEventListener('click', () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('dateFrom').value = toLocalISO(firstDay);
    document.getElementById('dateTo').value = toLocalISO(today);
    document.getElementById('filterType').value = '';
    document.getElementById('filterRoom').value = '';
    document.querySelectorAll('.quick-range-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.quick-range-btn[data-range="month"]').classList.add('active');
    loadList(0);
});

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init Dates ═══ */
(function initDates() {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    document.getElementById('dateFrom').value = toLocalISO(firstDay);
    document.getElementById('dateTo').value = toLocalISO(today);
})();

/* ═══ Init ═══ */
(async function init() {
    await loadRooms();
    await loadTypes();
    loadList(0);
})();