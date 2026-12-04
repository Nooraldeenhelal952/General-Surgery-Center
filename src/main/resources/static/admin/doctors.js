
const escapeHtml = App.escapeHtml;

const workStatusMap = { 'AVAILABLE': 'متاح', 'BUSY': 'مشغول' };
const workStatusReverse = { 'متاح': 'AVAILABLE', 'مشغول': 'BUSY' };
const displayWorkStatus = status => workStatusMap[status] || status;
const convertWorkStatusToEnglish = status => workStatusReverse[status] || status;

const doctorRoleMap = {
    'SURGEON': 'جراح',
    'ANESTHESIOLOGIST': 'طبيب تخدير'
};
const doctorRoleBadgeClass = role => {
    return role === 'ANESTHESIOLOGIST' ? 'role-anesthesiologist' : 'role-surgeon';
};
const displayDoctorRole = role => doctorRoleMap[role] || role || '—';

const genderMap = { 'Male': 'ذكر', 'Female': 'أنثى' };
const displayGender = g => genderMap[g] || '—';

const ANESTHESIA_SPEC_NAME = 'تخدير';

function licenseStatusHtml(expiryDate) {
    if (!expiryDate) {
        return '<span class="license-badge license-empty">—</span>';
    }
    const today = new Date(); today.setHours(0,0,0,0);
    const expiry = new Date(expiryDate); expiry.setHours(0,0,0,0);
    const diffDays = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
        return `<span class="license-badge license-expired" title="منتهي منذ ${Math.abs(diffDays)} يوم"><i class="fas fa-times-circle"></i> ${expiryDate}</span>`;
    } else if (diffDays <= 30) {
        return `<span class="license-badge license-expiring" title="ينتهي خلال ${diffDays} يوم"><i class="fas fa-exclamation-triangle"></i> ${expiryDate}</span>`;
    } else {
        return `<span class="license-badge license-valid" title="ساري"><i class="fas fa-check-circle"></i> ${expiryDate}</span>`;
    }
}

function successMsg(icon, title, subtitle = '') {
    return `<div style="display:flex;flex-direction:column;gap:4px;text-align:right;">
                <strong style="color:var(--success);font-size:0.95rem;">${icon} ${title}</strong>
                ${subtitle ? `<span style="font-size:0.8rem;color:var(--text-secondary);">${subtitle}</span>` : ''}
            </div>`;
}

/* ═══ Tabs ═══ */
const tabs = document.querySelectorAll('.tab-btn');
const tabContents = {
    doctors: document.getElementById('tabDoctors'),
    specializations: document.getElementById('tabSpecializations'),
    'surgery-types': document.getElementById('tabSurgeryTypes')
};
let currentTab = 'doctors';

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const tabName = tab.dataset.tab;
        currentTab = tabName;
        Object.values(tabContents).forEach(c => c.classList.remove('active'));
        if (tabName === 'doctors') {
            tabContents.doctors.classList.add('active');
            document.getElementById('tabActionText').textContent = 'إضافة طبيب';
            document.getElementById('tabActionBtn').onclick = () => openDoctorModal();
        } else if (tabName === 'specializations') {
            tabContents.specializations.classList.add('active');
            document.getElementById('tabActionText').textContent = 'إضافة تخصص';
            document.getElementById('tabActionBtn').onclick = () => openSpecModal();
        } else if (tabName === 'surgery-types') {
            tabContents['surgery-types'].classList.add('active');
            document.getElementById('tabActionText').textContent = 'إضافة نوع عملية';
            document.getElementById('tabActionBtn').onclick = () => openSurgeryTypeModal();
        }
    });
});
document.getElementById('tabActionBtn').onclick = () => openDoctorModal();

/* ═══ State ═══ */
let doctorsList = [];
let specializationsList = [];
let surgeryTypesList = [];
let editingDoctorId = null;
let editingSpecId = null;
let editingSurgeryTypeId = null;

function showSkeleton(tableId, cols) {
    document.getElementById(tableId).innerHTML =
        Array(5).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton"></div></td>'.repeat(cols)}</tr>`
        ).join('');
}

/* ═══ Specializations ═══ */
async function loadSpecializations() {
    showSkeleton('specTableBody', 4);
    try {
        // ✅ بعد الـ Pagination: نأخذ .content
        specializationsList = (await App.fetch('/api/admin/specializations/get-all'))?.content || [];
        renderSpecTable(specializationsList);
        populateSpecializationSelects();
    } catch (err) {
        document.getElementById('specTableBody').innerHTML =
            `<tr><td colspan="4" style="text-align:center;padding:2rem;color:var(--danger);">${escapeHtml(err.message)}</td></tr>`;
    }
}

