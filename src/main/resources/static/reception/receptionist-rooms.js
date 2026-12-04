/* ═══ Helpers ═══ */
    const escapeHtml = App.escapeHtml;

    const classMap = {
        'OPERATION': 'عمليات',
        'INTERNAL_STANDARD': 'داخلي عادية',
        'INTERNAL_VIP': 'داخلي VIP'
    };
    const classBadgeMap = {
        'OPERATION': 'badge-operation',
        'INTERNAL_STANDARD': 'badge-standard',
        'INTERNAL_VIP': 'badge-vip'
    };
    const statusMap = {
        'Available':   { label: 'متاحة', icon: 'fa-check-circle', badge: 'badge-available', card: 'status-available' },
        'Occupied':    { label: 'مشغولة', icon: 'fa-user', badge: 'badge-occupied', card: 'status-occupied' },
        'Preparing':   { label: 'قيد التجهيز', icon: 'fa-broom', badge: 'badge-preparing', card: 'status-preparing' },
        'Maintenance': { label: 'تحت الصيانة', icon: 'fa-tools', badge: 'badge-maintenance', card: 'status-maintenance' }
    };

    /* ═══ State ═══ */
    let roomsList = [];
    let statusChangeRoomId = null;

    /* ═══ Load Rooms ═══ */
    async function loadRooms() {
        const grid = document.getElementById('roomsGrid');
        grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
        try {
            // ✅ بعد الـ Pagination: نأخذ .content
            roomsList = (await App.fetch('/api/admin/rooms/get-all'))?.content || [];
            updateStats(roomsList);
            renderRooms(roomsList);
            document.getElementById('totalCount').textContent = roomsList.length;
        } catch (e) {
            grid.innerHTML = `<div class="empty-state" style="color:var(--danger);"><i class="fas fa-exclamation-circle"></i>${escapeHtml(e.message)}</div>`;
        }
    }

    function updateStats(list) {
        document.getElementById('statTotal').textContent = list.length;
        document.getElementById('statAvailable').textContent = list.filter(r => r.roomStatus === 'Available').length;
        document.getElementById('statOccupied').textContent = list.filter(r => r.roomStatus === 'Occupied').length;
        document.getElementById('statPreparing').textContent = list.filter(r => r.roomStatus === 'Preparing').length;
        document.getElementById('statMaintenance').textContent = list.filter(r => r.roomStatus === 'Maintenance').length;
    }

    function renderRooms(list) {
        const grid = document.getElementById('roomsGrid');
        if (!list || list.length === 0) {
            grid.innerHTML = `<div class="empty-state"><i class="fas fa-inbox"></i>لا توجد غرف</div>`;
            return;
        }
        grid.innerHTML = list.map(r => {
            const statusInfo = statusMap[r.roomStatus] || { label: r.roomStatus, icon: 'fa-question', badge: 'badge-maintenance', card: '' };
            const classBadge = classBadgeMap[r.roomClass] || 'badge-operation';
            const classLabel = classMap[r.roomClass] || r.roomClass;

            return `
                <div class="room-card ${statusInfo.card}">
                    <div class="room-card-header">
                        <span class="room-number">${escapeHtml(r.roomNumber)}</span>
                        <span class="room-id">#${r.roomId}</span>
                    </div>
                    <div class="room-card-body">
                        <div class="room-row">
                            <span class="room-label">الفئة</span>
                            <span class="room-badge ${classBadge}">${classLabel}</span>
                        </div>
                        <div class="room-row">
                            <span class="room-label">الحالة</span>
                            <span class="room-badge ${statusInfo.badge}"><i class="fas ${statusInfo.icon}"></i> ${statusInfo.label}</span>
                        </div>
                    </div>
                    <div class="room-card-footer">
                        <button class="btn-change-status" data-id="${r.roomId}">
                            <i class="fas fa-exchange-alt"></i> تغيير الحالة
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        grid.querySelectorAll('.btn-change-status').forEach(btn => {
            btn.addEventListener('click', () => openStatusModal(parseInt(btn.dataset.id)));
        });
    }

    /* ═══ Filters ═══ */
    function applyFilters() {
        const number = document.getElementById('filterNumber').value.trim().toLowerCase();
        const cls = document.getElementById('filterClass').value;
        const status = document.getElementById('filterStatus').value;

        const filtered = roomsList.filter(r => {
            if (number && !r.roomNumber.toLowerCase().includes(number)) return false;
            if (cls && r.roomClass !== cls) return false;
            if (status && r.roomStatus !== status) return false;
            return true;
        });
        renderRooms(filtered);
    }

    document.getElementById('filterNumber').addEventListener('input', applyFilters);
    document.getElementById('filterClass').addEventListener('change', applyFilters);
    document.getElementById('filterStatus').addEventListener('change', applyFilters);

    document.getElementById('resetBtn').addEventListener('click', () => {
        document.getElementById('filterNumber').value = '';
        document.getElementById('filterClass').value = '';
        document.getElementById('filterStatus').value = '';
        renderRooms(roomsList);
    });

    /* ═══ Status Modal ═══ */
    const statusModalOverlay = document.getElementById('statusModalOverlay');
    const statusOptions = document.getElementById('statusOptions');
    const statusModalRoomInfo = document.getElementById('statusModalRoomInfo');

    function openStatusModal(id) {
        const room = roomsList.find(r => r.roomId === id);
        if (!room) return;

        statusChangeRoomId = id;
        const currentInfo = statusMap[room.roomStatus] || { label: room.roomStatus };
        statusModalRoomInfo.textContent = `الغرفة ${room.roomNumber} — الحالة الحالية: ${currentInfo.label}`;

        statusOptions.querySelectorAll('.status-option').forEach(btn => {
            const isCurrent = btn.dataset.status === room.roomStatus;
            btn.classList.toggle('selected', isCurrent);
            btn.disabled = isCurrent;
        });

        statusModalOverlay.classList.add('active');
    }

    document.getElementById('statusModalClose').addEventListener('click', () => statusModalOverlay.classList.remove('active'));
    statusModalOverlay.addEventListener('click', (e) => { if (e.target === statusModalOverlay) statusModalOverlay.classList.remove('active'); });

    statusOptions.querySelectorAll('.status-option').forEach(btn => {
        btn.addEventListener('click', () => changeRoomStatus(btn.dataset.status));
    });

    async function changeRoomStatus(newStatus) {
        const room = roomsList.find(r => r.roomId === statusChangeRoomId);
        if (!room) return;

        statusOptions.querySelectorAll('.status-option').forEach(b => b.disabled = true);

        try {
            await App.fetch(`/api/admin/rooms/update/${statusChangeRoomId}`, {
                method: 'PUT',
                body: JSON.stringify({
                    roomNumber: room.roomNumber,
                    roomClass: room.roomClass,
                    roomStatus: newStatus
                })
            });

            const newInfo = statusMap[newStatus] || { label: newStatus };
            App.success(`تم تغيير الحالة إلى "${newInfo.label}" بنجاح`);
            statusModalOverlay.classList.remove('active');
            await loadRooms();
        } catch (err) {
            App.error(err.message);
            statusOptions.querySelectorAll('.status-option').forEach(b => {
                b.disabled = b.dataset.status === room.roomStatus;
            });
        }
    }

    /* ═══ Logout ═══ */
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') statusModalOverlay.classList.remove('active');
    });

    /* ═══ Init ═══ */
    loadRooms();