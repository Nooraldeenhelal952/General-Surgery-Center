
/* ═══ State ═══ */
const userRoleMap = {
    'ADMIN': 'مدير',
    'ACCOUNTANT': 'محاسب',
    'RECEPTIONIST': 'موظف استقبال',
    'STOREKEEPER': 'أمين مخزن'
};
const staffTypeToRole = {
    'ADMIN': 'ADMIN',
    'ACCOUNTANT': 'ACCOUNTANT',
    'RECEPTIONIST': 'RECEPTIONIST',
    'STOREKEEPER': 'STOREKEEPER'
};
const staffTypeArabic = {
    'ADMIN': 'مدير',
    'ACCOUNTANT': 'محاسب',
    'RECEPTIONIST': 'استقبال',
    'STOREKEEPER': 'أمين مخزن',
    'OPERATIONS_CLEANER': 'عامل نظافة عمليات',
    'WARD_CLEANER': 'عامل نظافة داخلي',
    'OPERATIONS_NURSE': 'ممرض عمليات',
    'WARD_NURSE': 'ممرض داخلي'
};

const displayRole = role => userRoleMap[role] || role;
const escapeHtml = App.escapeHtml;

let usersList = [];
let editingId = null;
let currentStaffType = null;

function showSkeleton() {
    document.getElementById('tableBody').innerHTML =
        Array(5).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton"></div></td>'.repeat(6)}</tr>`
        ).join('');
}

/* ═══ Load Users ═══ */
async function loadUsers() {
    showSkeleton();
    try {
        // ✅ بعد الـ Pagination: نأخذ .content
        usersList = (await App.fetch('/api/admin/users/all'))?.content || [];
        renderTable(usersList);
    } catch (error) {
        document.getElementById('tableBody').innerHTML =
            `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--danger);">
                فشل تحميل البيانات
            </td></tr>`;
    }
}