function renderSpecTable(list) {
    const tbody = document.getElementById('specTableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;padding:3rem;">
            <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
            لا توجد تخصصات
        </td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(spec => `
        <tr>
            <td>${spec.id}</td>
            <td>${escapeHtml(spec.name)}</td>
            <td><span class="status-badge ${spec.isActive ? 'badge-active' : 'badge-inactive'}">${spec.isActive ? 'نشط' : 'غير نشط'}</span></td>
            <td>
                <div class="action-btns">
                    <button class="btn-action btn-edit" onclick="openSpecEditModal(${spec.id})"><i class="fas fa-edit"></i></button>
                    <label class="toggle-switch" title="تفعيل/تعطيل">
                        <input type="checkbox" ${spec.isActive ? 'checked' : ''} data-id="${spec.id}" class="spec-status-toggle">
                        <span class="toggle-slider"></span>
                    </label>
                    <button class="btn-action btn-hard-delete" onclick="hardDeleteSpec(${spec.id})" title="حذف نهائي"><i class="fas fa-times-circle"></i></button>
                </div>
            </td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.spec-status-toggle').forEach(toggle => {
        toggle.addEventListener('change', async (e) => {
            const id = parseInt(e.target.dataset.id);
            const isActive = e.target.checked;
            e.target.disabled = true;
            try {
                await App.fetch(`/api/admin/specializations/toggle-status/${id}`, { method: 'PATCH' });
                const spec = specializationsList.find(s => s.id === id);
                if (spec) spec.isActive = isActive;
                App.success(`تم ${isActive ? 'تفعيل' : 'تعطيل'} التخصص`);
            } catch (err) {
                e.target.checked = !isActive;
                App.error(err.message);
            } finally {
                e.target.disabled = false;
            }
        });
    });
}

function populateSpecializationSelects() {
    const searchSelect = document.getElementById('searchDoctorSpecialization');
    const currentSearchVal = searchSelect.value;
    searchSelect.innerHTML = '<option value="">الكل</option>';
    specializationsList.forEach(spec => {
        const opt = document.createElement('option');
        opt.value = spec.id;
        opt.textContent = spec.name;
        searchSelect.appendChild(opt);
    });
    if (currentSearchVal && specializationsList.some(s => s.id == currentSearchVal)) {
        searchSelect.value = currentSearchVal;
    }

    const formSelect = document.getElementById('doctorSpecializationInput');
    const currentFormVal = formSelect.value;
    formSelect.innerHTML = '';
    specializationsList.forEach(spec => {
        const opt = document.createElement('option');
        opt.value = spec.id;
        opt.textContent = spec.name;
        formSelect.appendChild(opt);
    });
    if (currentFormVal && specializationsList.some(s => s.id == currentFormVal)) {
        formSelect.value = currentFormVal;
    } else if (specializationsList.length > 0) {
        formSelect.value = specializationsList[0].id;
    }

    populateSurgeryTypeSpecializationSelects();
}

/* ═══ Doctors ═══ */
async function loadDoctors() {
    showSkeleton('doctorTableBody', 11);
    try {
        // ✅ بعد الـ Pagination: نأخذ .content
        doctorsList = (await App.fetch('/api/admin/doctors/get-all'))?.content || [];
        renderDoctorTable(doctorsList);
    } catch (err) {
        document.getElementById('doctorTableBody').innerHTML =
            `<tr><td colspan="11" style="text-align:center;padding:2rem;color:var(--danger);">${escapeHtml(err.message)}</td></tr>`;
    }
}

function renderDoctorTable(list) {
    const tbody = document.getElementById('doctorTableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="11" style="text-align:center;padding:3rem;">
            <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
            لا يوجد أطباء
        </td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(doc => `
        <tr>
            <td>${doc.doctorId}</td>
            <td>${escapeHtml(doc.doctorFullName)}</td>
            <td>${escapeHtml(doc.doctorPhone)}</td>
            <td>${escapeHtml(doc.doctorNationalID)}</td>
            <td><span class="${doctorRoleBadgeClass(doc.doctorRole)}">${displayDoctorRole(doc.doctorRole)}</span></td>
            <td><span class="role-badge">${doc.specialization ? escapeHtml(doc.specialization.name) : 'غير محدد'}</span></td>
            <td>${escapeHtml(doc.syndicateNumber) || '<span style="color:var(--text-muted);">—</span>'}</td>
            <td>${licenseStatusHtml(doc.licenseExpiryDate)}</td>
            <td><span class="status-badge ${doc.workStatus === 'AVAILABLE' ? 'status-available' : 'status-busy'}">${displayWorkStatus(doc.workStatus)}</span></td>
            <td>
                <label class="toggle-switch">
                    <input type="checkbox" ${doc.isActive ? 'checked' : ''} data-id="${doc.doctorId}" class="doctor-status-toggle">
                    <span class="toggle-slider"></span>
                </label>
            </td>
            <td>
                <div class="action-btns">
                    <button class="btn-action btn-edit" onclick="openDoctorEditModal(${doc.doctorId})"><i class="fas fa-edit"></i></button>
                    <button class="btn-action btn-hard-delete" onclick="hardDeleteDoctor(${doc.doctorId})" title="حذف نهائي"><i class="fas fa-times-circle"></i></button>
                </div>
            </td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.doctor-status-toggle').forEach(toggle => {
        toggle.addEventListener('change', async (e) => {
            const id = parseInt(e.target.dataset.id);
            const isActive = e.target.checked;
            e.target.disabled = true;
            try {
                await App.fetch(`/api/admin/doctors/toggle-status/${id}`, { method: 'PATCH' });
                const doctor = doctorsList.find(d => d.doctorId === id);
                if (doctor) doctor.isActive = isActive;
                App.success(`تم ${isActive ? 'تفعيل' : 'تعطيل'} الطبيب`);
            } catch (err) {
                e.target.checked = !isActive;
                App.error(err.message);
            } finally {
                e.target.disabled = false;
            }
        });
    });
}

