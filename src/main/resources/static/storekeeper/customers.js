const escapeHtml = App.escapeHtml;
const PHONE_RE = /^01[0-9]{9}$/;
const NATIONAL_ID_RE = /^[0-9]{14}$/;

/* ═══ STATE ═══ */
let currentPage = 0;
const pageSize = 20;
let totalPages = 0;
let totalElements = 0;
let editingCustomerId = null;

/* ═══ VALIDATION HELPERS ═══ */
function validatePhoneLive(inputEl, errEl) {
    const v = inputEl.value.trim();
    if (v === '') {
        inputEl.classList.remove('invalid');
        errEl.textContent = '';
        return true;
    }
    if (!PHONE_RE.test(v)) {
        inputEl.classList.add('invalid');
        errEl.textContent = 'لازم يبدأ بـ 01 ويكون 11 رقم بالظبط';
        return false;
    }
    inputEl.classList.remove('invalid');
    errEl.textContent = '';
    return true;
}

function validateNationalIdLive(inputEl, errEl) {
    const v = inputEl.value.trim();
    if (v === '') {
        inputEl.classList.remove('invalid');
        errEl.textContent = '';
        return true;
    }
    if (!NATIONAL_ID_RE.test(v)) {
        inputEl.classList.add('invalid');
        errEl.textContent = 'لازم يكون 14 رقم بالظبط';
        return false;
    }
    inputEl.classList.remove('invalid');
    errEl.textContent = '';
    return true;
}

/* ═══ ✅ إصلاح: Server-side pagination بفلاتر منفصلة (AND) ═══ */
async function loadCustomers(page = 0) {
    const tbody = document.getElementById('customersBody');
    tbody.innerHTML = '<tr><td colspan="7" class="empty-row">جاري التحميل...</td></tr>';

    const name = document.getElementById('searchName').value.trim();
    const phone = document.getElementById('searchPhone').value.trim();
    const nationalId = document.getElementById('searchNationalId').value.trim();

    const params = new URLSearchParams({
        page,
        size: pageSize,
        sort: 'name,asc'
    });
    // ✅ كل فلتر منفصل — يدعم AND
    if (name) params.append('name', name);
    if (phone) params.append('phone', phone);
    if (nationalId) params.append('nationalId', nationalId);

    try {
        const data = await App.fetch(`/api/customers/paged?${params.toString()}`);
        currentPage = data.number ?? page;
        totalPages = data.totalPages ?? 1;
        totalElements = data.totalElements ?? 0;
        renderList(data.content || []);
        renderPagination();
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-row" style="color:var(--danger);">فشل التحميل: ${escapeHtml(e.message)}</td></tr>`;
        document.getElementById('customersPagination').innerHTML = '';
    }
}

