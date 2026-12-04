/* ═══ Helpers ═══ */
    const escapeHtml = App.escapeHtml;

    function getInitials(name) {
        if (!name) return '؟';
        return name.trim().charAt(0);
    }

    const workStatusMap = {
        'AVAILABLE': { label: 'متاح', cls: 'status-available', icon: 'fa-check-circle' },
        'BUSY': { label: 'مشغول', cls: 'status-busy', icon: 'fa-user-clock' }
    };

    const doctorRoleMap = {
        'SURGEON': { label: 'جراح', cls: 'role-surgeon', icon: 'fa-user-doctor' },
        'ANESTHESIOLOGIST': { label: 'طبيب تخدير', cls: 'role-anesthesiologist', icon: 'fa-syringe' }
    };

    function getDoctorRole(role) {
        return doctorRoleMap[role] || { label: role || 'غير محدد', cls: '', icon: 'fa-user' };
    }

    /* ═══ State ═══ */
    let doctorsList = [];
    let specializations = [];

    /* ═══ Load Specializations ═══ */
    async function loadSpecializations() {
        try {
            // ✅ بعد الـ Pagination: نأخذ .content
            specializations = (await App.fetch('/api/admin/specializations/get-all'))?.content || [];
            const sel = document.getElementById('filterSpec');
            sel.innerHTML = '<option value="">الكل</option>' +
                specializations.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
        } catch (e) {}
    }

    /* ═══ Load Doctors ═══ */
    async function loadDoctors() {
        const grid = document.getElementById('doctorsGrid');
        grid.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
        try {
            // ✅ بعد الـ Pagination: نأخذ .content
            doctorsList = (await App.fetch('/api/admin/doctors/get-all'))?.content || [];
            updateStats(doctorsList);
            renderDoctors(doctorsList);
            document.getElementById('totalCount').textContent = doctorsList.length;
        } catch (e) {
            grid.innerHTML = `<div class="empty-state" style="color:var(--danger);"><i class="fas fa-exclamation-circle"></i>${escapeHtml(e.message)}</div>`;
        }
    }

    function updateStats(list) {
        document.getElementById('statTotal').textContent = list.length;
        document.getElementById('statSurgeons').textContent =
            list.filter(d => !d.doctorRole || d.doctorRole === 'SURGEON').length;
        document.getElementById('statAnesthesiologists').textContent =
            list.filter(d => d.doctorRole === 'ANESTHESIOLOGIST').length;
        document.getElementById('statAvailable').textContent =
            list.filter(d => d.workStatus === 'AVAILABLE').length;
        document.getElementById('statBusy').textContent =
            list.filter(d => d.workStatus === 'BUSY').length;

        const uniqueSpecs = new Set(
            list.filter(d => d.specialization && d.specialization.id).map(d => d.specialization.id)
        );
        document.getElementById('statSpecs').textContent = uniqueSpecs.size;
    }

    function renderDoctors(list) {
        const grid = document.getElementById('doctorsGrid');
        if (!list || list.length === 0) {
            grid.innerHTML = `<div class="empty-state"><i class="fas fa-user-md"></i>لا يوجد أطباء</div>`;
            return;
        }

        grid.innerHTML = list.map(d => {
            const ws = workStatusMap[d.workStatus] || { label: d.workStatus, cls: 'status-available', icon: 'fa-question' };
            const specName = d.specialization ? d.specialization.name : 'غير محدد';
            const initials = getInitials(d.doctorFullName);

            const roleInfo = getDoctorRole(d.doctorRole);
            const roleClass = d.doctorRole === 'ANESTHESIOLOGIST' ? 'anesthesiologist' : 'surgeon';
            const cardRoleClass = d.doctorRole === 'ANESTHESIOLOGIST' ? 'role-anesthesiologist' : 'role-surgeon';

            return `
                <div class="doctor-card ${cardRoleClass}">
                    <div class="doctor-card-header">
                        <div class="doctor-avatar ${roleClass}">${escapeHtml(initials)}</div>
                        <div class="doctor-name-block">
                            <div class="doctor-name" title="${escapeHtml(d.doctorFullName)}">${escapeHtml(d.doctorFullName)}</div>
                            <div class="doctor-id">#${d.doctorId}</div>
                        </div>
                    </div>
                    <div class="doctor-card-body">
                        <div class="doctor-row">
                            <span class="doctor-label"><i class="fas fa-user-tag"></i> النوع</span>
                            <span class="role-badge ${roleInfo.cls}"><i class="fas ${roleInfo.icon}"></i> ${roleInfo.label}</span>
                        </div>
                        <div class="doctor-row">
                            <span class="doctor-label"><i class="fas fa-tag"></i> التخصص</span>
                            <span class="spec-badge">${escapeHtml(specName)}</span>
                        </div>
                        <div class="doctor-row">
                            <span class="doctor-label"><i class="fas fa-circle"></i> الحالة</span>
                            <span class="status-badge ${ws.cls}"><i class="fas ${ws.icon}"></i> ${ws.label}</span>
                        </div>
                        <div class="doctor-row">
                            <span class="doctor-label"><i class="fas fa-phone"></i> الهاتف</span>
                            <span class="doctor-value">${escapeHtml(d.doctorPhone) || '—'}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    /* ═══ Filters ═══ */
    function applyFilters() {
        const name = document.getElementById('filterName').value.trim().toLowerCase();
        const role = document.getElementById('filterRole').value;
        const specId = document.getElementById('filterSpec').value;
        const status = document.getElementById('filterStatus').value;

        const filtered = doctorsList.filter(d => {
            if (name && !d.doctorFullName.toLowerCase().includes(name)) return false;
            if (role) {
                const docRole = d.doctorRole || 'SURGEON';
                if (docRole !== role) return false;
            }
            if (specId && (!d.specialization || d.specialization.id != specId)) return false;
            if (status && d.workStatus !== status) return false;
            return true;
        });
        renderDoctors(filtered);
    }

    document.getElementById('filterName').addEventListener('input', applyFilters);
    document.getElementById('filterRole').addEventListener('change', applyFilters);
    document.getElementById('filterSpec').addEventListener('change', applyFilters);
    document.getElementById('filterStatus').addEventListener('change', applyFilters);

    document.getElementById('resetBtn').addEventListener('click', () => {
        document.getElementById('filterName').value = '';
        document.getElementById('filterRole').value = '';
        document.getElementById('filterSpec').value = '';
        document.getElementById('filterStatus').value = '';
        renderDoctors(doctorsList);
    });

    /* ═══ Logout ═══ */
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    /* ═══ Init ═══ */
    (async () => {
        await loadSpecializations();
        await loadDoctors();
    })();