/* ═══ Doctor Search ═══ */
document.getElementById('searchDoctorBtn').addEventListener('click', () => {
    const id = document.getElementById('searchDoctorId').value;
    const name = document.getElementById('searchDoctorName').value.trim();
    const phone = document.getElementById('searchDoctorPhone').value.trim();
    const nationalId = document.getElementById('searchDoctorNationalId').value.trim();
    const role = document.getElementById('searchDoctorRole').value;
    const specId = document.getElementById('searchDoctorSpecialization').value;
    const workStatusArabic = document.getElementById('searchDoctorWorkStatus').value;
    const workStatus = workStatusArabic ? convertWorkStatusToEnglish(workStatusArabic) : '';
    const status = document.getElementById('searchDoctorStatus').value;

    const filtered = doctorsList.filter(doc => {
        if (id && doc.doctorId != id) return false;
        if (name && !doc.doctorFullName.includes(name)) return false;
        if (phone && !doc.doctorPhone.includes(phone)) return false;
        if (nationalId && !doc.doctorNationalID.includes(nationalId)) return false;
        if (role && doc.doctorRole !== role) return false;
        if (specId && doc.specialization && doc.specialization.id != specId) return false;
        if (workStatus && doc.workStatus !== workStatus) return false;
        if (status !== '' && doc.isActive !== (status === 'true')) return false;
        return true;
    });
    renderDoctorTable(filtered);
});

document.getElementById('resetDoctorBtn').addEventListener('click', () => {
    document.querySelectorAll('#doctorSearchPanel input, #doctorSearchPanel select').forEach(el => el.value = '');
    loadDoctors();
});

/* ═══ Spec Search ═══ */
document.getElementById('searchSpecBtn').addEventListener('click', async () => {
    const id = document.getElementById('searchSpecId').value;
    const name = document.getElementById('searchSpecName').value.trim();
    const status = document.getElementById('searchSpecStatus').value;
    const params = new URLSearchParams();
    if (id) params.append('id', id);
    if (name) params.append('name', name);
    if (status !== '') params.append('isActive', status);
    try {
        // ✅ بعد الـ Pagination: نأخذ .content
        const data = await App.fetch('/api/admin/specializations/search?' + params.toString());
        renderSpecTable(data?.content || []);
    } catch (err) {
        App.error(err.message);
    }
});

document.getElementById('resetSpecBtn').addEventListener('click', () => {
    document.querySelectorAll('#specializationSearchPanel input, #specializationSearchPanel select').forEach(el => el.value = '');
    loadSpecializations();
});