function renderTable(list) {
    const tbody = document.getElementById('tableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:3rem;">
            <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
            لا توجد بيانات
        </td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(u => `
        <tr>
            <td>${u.userId}</td>
            <td>${escapeHtml(u.username)}</td>
            <td>${u.staffId || '-'}</td>
            <td><span class="role-badge">${displayRole(u.role)}</span></td>
            <td>
                <label class="toggle-switch">
                    <input type="checkbox" ${u.isActive ? 'checked' : ''} data-id="${u.userId}" class="status-toggle">
                    <span class="toggle-slider"></span>
                </label>
            </td>
            <td>
                <div class="action-btns">
                    <button class="btn-action btn-edit" data-id="${u.userId}" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-action btn-hard-delete" data-id="${u.userId}" title="حذف نهائي">
                        <i class="fas fa-times-circle"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.btn-edit').forEach(btn =>
        btn.addEventListener('click', () => editUser(parseInt(btn.dataset.id))));

    tbody.querySelectorAll('.btn-hard-delete').forEach(btn =>
        btn.addEventListener('click', () => hardDeleteUser(parseInt(btn.dataset.id))));

    tbody.querySelectorAll('.status-toggle').forEach(toggle => {
        toggle.addEventListener('change', async (e) => {
            const id = parseInt(e.target.dataset.id);
            const isActive = e.target.checked;
            const user = usersList.find(u => u.userId === id);
            if (!user) return;

            const fullUserData = {
                userId: user.userId,
                username: user.username,
                role: user.role,
                staffId: user.staffId,
                isActive: isActive
            };

            e.target.disabled = true;
            try {
                await App.fetch(`/api/admin/users/update/${id}`, {
                    method: 'PUT',
                    body: JSON.stringify(fullUserData)
                });
                user.isActive = isActive;
                App.success(`تم ${isActive ? 'تفعيل' : 'تعطيل'} المستخدم`);
            } catch (error) {
                e.target.checked = !isActive;
            } finally {
                e.target.disabled = false;
            }
        });
    });
}

/* ═══ Hard Delete ═══ */
async function hardDeleteUser(id) {
    const user = usersList.find(u => u.userId === id);
    const username = user ? user.username : `#${id}`;
    const label = user ? `${user.username} (#${id})` : `#${id}`;

    const ok = await App.confirm({
        title: 'تأكيد الحذف النهائي',
        html: `سيتم حذف المستخدم <b style="color:#d33;">${escapeHtml(username)}</b> نهائياً من قاعدة البيانات!<br>
               <small style="color:#d33;">
                   ⚠️ لا يمكن التراجع عن هذه العملية.<br>
                   ملاحظة: لو للمستخدم سجلات تدقيق (Audit Logs) أو سجلات حضور مرتبطة،
                   الحذف هيرفض — استخدم التعطيل بدلاً من ذلك.
               </small>`,
        confirmText: 'نعم، حذف نهائي',
        danger: true
    });

    if (!ok) return;

    try {
        await App.fetch(`/api/admin/users/hard-delete/${id}`, { method: 'DELETE' });
        await loadUsers();
        App.success(`تم حذف المستخدم "${escapeHtml(label)}" نهائياً`);
    } catch (err) {
        App.error(`فشل حذف المستخدم "${escapeHtml(label)}": ${err.message || ''}`);
    }
}

/* ═══ Search ═══ */
document.getElementById('searchBtn').addEventListener('click', () => {
    const id = document.getElementById('searchId').value.trim();
    const username = document.getElementById('searchUsername').value.trim();
    const role = document.getElementById('searchRole').value;
    const status = document.getElementById('searchStatus').value;
    const filtered = usersList.filter(u => {
        if (id && u.userId != id) return false;
        if (username && !u.username.includes(username)) return false;
        if (role && u.role !== role) return false;
        if (status !== '' && u.isActive !== (status === 'true')) return false;
        return true;
    });
    renderTable(filtered);
});

document.getElementById('resetBtn').addEventListener('click', () => {
    document.querySelectorAll('.search-field input, .search-field select')
        .forEach(el => el.value = '');
    loadUsers();
});

/* ═══ Staff ID lookup ═══ */
const staffIdInput = document.getElementById('staffIdInput');
const staffTypeDisplay = document.getElementById('staffTypeDisplay');
const roleInput = document.getElementById('roleInput');
const submitBtn = document.getElementById('submitBtn');
let staffLookupTimeout = null;

staffIdInput.addEventListener('input', function() {
    clearTimeout(staffLookupTimeout);
    const staffId = this.value.trim();
    if (!staffId) {
        staffTypeDisplay.textContent = '—';
        roleInput.value = '';
        submitBtn.disabled = false;
        currentStaffType = null;
        return;
    }
    staffLookupTimeout = setTimeout(async () => {
        try {
            const staff = await App.fetch(`/api/admin/staff/${staffId}`);
            const staffType = staff.staffType;
            currentStaffType = staffType;
            const typeName = staffTypeArabic[staffType] || staffType;
            staffTypeDisplay.textContent = typeName;

            const role = staffTypeToRole[staffType];
            if (role) {
                roleInput.value = role;
                submitBtn.disabled = false;
                App.success(`نوع الموظف: ${typeName} → الدور: ${displayRole(role)}`);
            } else {
                roleInput.value = '';
                submitBtn.disabled = true;
                App.error(`نوع الموظف (${typeName}) غير مدعوم. الأنواع المدعومة: مدير، محاسب، استقبال، أمين مخزن.`);
            }
        } catch (error) {
            staffTypeDisplay.textContent = '❌ غير موجود';
            roleInput.value = '';
            submitBtn.disabled = true;
            currentStaffType = null;
        }
    }, 500);
});

/* ═══ Modal ═══ */
const modalOverlay = document.getElementById('modalOverlay');
const modalForm = document.getElementById('modalForm');
const modalTitle = document.getElementById('modalTitle');

function validateUserData(data) {
    if (!data.username) return 'اسم المستخدم مطلوب';
    if (!data.role) return 'الدور غير محدد (تأكد من إدخال رقم موظف صالح)';
    if (!data.staffId) return 'رقم الموظف مطلوب';
    return null;
}

function resetModal() {
    modalForm.reset();
    document.getElementById('isActiveInput').value = 'true';
    staffTypeDisplay.textContent = '—';
    roleInput.value = '';
    submitBtn.disabled = false;
    currentStaffType = null;
    document.getElementById('staffIdInput').value = '';
    document.getElementById('usernameInput').value = '';
    document.getElementById('passwordInput').value = '';
}

document.getElementById('addBtn').addEventListener('click', () => {
    editingId = null;
    modalTitle.textContent = 'إضافة مستخدم';
    resetModal();
    modalOverlay.classList.add('active');
});

document.getElementById('modalClose').addEventListener('click', () =>
    modalOverlay.classList.remove('active'));
modalOverlay.addEventListener('click', e => {
    if (e.target === modalOverlay) modalOverlay.classList.remove('active');
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') modalOverlay.classList.remove('active');
});

modalForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('usernameInput').value.trim();
    const password = document.getElementById('passwordInput').value;
    const staffId = document.getElementById('staffIdInput').value.trim();
    const role = roleInput.value;
    const isActive = document.getElementById('isActiveInput').value === 'true';

    if (!editingId && !password) {
        App.error('كلمة المرور مطلوبة للإضافة');
        return;
    }

    const userData = {
        username, role,
        staffId: staffId ? parseInt(staffId) : null,
        isActive
    };
    if (password) userData.password = password;

    const validationError = validateUserData(userData);
    if (validationError) {
        App.error(validationError);
        return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        const url = editingId
            ? `/api/admin/users/update/${editingId}`
            : '/api/admin/users/create';
        const method = editingId ? 'PUT' : 'POST';
        if (editingId) userData.userId = editingId;
        await App.fetch(url, { method, body: JSON.stringify(userData) });
        modalOverlay.classList.remove('active');
        App.success(editingId ? 'تم التعديل بنجاح' : 'تمت الإضافة بنجاح');
        loadUsers();
    } catch (error) {
        // Error shown by App.fetch
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
    }
});

function editUser(id) {
    const user = usersList.find(u => u.userId === id);
    if (!user) {
        App.error('المستخدم غير موجود');
        return;
    }
    editingId = id;
    modalTitle.textContent = 'تعديل مستخدم';
    resetModal();
    document.getElementById('usernameInput').value = user.username;
    document.getElementById('passwordInput').value = '';
    document.getElementById('staffIdInput').value = user.staffId || '';
    document.getElementById('isActiveInput').value = user.isActive ? 'true' : 'false';
    if (user.staffId) {
        staffIdInput.dispatchEvent(new Event('input'));
    } else {
        staffTypeDisplay.textContent = '—';
        roleInput.value = '';
        submitBtn.disabled = false;
    }
    modalOverlay.classList.add('active');
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
loadUsers();
