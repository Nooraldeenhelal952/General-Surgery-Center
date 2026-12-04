/* ═══ Helpers ═══ */
    const escapeHtml = App.escapeHtml;

    function getInitials(name) {
        if (!name) return '؟';
        return name.trim().charAt(0);
    }

    const ALLOWED_STAFF_TYPES = [
        'OPERATIONS_NURSE',
        'OPERATIONS_CLEANER',
        'ANESTHESIA_TECH',
        'WARD_NURSE',
        'WARD_CLEANER'
    ];

    const staffTypeMap = {
        'OPERATIONS_NURSE': {
            label: 'ممرض عمليات', cardClass: 'type-op-nurse',
            avatarClass: 'op-nurse', badgeClass: 'type-op-nurse', icon: 'fa-user-nurse'
        },
        'OPERATIONS_CLEANER': {
            label: 'عامل عمليات', cardClass: 'type-op-clean',
            avatarClass: 'op-clean', badgeClass: 'type-op-clean', icon: 'fa-broom'
        },
        'ANESTHESIA_TECH': {
            label: 'فني تخدير', cardClass: 'type-anesthesia-tech',
            avatarClass: 'anesthesia-tech', badgeClass: 'type-anesthesia-tech', icon: 'fa-syringe'
        },
        'WARD_NURSE': {
            label: 'ممرض داخلي', cardClass: 'type-ward-nurse',
            avatarClass: 'ward-nurse', badgeClass: 'type-ward-nurse', icon: 'fa-user-nurse'
        },
        'WARD_CLEANER': {
            label: 'عامل داخلي', cardClass: 'type-ward-clean',
            avatarClass: 'ward-clean', badgeClass: 'type-ward-clean', icon: 'fa-broom'
        }
    };

    function getStaffTypeInfo(type) {
        return staffTypeMap[type] || {
            label: type || 'غير محدد',
            cardClass: '', avatarClass: '', badgeClass: '', icon: 'fa-user'
        };
    }

    /* ═══ State ═══ */
    let staffList = [];

    /* ═══ Load Staff ═══ */
    async function loadStaff() {
        const grid = document.getElementById('staffGrid');
        grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
        try {
            // ✅ بعد الـ Pagination: نأخذ .content
            const all = (await App.fetch('/api/reception/staff/medical'))?.content || [];
            staffList = all.filter(s => ALLOWED_STAFF_TYPES.includes(s.staffType));

            updateStats(staffList);
            renderStaff(staffList);
            document.getElementById('totalCount').textContent = staffList.length;
        } catch (e) {
            grid.innerHTML = `<div class="empty-state" style="color:var(--danger);">
                <i class="fas fa-exclamation-circle"></i>${escapeHtml(e.message)}
            </div>`;
        }
    }

    function updateStats(list) {
        const count = (type) => list.filter(s => s.staffType === type).length;
        document.getElementById('statTotal').textContent = list.length;
        document.getElementById('statOpNurse').textContent = count('OPERATIONS_NURSE');
        document.getElementById('statOpClean').textContent = count('OPERATIONS_CLEANER');
        document.getElementById('statAnesthesiaTech').textContent = count('ANESTHESIA_TECH');
        document.getElementById('statWardNurse').textContent = count('WARD_NURSE');
        document.getElementById('statWardClean').textContent = count('WARD_CLEANER');
    }

    function renderStaff(list) {
        const grid = document.getElementById('staffGrid');
        if (!list || list.length === 0) {
            grid.innerHTML = `<div class="empty-state"><i class="fas fa-user-md"></i>لا يوجد موظفين</div>`;
            return;
        }

        grid.innerHTML = list.map(s => {
            const info = getStaffTypeInfo(s.staffType);
            const initials = getInitials(s.staffFullName);

            return `
                <div class="staff-card ${info.cardClass}">
                    <div class="staff-card-header">
                        <div class="staff-avatar ${info.avatarClass}">${escapeHtml(initials)}</div>
                        <div class="staff-name-block">
                            <div class="staff-name" title="${escapeHtml(s.staffFullName)}">${escapeHtml(s.staffFullName)}</div>
                            <div class="staff-id">#${s.staffId}</div>
                        </div>
                    </div>
                    <div class="staff-card-body">
                        <div class="staff-row">
                            <span class="staff-label"><i class="fas fa-briefcase"></i> النوع</span>
                            <span class="type-badge ${info.badgeClass}">
                                <i class="fas ${info.icon}"></i> ${info.label}
                            </span>
                        </div>
                        <div class="staff-row">
                            <span class="staff-label"><i class="fas fa-phone"></i> الهاتف</span>
                            <span class="staff-value">${escapeHtml(s.staffPhone) || '—'}</span>
                        </div>
                        <div class="staff-row">
                            <span class="staff-label"><i class="fas fa-circle"></i> الحالة</span>
                            <span class="status-badge ${s.isActive ? 'badge-active' : 'badge-inactive'}">
                                <i class="fas ${s.isActive ? 'fa-check-circle' : 'fa-times-circle'}"></i>
                                ${s.isActive ? 'نشط' : 'غير نشط'}
                            </span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    /* ═══ Filters ═══ */
    function applyFilters() {
        const name = document.getElementById('filterName').value.trim().toLowerCase();
        const phone = document.getElementById('filterPhone').value.trim();
        const type = document.getElementById('filterType').value;
        const status = document.getElementById('filterStatus').value;

        const filtered = staffList.filter(s => {
            if (name && !s.staffFullName.toLowerCase().includes(name)) return false;
            if (phone && !s.staffPhone.includes(phone)) return false;
            if (type && s.staffType !== type) return false;
            if (status !== '' && s.isActive !== (status === 'true')) return false;
            return true;
        });
        renderStaff(filtered);
    }

    document.getElementById('filterName').addEventListener('input', applyFilters);
    document.getElementById('filterPhone').addEventListener('input', applyFilters);
    document.getElementById('filterType').addEventListener('change', applyFilters);
    document.getElementById('filterStatus').addEventListener('change', applyFilters);

    document.getElementById('resetBtn').addEventListener('click', () => {
        document.querySelectorAll('.filter-field input, .filter-field select').forEach(el => el.value = '');
        renderStaff(staffList);
    });

    /* ═══ Logout ═══ */
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    /* ═══ Init ═══ */
    loadStaff();