/* ═══ Doctor Modal ═══ */
const doctorModalOverlay = document.getElementById('doctorModalOverlay');
const doctorModalForm = document.getElementById('doctorModalForm');
const doctorModalTitle = document.getElementById('doctorModalTitle');
const doctorRoleInput = document.getElementById('doctorRoleInput');
const doctorRoleHint = document.getElementById('doctorRoleHint');

function handleDoctorRoleChange() {
    const role = doctorRoleInput.value;
    const specSelect = document.getElementById('doctorSpecializationInput');

    if (role === 'ANESTHESIOLOGIST') {
        doctorRoleHint.innerHTML = '<i class="fas fa-info-circle"></i><span>طبيب التخدير يشارك في العمليات فقط</span>';
        const anesthesiaSpec = specializationsList.find(
            s => s.name && s.name.trim() === ANESTHESIA_SPEC_NAME
        );
        if (anesthesiaSpec) {
            specSelect.value = anesthesiaSpec.id;
        }
    } else {
        doctorRoleHint.innerHTML = '<i class="fas fa-info-circle"></i><span>الجراح يعمل كدكتور رئيسي في العمليات</span>';
    }
}
doctorRoleInput.addEventListener('change', handleDoctorRoleChange);

function openDoctorModal() {
    editingDoctorId = null;
    doctorModalTitle.textContent = 'إضافة طبيب';
    doctorModalForm.reset();

    // ✨ النوع: الافتراضي ذكر
    document.getElementById('doctorGenderInput').value = 'Male';
    document.getElementById('doctorSyndicateInput').value = '';
    document.getElementById('doctorHireDateInput').value = '';
    document.getElementById('doctorLicenseExpiryInput').value = '';
    document.getElementById('doctorEmergencyNameInput').value = '';
    document.getElementById('doctorEmergencyPhoneInput').value = '';

    doctorRoleInput.value = 'SURGEON';
    handleDoctorRoleChange();
    document.getElementById('doctorWorkStatusInput').value = 'متاح';
    document.getElementById('doctorIsActiveInput').value = 'true';
    document.getElementById('doctorDobInput').value = '';
    if (specializationsList.length > 0) {
        document.getElementById('doctorSpecializationInput').value = specializationsList[0].id;
    }
    doctorModalOverlay.classList.add('active');
}

function openDoctorEditModal(id) {
    const doctor = doctorsList.find(d => d.doctorId === id);
    if (!doctor) { App.error('الطبيب غير موجود'); return; }
    editingDoctorId = id;
    doctorModalTitle.textContent = `تعديل بيانات الطبيب — ${doctor.doctorFullName || ''}`;

    document.getElementById('doctorNameInput').value = doctor.doctorFullName;
    document.getElementById('doctorPhoneInput').value = doctor.doctorPhone;
    document.getElementById('doctorNationalIdInput').value = doctor.doctorNationalID;
    document.getElementById('doctorAddressInput').value = doctor.doctorAddress || '';
    document.getElementById('doctorDobInput').value = doctor.doctorDateOfBirth;

    // ✨ النوع: لو الطبيب القديم ملهوش نوع، نرجع ذكر
    document.getElementById('doctorGenderInput').value = doctor.doctorGender || 'Male';

    doctorRoleInput.value = doctor.doctorRole || 'SURGEON';

    const specSelect = document.getElementById('doctorSpecializationInput');
    if (doctor.specialization && doctor.specialization.id) {
        if (!specializationsList.some(s => s.id === doctor.specialization.id)) {
            const opt = document.createElement('option');
            opt.value = doctor.specialization.id;
            opt.textContent = doctor.specialization.name || 'تخصص غير معروف';
            specSelect.appendChild(opt);
        }
        specSelect.value = doctor.specialization.id;
    } else if (specializationsList.length > 0) {
        specSelect.value = specializationsList[0].id;
    }
    document.getElementById('doctorWorkStatusInput').value = displayWorkStatus(doctor.workStatus);
    document.getElementById('doctorIsActiveInput').value = doctor.isActive ? 'true' : 'false';

    document.getElementById('doctorSyndicateInput').value = doctor.syndicateNumber || '';
    document.getElementById('doctorHireDateInput').value = doctor.hireDate || '';
    document.getElementById('doctorLicenseExpiryInput').value = doctor.licenseExpiryDate || '';

    document.getElementById('doctorEmergencyNameInput').value = doctor.emergencyContactName || '';
    document.getElementById('doctorEmergencyPhoneInput').value = doctor.emergencyContactPhone || '';

    handleDoctorRoleChange();
    doctorModalOverlay.classList.add('active');
}