function renderList(items) {
    const tbody = document.getElementById('customersBody');
    if (!items.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="empty-row">
            <i class="fas fa-users" style="font-size:2rem;color:var(--text-muted);display:block;margin-bottom:0.5rem;"></i>
            لا يوجد عملاء
        </td></tr>`;
        return;
    }

    const start = currentPage * pageSize;
    tbody.innerHTML = items.map((c, idx) => `
        <tr>
            <td>${start + idx + 1}</td>
            <td><strong>${escapeHtml(c.name) || '-'}</strong></td>
            <td>${escapeHtml(c.phone) || '-'}</td>
            <td style="font-family:monospace;">${escapeHtml(c.nationalId) || '-'}</td>
            <td>${escapeHtml(c.address) || '-'}</td>
            <td>${escapeHtml(c.notes) || '-'}</td>
            <td>
                <button class="btn-edit-sm"
                        data-customer-id="${c.customerId}">
                    <i class="fas fa-edit"></i> تعديل
                </button>
                <button class="btn-danger-sm"
                        data-customer-id="${c.customerId}"
                        data-customer-name="${escapeHtml(c.name || '')}">
                    <i class="fas fa-trash"></i> حذف
                </button>
            </td>
        </tr>
    `).join('');

    // ✅ إصلاح: event delegation بدل inline onclick
    tbody.querySelectorAll('.btn-edit-sm[data-customer-id]').forEach(btn => {
        btn.addEventListener('click', () => {
            openCustomerModal(parseInt(btn.dataset.customerId));
        });
    });
    tbody.querySelectorAll('.btn-danger-sm[data-customer-id]').forEach(btn => {
        btn.addEventListener('click', () => {
            deleteCustomer(
                parseInt(btn.dataset.customerId),
                btn.dataset.customerName
            );
        });
    });
}

function renderPagination() {
    const container = document.getElementById('customersPagination');
    container.innerHTML = '';
    if (totalPages <= 1) return;

    const prev = document.createElement('button');
    prev.innerHTML = '<i class="fas fa-chevron-right"></i>';
    prev.disabled = currentPage === 0;
    prev.onclick = () => loadCustomers(currentPage - 1);
    container.appendChild(prev);

    const start = Math.max(0, currentPage - 2);
    const end = Math.min(totalPages - 1, currentPage + 2);

    if (start > 0) {
        const first = document.createElement('button');
        first.textContent = '1';
        first.onclick = () => loadCustomers(0);
        container.appendChild(first);
        if (start > 1) {
            const dots = document.createElement('span');
            dots.textContent = '...';
            dots.className = 'pagination-info';
            container.appendChild(dots);
        }
    }
    for (let i = start; i <= end; i++) {
        const btn = document.createElement('button');
        btn.textContent = i + 1;
        if (i === currentPage) btn.classList.add('active');
        btn.onclick = () => loadCustomers(i);
        container.appendChild(btn);
    }
    if (end < totalPages - 1) {
        if (end < totalPages - 2) {
            const dots = document.createElement('span');
            dots.textContent = '...';
            dots.className = 'pagination-info';
            container.appendChild(dots);
        }
        const last = document.createElement('button');
        last.textContent = totalPages;
        last.onclick = () => loadCustomers(totalPages - 1);
        container.appendChild(last);
    }

    const next = document.createElement('button');
    next.innerHTML = '<i class="fas fa-chevron-left"></i>';
    next.disabled = currentPage >= totalPages - 1;
    next.onclick = () => loadCustomers(currentPage + 1);
    container.appendChild(next);

    const info = document.createElement('span');
    info.className = 'pagination-info';
    info.textContent = `صفحة ${currentPage + 1} من ${totalPages} (${totalElements} عميل)`;
    container.appendChild(info);
}

function applyFilter(page = 0) {
    loadCustomers(page);
}

function resetSearch() {
    document.getElementById('searchName').value = '';
    document.getElementById('searchPhone').value = '';
    document.getElementById('searchNationalId').value = '';
    loadCustomers(0);
}

/* ═══ MODAL ═══ */
async function openCustomerModal(customerId = null) {
    editingCustomerId = customerId;
    const titleEl = document.getElementById('customerModalTitle');

    // reset errors
    document.getElementById('custPhoneErr').textContent = '';
    document.getElementById('custNationalIdErr').textContent = '';
    document.getElementById('custPhone').classList.remove('invalid');
    document.getElementById('custNationalId').classList.remove('invalid');

    if (customerId) {
        try {
            const c = await App.fetch(`/api/customers/${customerId}`);
            titleEl.textContent = `تعديل عميل #${customerId}`;
            document.getElementById('custName').value = c.name || '';
            document.getElementById('custPhone').value = c.phone || '';
            document.getElementById('custNationalId').value = c.nationalId || '';
            document.getElementById('custAddress').value = c.address || '';
            document.getElementById('custNotes').value = c.notes || '';
        } catch (e) {
            App.error('فشل تحميل بيانات العميل');
            return;
        }
    } else {
        titleEl.textContent = 'عميل جديد';
        document.getElementById('custName').value = '';
        document.getElementById('custPhone').value = '';
        document.getElementById('custNationalId').value = '';
        document.getElementById('custAddress').value = '';
        document.getElementById('custNotes').value = '';
    }
    document.getElementById('customerModal').classList.add('active');
    setTimeout(() => document.getElementById('custName').focus(), 150);
}

function closeCustomerModal() {
    document.getElementById('customerModal').classList.remove('active');
    editingCustomerId = null;
}

