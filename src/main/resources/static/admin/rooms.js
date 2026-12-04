/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;

const classMap = {
    'OPERATION': 'عمليات',
    'INTERNAL_STANDARD': 'داخلي عادية',
    'INTERNAL_VIP': 'داخلي VIP'
};
const statusInfoMap = {
    'Available':   { label: 'متاحة', icon: 'fa-check-circle', cls: 'status-available' },
    'Occupied':    { label: 'مشغولة', icon: 'fa-user', cls: 'status-occupied' },
    'Preparing':   { label: 'قيد التجهيز', icon: 'fa-broom', cls: 'status-preparing' },
    'Maintenance': { label: 'تحت الصيانة', icon: 'fa-tools', cls: 'status-maintenance' }
};
const displayClass = c => classMap[c] || c;
const getStatusInfo = s => statusInfoMap[s] || { label: s, icon: 'fa-question', cls: 'status-maintenance' };

/* ═══ State ═══ */
let roomsList = [];
let editingId = null;
let priceSettings = null;
let statusChangeRoomId = null;

/* ═══ Price ═══ */
async function loadPriceSettings() {
    try {
        priceSettings = await App.fetch('/api/admin/room-prices');
    } catch (err) {
        console.error('خطأ في جلب الأسعار:', err);
        priceSettings = null;
    }
}

function getRoomPrice(room) {
    if (!priceSettings) return 0;
    switch (room.roomClass) {
        case 'OPERATION': return priceSettings.operationPrice || 0;
        case 'INTERNAL_STANDARD': return priceSettings.internalStandardPrice || 0;
        case 'INTERNAL_VIP': return priceSettings.internalVipPrice || 0;
        default: return 0;
    }
}

/* ═══ Load Rooms ═══ */
function showSkeleton() {
    document.getElementById('tableBody').innerHTML =
        Array(5).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton"></div></td>'.repeat(6)}</tr>`
        ).join('');
}

async function loadRooms() {
    showSkeleton();
    try {
        // ✅ بعد الـ Pagination: نأخذ .content
        roomsList = (await App.fetch('/api/admin/rooms/get-all'))?.content || [];
        applyFilters();
    } catch (err) {
        document.getElementById('tableBody').innerHTML =
            `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--danger);">${escapeHtml(err.message)}</td></tr>`;
    }
}

/* ═══ Filters ═══ */
function applyFilters() {
    const roomNumber = document.getElementById('searchRoomNumber').value.trim().toLowerCase();
    const cls = document.getElementById('searchClass').value;
    const status = document.getElementById('searchStatus').value;

    const filtered = roomsList.filter(room => {
        if (roomNumber && !room.roomNumber.toLowerCase().includes(roomNumber)) return false;
        if (cls && room.roomClass !== cls) return false;
        if (status && room.roomStatus !== status) return false;
        return true;
    });

    const resultEl = document.getElementById('filterResult');
    if (filtered.length !== roomsList.length) {
        resultEl.innerHTML = `<i class="fas fa-filter"></i> عدد النتائج: <strong>${filtered.length}</strong> من أصل ${roomsList.length}`;
    } else {
        resultEl.innerHTML = '';
    }

    renderTable(filtered);
}