document.getElementById('doctorModalClose').addEventListener('click', () =>
    doctorModalOverlay.classList.remove('active'));
doctorModalOverlay.addEventListener('click', e => {
    if (e.target === doctorModalOverlay) doctorModalOverlay.classList.remove('active');
});

doctorModalForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('doctorNameInput').value.trim();
    const phone = document.getElementById('doctorPhoneInput').value.trim();
    const nationalId = document.getElementById('doctorNationalIdInput').value.trim();
    const dob = document.getElementById('doctorDobInput').value;
    const role = doctorRoleInput.value;
    const specId = parseInt(document.getElementById('doctorSpecializationInput').value);
    // ✨ النوع: إجباري الآن
    const gender = document.getElementById('doctorGenderInput').value;

    if (!name || !phone || !nationalId || !dob) {
        App.error('يرجى ملء جميع الحقول المطلوبة');
        return;
    }
    // ✨ التحقق من النوع
    if (!gender) {
        App.error('يرجى اختيار النوع');
        return;
    }
    if (!phone.match(/^01[0-9]{9}$/)) {
        App.error('رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا');
        return;
    }
    if (!nationalId.match(/^[0-9]{14}$/)) {
        App.error('الرقم القومي يجب أن يتكون من 14 رقمًا');
        return;
    }
    if (role === 'SURGEON' && !specId) {
        App.error('يجب تحديد التخصص للجراح');
        return;
    }

    const emergencyPhone = document.getElementById('doctorEmergencyPhoneInput').value.trim();
    if (emergencyPhone && !emergencyPhone.match(/^01[0-9]{9}$/)) {
        App.error('رقم جهة الطوارئ يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا');
        return;
    }

    const doctorData = {
        doctorFullName: name,
        doctorPhone: phone,
        doctorNationalID: nationalId,
        doctorAddress: document.getElementById('doctorAddressInput').value.trim(),
        doctorDateOfBirth: dob,
        doctorRole: role,
        specialization: specId ? { id: specId } : null,
        workStatus: convertWorkStatusToEnglish(document.getElementById('doctorWorkStatusInput').value),
        isActive: document.getElementById('doctorIsActiveInput').value === 'true',
        // ✨ النوع: إجباري ومافيش null
        doctorGender: gender,
        syndicateNumber: document.getElementById('doctorSyndicateInput').value.trim() || null,
        hireDate: document.getElementById('doctorHireDateInput').value || null,
        licenseExpiryDate: document.getElementById('doctorLicenseExpiryInput').value || null,
        emergencyContactName: document.getElementById('doctorEmergencyNameInput').value.trim() || null,
        emergencyContactPhone: emergencyPhone || null
    };

    const url = editingDoctorId
        ? `/api/admin/doctors/update/${editingDoctorId}`
        : '/api/admin/doctors/save';
    const method = editingDoctorId ? 'PUT' : 'POST';

    const submitBtn = doctorModalForm.querySelector('.btn-save');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    const isEdit = !!editingDoctorId;

    try {
        const saved = await App.fetch(url, { method, body: JSON.stringify(doctorData) });
        doctorModalOverlay.classList.remove('active');

        const extras = [];
        extras.push(`👤 ${displayGender(gender)}`);
        if (doctorData.syndicateNumber) extras.push(`🏥 نقابة: ${doctorData.syndicateNumber}`);
        if (doctorData.licenseExpiryDate) extras.push(`📅 ترخيص حتى: ${doctorData.licenseExpiryDate}`);

        App.success(successMsg(
            isEdit ? '✏️' : '✅',
            isEdit
                ? `تم تعديل بيانات الطبيب "${saved?.doctorFullName || name}"`
                : `تم إضافة الطبيب "${saved?.doctorFullName || name}"`,
            `${displayDoctorRole(role)} • ${phone} • ${extras.join(' • ')}`
        ));

        loadDoctors();
    } catch (err) {
        App.error(`فشل ${isEdit ? 'تعديل' : 'إضافة'} الطبيب: ${err.message || ''}`);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

/* ═══ Spec Modal ═══ */
const specModalOverlay = document.getElementById('specModalOverlay');
const specModalForm = document.getElementById('specModalForm');
const specModalTitle = document.getElementById('specModalTitle');

function openSpecModal() {
    editingSpecId = null;
    specModalTitle.textContent = 'إضافة تخصص';
    specModalForm.reset();
    document.getElementById('specIsActiveInput').value = 'true';
    specModalOverlay.classList.add('active');
}

function openSpecEditModal(id) {
    const spec = specializationsList.find(s => s.id === id);
    if (!spec) { App.error('التخصص غير موجود'); return; }
    editingSpecId = id;
    specModalTitle.textContent = `تعديل تخصص — ${spec.name || ''}`;
    document.getElementById('specNameInput').value = spec.name;
    document.getElementById('specIsActiveInput').value = spec.isActive ? 'true' : 'false';
    specModalOverlay.classList.add('active');
}

document.getElementById('specModalClose').addEventListener('click', () =>
    specModalOverlay.classList.remove('active'));
specModalOverlay.addEventListener('click', e => {
    if (e.target === specModalOverlay) specModalOverlay.classList.remove('active');
});

specModalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('specNameInput').value.trim();
    if (!name) { App.error('يرجى إدخال اسم التخصص'); return; }
    const data = {
        name,
        isActive: document.getElementById('specIsActiveInput').value === 'true'
    };
    const url = editingSpecId
        ? `/api/admin/specializations/update/${editingSpecId}`
        : '/api/admin/specializations/save';
    const method = editingSpecId ? 'PUT' : 'POST';

    const submitBtn = specModalForm.querySelector('.btn-save');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    const isEdit = !!editingSpecId;

    try {
        const saved = await App.fetch(url, { method, body: JSON.stringify(data) });
        specModalOverlay.classList.remove('active');
        await loadSpecializations();
        await loadDoctors();
        App.success(successMsg(
            isEdit ? '✏️' : '✅',
            isEdit
                ? `تم تعديل التخصص "${saved?.name || name}"`
                : `تم إضافة التخصص "${saved?.name || name}"`,
            `#${saved?.id || '—'} • ${data.isActive ? 'نشط' : 'غير نشط'}`
        ));
    } catch (err) {
        App.error(`فشل ${isEdit ? 'تعديل' : 'إضافة'} التخصص: ${err.message || ''}`);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
    }
});