async function saveCustomer() {
    const name = document.getElementById('custName').value.trim();
    const phone = document.getElementById('custPhone').value.trim();
    const nationalId = document.getElementById('custNationalId').value.trim();
    const address = document.getElementById('custAddress').value.trim();
    const notes = document.getElementById('custNotes').value.trim();

    if (!name) { App.error('اسم العميل مطلوب'); return; }

    const phoneOk = validatePhoneLive(
        document.getElementById('custPhone'),
        document.getElementById('custPhoneErr')
    );
    const natIdOk = validateNationalIdLive(
        document.getElementById('custNationalId'),
        document.getElementById('custNationalIdErr')
    );
    if (!phoneOk || !natIdOk) {
        App.error('يوجد أخطاء في البيانات — راجع الحقول المظللة');
        return;
    }

    const payload = {
        name: name,
        phone: phone || null,
        nationalId: nationalId || null,
        address: address || null,
        notes: notes || null
    };

    const wasEditing = !!editingCustomerId;
    const savedId = editingCustomerId;
    const targetPage = wasEditing ? currentPage : 0;

    try {
        if (wasEditing) {
            await App.fetch(`/api/customers/${savedId}`, {
                method: 'PUT',
                body: JSON.stringify(payload)
            });
            App.success('✅ تم تعديل بيانات العميل');
        } else {
            await App.fetch('/api/customers', {
                method: 'POST',
                body: JSON.stringify(payload)
            });
            App.success('✅ تم إضافة العميل');
        }
        closeCustomerModal();
        loadCustomers(targetPage);
    } catch (e) {
        App.error('فشل الحفظ: ' + e.message);
    }
}

async function deleteCustomer(customerId, customerName) {
    const ok = await App.confirm({
        title: 'تأكيد الحذف',
        html: `هل أنت متأكد من حذف العميل <b>"${escapeHtml(customerName || '#' + customerId)}"</b>؟<br><br><span style="color:#bf616a;font-weight:700;">لا يمكن التراجع عن هذه العملية.</span>`,
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!ok) return;

    try {
        await App.fetch(`/api/customers/${customerId}`, { method: 'DELETE' });
        App.success('✅ تم حذف العميل');
        const targetPage = (currentPage > 0) ? currentPage : 0;
        loadCustomers(targetPage);
    } catch (e) {
        await Swal.fire({
            icon: 'error',
            title: 'تعذّر الحذف',
            html: `<div style="text-align:right;direction:rtl;font-size:0.95rem;">${escapeHtml(e.message || 'فشل الحذف')}</div>`,
            confirmButtonText: 'حسناً'
        });
    }
}

/* ═══ LIVE VALIDATION BINDING ═══ */
const custPhoneInput = document.getElementById('custPhone');
const custPhoneErr = document.getElementById('custPhoneErr');
const custNatIdInput = document.getElementById('custNationalId');
const custNatIdErr = document.getElementById('custNationalIdErr');

custPhoneInput.addEventListener('input', () => {
    custPhoneInput.value = custPhoneInput.value.replace(/\D/g, '').slice(0, 11);
    validatePhoneLive(custPhoneInput, custPhoneErr);
});
custNatIdInput.addEventListener('input', () => {
    custNatIdInput.value = custNatIdInput.value.replace(/\D/g, '').slice(0, 14);
    validateNationalIdLive(custNatIdInput, custNatIdErr);
});

/* ═══ OVERLAY CLICK ═══ */
document.getElementById('customerModal').addEventListener('click', function(e) {
    if (e.target === this) closeCustomerModal();
});

/* ═══ ENTER KEY + LIVE SEARCH ═══ */
['searchName', 'searchPhone', 'searchNationalId'].forEach(id => {
    document.getElementById(id).addEventListener('keypress', e => {
        if (e.key === 'Enter') applyFilter(0);
    });
});

let searchTimeout;
['searchName', 'searchPhone', 'searchNationalId'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => applyFilter(0), 400);
    });
});

/* ═══ LOGOUT ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ INIT ═══ */
loadCustomers(0);