function renderTable(list) {
    const tbody = document.getElementById('tableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:3rem;">
            <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
            لا توجد بيانات مطابقة
        </td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(room => {
        const price = getRoomPrice(room);
        const st = getStatusInfo(room.roomStatus);

        return `
        <tr>
            <td>${room.roomId}</td>
            <td>${escapeHtml(room.roomNumber)}</td>
            <td><span class="role-badge">${displayClass(room.roomClass)}</span></td>
            <td><span class="status-badge ${st.cls}"><i class="fas ${st.icon}"></i> ${st.label}</span></td>
            <td><strong>${price.toFixed(2)}</strong></td>
            <td>
                <div class="action-btns">
                    <button class="btn-action btn-edit" data-id="${room.roomId}" title="تعديل"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-status" data-id="${room.roomId}" title="تغيير الحالة"><i class="fas fa-exchange-alt"></i></button>
                    <button class="btn-action btn-hard-delete" data-id="${room.roomId}" title="حذف نهائي"><i class="fas fa-times-circle"></i></button>
                </div>
            </td>
        </tr>
    `}).join('');

    tbody.querySelectorAll('.btn-edit').forEach(btn =>
        btn.addEventListener('click', () => openEditModal(parseInt(btn.dataset.id))));
    tbody.querySelectorAll('.btn-status').forEach(btn =>
        btn.addEventListener('click', () => openStatusModal(parseInt(btn.dataset.id))));
    tbody.querySelectorAll('.btn-hard-delete').forEach(btn =>
        btn.addEventListener('click', () => hardDeleteRoom(parseInt(btn.dataset.id))));
}

/* ═══ Filter Listeners ═══ */
document.getElementById('searchRoomNumber').addEventListener('input', applyFilters);
document.getElementById('searchClass').addEventListener('change', applyFilters);
document.getElementById('searchStatus').addEventListener('change', applyFilters);

document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('searchRoomNumber').value = '';
    document.getElementById('searchClass').value = '';
    document.getElementById('searchStatus').value = '';
    applyFilters();
});

/* ═══ Add/Edit Modal ═══ */
const modalOverlay = document.getElementById('modalOverlay');
const modalForm = document.getElementById('modalForm');
const modalTitle = document.getElementById('modalTitle');

document.getElementById('addBtn').addEventListener('click', () => {
    editingId = null;
    modalTitle.textContent = 'إضافة غرفة';
    modalForm.reset();
    document.getElementById('classInput').value = 'OPERATION';
    modalOverlay.classList.add('active');
});

document.getElementById('modalClose').addEventListener('click', () =>
    modalOverlay.classList.remove('active'));
modalOverlay.addEventListener('click', e => {
    if (e.target === modalOverlay) modalOverlay.classList.remove('active');
});

modalForm.addEventListener('submit', async e => {
    e.preventDefault();
    const roomNumber = document.getElementById('roomNumberInput').value.trim();
    if (!roomNumber) { App.error('رقم الغرفة مطلوب'); return; }

    const roomData = {
        roomNumber,
        roomClass: document.getElementById('classInput').value
    };

    const url = editingId
        ? `/api/admin/rooms/update/${editingId}`
        : '/api/admin/rooms/save';
    const method = editingId ? 'PUT' : 'POST';

    const submitBtn = modalForm.querySelector('.btn-save');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch(url, { method, body: JSON.stringify(roomData) });
        modalOverlay.classList.remove('active');
        loadRooms();
        App.success(editingId ? 'تم التعديل بنجاح' : 'تمت الإضافة بنجاح');
    } catch (err) {
        App.error(err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
    }
});

function openEditModal(id) {
    const room = roomsList.find(r => r.roomId === id);
    if (room) {
        editingId = id;
        modalTitle.textContent = 'تعديل غرفة';
        document.getElementById('roomNumberInput').value = room.roomNumber;
        document.getElementById('classInput').value = room.roomClass;
        modalOverlay.classList.add('active');
    }
}

/* ═══ Status Modal ═══ */
const statusModalOverlay = document.getElementById('statusModalOverlay');
const statusOptions = document.getElementById('statusOptions');
const statusModalRoomInfo = document.getElementById('statusModalRoomInfo');

function openStatusModal(id) {
    const room = roomsList.find(r => r.roomId === id);
    if (!room) { App.error('الغرفة غير موجودة'); return; }

    statusChangeRoomId = id;
    const st = getStatusInfo(room.roomStatus);
    statusModalRoomInfo.textContent = `الغرفة ${room.roomNumber} — الحالة الحالية: ${st.label}`;

    statusOptions.querySelectorAll('.status-option').forEach(btn => {
        btn.classList.toggle('selected', btn.dataset.status === room.roomStatus);
        btn.disabled = btn.dataset.status === room.roomStatus;
    });

    statusModalOverlay.classList.add('active');
}

document.getElementById('statusModalClose').addEventListener('click', () =>
    statusModalOverlay.classList.remove('active'));
statusModalOverlay.addEventListener('click', e => {
    if (e.target === statusModalOverlay) statusModalOverlay.classList.remove('active');
});