/* ═══ Delete Spec ═══ */
async function hardDeleteSpec(id) {
    const spec = specializationsList.find(s => s.id === id);
    const specName = spec ? spec.name : `#${id}`;

    const ok = await App.confirm({
        title: 'تأكيد الحذف النهائي',
        html: `سيتم حذف التخصص <b style="color:#d33;">"${escapeHtml(specName)}"</b> نهائياً من قاعدة البيانات!<br><small style="color:#d33;">لا يمكن التراجع!</small>`,
        confirmText: 'نعم، حذف نهائي',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/admin/specializations/hard-delete/${id}`, { method: 'DELETE' });
        await loadSpecializations();
        await loadDoctors();
        App.success(`🗑️ تم حذف التخصص "${specName}" نهائياً`);
    } catch (err) {
        App.error(`فشل حذف التخصص "${specName}": ${err.message || ''}`);
    }
}

/* ═══ Surgery Types ═══ */
async function loadSurgeryTypes() {
    showSkeleton('surgeryTypeTableBody', 5);
    try {
        // ملاحظة: /api/admin/surgery-types/get-all لسه بترجع List (مش متأثرة بالـ Pagination)
        surgeryTypesList = await App.fetch('/api/admin/surgery-types/get-all') || [];
        renderSurgeryTypeTable(surgeryTypesList);
    } catch (err) {
        document.getElementById('surgeryTypeTableBody').innerHTML =
            `<tr><td colspan="5" style="text-align:center;padding:2rem;color:var(--danger);">${escapeHtml(err.message)}</td></tr>`;
    }
}

function renderSurgeryTypeTable(list) {
    const tbody = document.getElementById('surgeryTypeTableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;padding:3rem;">
            <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
            لا توجد أنواع عمليات
        </td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(st => `
        <tr>
            <td>${st.surgeryTypeId}</td>
            <td>${escapeHtml(st.surgeryTypeName)}</td>
            <td><span class="role-badge">${escapeHtml(st.specializationName) || 'غير محدد'}</span></td>
            <td><span class="status-badge ${st.isActive ? 'badge-active' : 'badge-inactive'}">${st.isActive ? 'نشط' : 'غير نشط'}</span></td>
            <td>
                <div class="action-btns">
                    <button class="btn-action btn-edit" onclick="openSurgeryTypeEditModal(${st.surgeryTypeId})"><i class="fas fa-edit"></i></button>
                    <label class="toggle-switch" title="تفعيل/تعطيل">
                        <input type="checkbox" ${st.isActive ? 'checked' : ''} data-id="${st.surgeryTypeId}" class="surgery-type-status-toggle">
                        <span class="toggle-slider"></span>
                    </label>
                    <button class="btn-action btn-hard-delete" onclick="hardDeleteSurgeryType(${st.surgeryTypeId})" title="حذف نهائي"><i class="fas fa-times-circle"></i></button>
                </div>
            </td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.surgery-type-status-toggle').forEach(toggle => {
        toggle.addEventListener('change', async (e) => {
            const id = parseInt(e.target.dataset.id);
            const isActive = e.target.checked;
            e.target.disabled = true;
            try {
                await App.fetch(`/api/admin/surgery-types/toggle-status/${id}`, { method: 'PATCH' });
                const st = surgeryTypesList.find(s => s.surgeryTypeId === id);
                if (st) st.isActive = isActive;
                App.success(`تم ${isActive ? 'تفعيل' : 'تعطيل'} النوع`);
            } catch (err) {
                e.target.checked = !isActive;
                App.error(err.message);
            } finally {
                e.target.disabled = false;
            }
        });
    });
}