statusOptions.querySelectorAll('.status-option').forEach(btn => {
    btn.addEventListener('click', () => changeRoomStatus(btn.dataset.status));
});

async function changeRoomStatus(newStatus) {
    const room = roomsList.find(r => r.roomId === statusChangeRoomId);
    if (!room) return;

    const roomData = {
        roomNumber: room.roomNumber,
        roomClass: room.roomClass,
        roomStatus: newStatus
    };

    statusOptions.querySelectorAll('.status-option').forEach(b => b.disabled = true);

    try {
        await App.fetch(`/api/admin/rooms/update/${statusChangeRoomId}`, {
            method: 'PUT',
            body: JSON.stringify(roomData)
        });
        const info = getStatusInfo(newStatus);
        App.success(`تم تغيير الحالة إلى "${info.label}" بنجاح`);
        statusModalOverlay.classList.remove('active');
        loadRooms();
    } catch (err) {
        App.error(err.message);
        statusOptions.querySelectorAll('.status-option').forEach(b => {
            b.disabled = b.dataset.status === room.roomStatus;
        });
    }
}

/* ═══ Delete Room ═══ */
async function hardDeleteRoom(id) {
    const room = roomsList.find(r => r.roomId === id);
    const roomNum = room ? room.roomNumber : `#${id}`;

    const ok = await App.confirm({
        title: 'تأكيد الحذف النهائي',
        html: `سيتم حذف الغرفة <b>${escapeHtml(roomNum)}</b> نهائياً من قاعدة البيانات!<br><small style="color:#d33;">لا يمكن التراجع.</small>`,
        confirmText: 'نعم، حذف نهائي',
        danger: true
    });
    if (!ok) return;

    try {
        await App.fetch(`/api/admin/rooms/hard-delete/${id}`, { method: 'DELETE' });
        await loadRooms();
        App.success('تم الحذف النهائي بنجاح');
    } catch (err) {
        App.error(err.message);
    }
}

/* ═══ Price Modal ═══ */
const priceModalOverlay = document.getElementById('priceModalOverlay');
const priceForm = document.getElementById('priceForm');

document.getElementById('priceSettingsBtn').addEventListener('click', async () => {
    try {
        const data = await App.fetch('/api/admin/room-prices');
        document.getElementById('operationPriceInput').value = data.operationPrice || 0;
        document.getElementById('internalStandardPriceInput').value = data.internalStandardPrice || 0;
        document.getElementById('internalVipPriceInput').value = data.internalVipPrice || 0;
    } catch (err) {
        App.error(err.message);
        return;
    }
    priceModalOverlay.classList.add('active');
});

document.getElementById('priceModalClose').addEventListener('click', () =>
    priceModalOverlay.classList.remove('active'));
priceModalOverlay.addEventListener('click', e => {
    if (e.target === priceModalOverlay) priceModalOverlay.classList.remove('active');
});

priceForm.addEventListener('submit', async e => {
    e.preventDefault();
    const operationPrice = parseFloat(document.getElementById('operationPriceInput').value) || 0;
    const internalStandard = parseFloat(document.getElementById('internalStandardPriceInput').value) || 0;
    const internalVip = parseFloat(document.getElementById('internalVipPriceInput').value) || 0;

    if (operationPrice < 0 || internalStandard < 0 || internalVip < 0) {
        App.error('الأسعار لا يمكن أن تكون سالبة');
        return;
    }

    const submitBtn = priceForm.querySelector('.btn-save');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch('/api/admin/room-prices', {
            method: 'PUT',
            body: JSON.stringify({
                operationPrice,
                internalStandardPrice: internalStandard,
                internalVipPrice: internalVip
            })
        });
        await loadPriceSettings();
        priceModalOverlay.classList.remove('active');
        App.success('تم تحديث الأسعار بنجاح');
        loadRooms();
    } catch (err) {
        App.error(err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ الأسعار';
    }
});

/* ═══ Esc ═══ */
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        modalOverlay.classList.remove('active');
        statusModalOverlay.classList.remove('active');
        priceModalOverlay.classList.remove('active');
    }
});

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
(async () => {
    await loadPriceSettings();
    await loadRooms();
})();