function populateSurgeryTypeSpecializationSelects() {
    const searchSelect = document.getElementById('searchSurgeryTypeSpecialization');
    const currentSearchVal = searchSelect.value;
    searchSelect.innerHTML = '<option value="">الكل</option>';
    specializationsList.forEach(spec => {
        const opt = document.createElement('option');
        opt.value = spec.id;
        opt.textContent = spec.name;
        searchSelect.appendChild(opt);
    });
    if (currentSearchVal && specializationsList.some(s => s.id == currentSearchVal)) {
        searchSelect.value = currentSearchVal;
    }

    const formSelect = document.getElementById('surgeryTypeSpecializationInput');
    const currentFormVal = formSelect.value;
    formSelect.innerHTML = '';
    specializationsList.forEach(spec => {
        const opt = document.createElement('option');
        opt.value = spec.id;
        opt.textContent = spec.name;
        formSelect.appendChild(opt);
    });
    if (currentFormVal && specializationsList.some(s => s.id == currentFormVal)) {
        formSelect.value = currentFormVal;
    } else if (specializationsList.length > 0) {
        formSelect.value = specializationsList[0].id;
    }
}

const surgeryTypeModalOverlay = document.getElementById('surgeryTypeModalOverlay');
const surgeryTypeModalForm = document.getElementById('surgeryTypeModalForm');
const surgeryTypeModalTitle = document.getElementById('surgeryTypeModalTitle');

function openSurgeryTypeModal() {
    editingSurgeryTypeId = null;
    surgeryTypeModalTitle.textContent = 'إضافة نوع عملية';
    surgeryTypeModalForm.reset();
    document.getElementById('surgeryTypeIsActiveInput').value = 'true';
    if (specializationsList.length > 0) {
        document.getElementById('surgeryTypeSpecializationInput').value = specializationsList[0].id;
    }
    surgeryTypeModalOverlay.classList.add('active');
}

function openSurgeryTypeEditModal(id) {
    const st = surgeryTypesList.find(s => s.surgeryTypeId === id);
    if (!st) { App.error('نوع العملية غير موجود'); return; }
    editingSurgeryTypeId = id;
    surgeryTypeModalTitle.textContent = `تعديل نوع عملية — ${st.surgeryTypeName || ''}`;
    document.getElementById('surgeryTypeNameInput').value = st.surgeryTypeName;
    document.getElementById('surgeryTypeSpecializationInput').value = st.specializationId;
    document.getElementById('surgeryTypeIsActiveInput').value = st.isActive ? 'true' : 'false';
    surgeryTypeModalOverlay.classList.add('active');
}

document.getElementById('surgeryTypeModalClose').addEventListener('click', () =>
    surgeryTypeModalOverlay.classList.remove('active'));
surgeryTypeModalOverlay.addEventListener('click', e => {
    if (e.target === surgeryTypeModalOverlay) surgeryTypeModalOverlay.classList.remove('active');
});

surgeryTypeModalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('surgeryTypeNameInput').value.trim();
    const specId = parseInt(document.getElementById('surgeryTypeSpecializationInput').value);
    if (!name || !specId) { App.error('يرجى ملء جميع الحقول المطلوبة'); return; }
    const data = {
        surgeryTypeName: name,
        specializationId: specId,
        isActive: document.getElementById('surgeryTypeIsActiveInput').value === 'true'
    };
    const url = editingSurgeryTypeId
        ? `/api/admin/surgery-types/update/${editingSurgeryTypeId}`
        : '/api/admin/surgery-types/save';
    const method = editingSurgeryTypeId ? 'PUT' : 'POST';

    const submitBtn = surgeryTypeModalForm.querySelector('.btn-save');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    const isEdit = !!editingSurgeryTypeId;

    try {
        const saved = await App.fetch(url, { method, body: JSON.stringify(data) });
        surgeryTypeModalOverlay.classList.remove('active');
        await loadSurgeryTypes();
        App.success(successMsg(
            isEdit ? '✏️' : '✅',
            isEdit
                ? `تم تعديل نوع العملية "${saved?.surgeryTypeName || name}"`
                : `تم إضافة نوع العملية "${saved?.surgeryTypeName || name}"`,
            `${saved?.specializationName || ''} • ${data.isActive ? 'نشط' : 'غير نشط'}`
        ));
    } catch (err) {
        App.error(`فشل ${isEdit ? 'تعديل' : 'إضافة'} نوع العملية: ${err.message || ''}`);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
    }
});

async function hardDeleteSurgeryType(id) {
    const st = surgeryTypesList.find(s => s.surgeryTypeId === id);
    const stName = st ? st.surgeryTypeName : `#${id}`;

    const ok = await App.confirm({
        title: 'تأكيد الحذف النهائي',
        html: `سيتم حذف نوع العملية <b style="color:#d33;">"${escapeHtml(stName)}"</b> نهائياً من قاعدة البيانات!`,
        confirmText: 'نعم، حذف نهائي',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/admin/surgery-types/hard-delete/${id}`, { method: 'DELETE' });
        await loadSurgeryTypes();
        App.success(`🗑️ تم حذف نوع العملية "${stName}" نهائياً`);
    } catch (err) {
        App.error(`فشل حذف نوع العملية "${stName}": ${err.message || ''}`);
    }
}

document.getElementById('searchSurgeryTypeBtn').addEventListener('click', () => {
    const id = document.getElementById('searchSurgeryTypeId').value;
    const name = document.getElementById('searchSurgeryTypeName').value.trim();
    const specId = document.getElementById('searchSurgeryTypeSpecialization').value;
    const status = document.getElementById('searchSurgeryTypeStatus').value;

    const filtered = surgeryTypesList.filter(st => {
        if (id && st.surgeryTypeId != id) return false;
        if (name && !st.surgeryTypeName.includes(name)) return false;
        if (specId && st.specializationId != specId) return false;
        if (status !== '' && st.isActive !== (status === 'true')) return false;
        return true;
    });
    renderSurgeryTypeTable(filtered);
});

document.getElementById('resetSurgeryTypeBtn').addEventListener('click', () => {
    document.querySelectorAll('#surgeryTypeSearchPanel input, #surgeryTypeSearchPanel select').forEach(el => el.value = '');
    loadSurgeryTypes();
});

async function hardDeleteDoctor(id) {
    const doctor = doctorsList.find(d => d.doctorId === id);
    const docName = doctor ? doctor.doctorFullName : `#${id}`;

    const ok = await App.confirm({
        title: 'تأكيد الحذف النهائي',
        html: `سيتم حذف الطبيب <b style="color:#d33;">"${escapeHtml(docName)}"</b> نهائياً من قاعدة البيانات!<br><small style="color:#d33;">لا يمكن التراجع!</small>`,
        confirmText: 'نعم، حذف نهائي',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/admin/doctors/hard-delete/${id}`, { method: 'DELETE' });
        await loadDoctors();
        App.success(`🗑️ تم حذف الطبيب "${docName}" نهائياً`);
    } catch (err) {
        App.error(`فشل حذف الطبيب "${docName}": ${err.message || ''}`);
    }
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        doctorModalOverlay.classList.remove('active');
        specModalOverlay.classList.remove('active');
        surgeryTypeModalOverlay.classList.remove('active');
    }
});

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
async function init() {
    await loadSpecializations();
    await loadDoctors();
    await loadSurgeryTypes();
}
init();
