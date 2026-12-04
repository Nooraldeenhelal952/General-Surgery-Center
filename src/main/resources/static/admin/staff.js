/* ═══ Helpers ═══ */
const escapeHtml = (window.App && App.escapeHtml) ? App.escapeHtml : (s => String(s ?? ''));
const toDateInput = v => v ? String(v).slice(0, 10) : '';

const staffTypeMap = {
    'ADMIN': 'اداري',
    'ACCOUNTANT': 'محاسب',
    'RECEPTIONIST': 'استقبال',
    'STOREKEEPER': 'أمين مخزن',
    'OPERATIONS_NURSE': 'ممرض عمليات',
    'OPERATIONS_CLEANER': 'عامل عمليات',
    'ANESTHESIA_TECH': 'فني تخدير',
    'WARD_NURSE': 'ممرض داخلي',
    'WARD_CLEANER': 'عامل داخلي'
};
const displayStaffType = type => staffTypeMap[type] || type;

const qualificationMap = {
    'BELOW_SECONDARY': 'أقل من ثانوية',
    'SECONDARY': 'ثانوية عامة',
    'DIPLOMA': 'دبلوم',
    'BACHELOR': 'بكالوريوس',
    'MASTER': 'ماجستير',
    'DOCTORATE': 'دكتوراه',
    'OTHER': 'أخرى'
};
const displayQualification = q => qualificationMap[q] || '—';

function getStaffTypeBadgeClass(type) {
    return type === 'ANESTHESIA_TECH' ? 'role-badge role-anesthesia-tech' : 'role-badge';
}

function fmtSalary(v) {
    if (v === null || v === undefined) {
        return '<span class="salary-cell empty">—</span>';
    }
    return `<span class="salary-cell">${Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>`;
}

function fmtAge(age) {
    if (age === null || age === undefined) {
        return '<span class="salary-cell empty">—</span>';
    }
    return `<span class="age-cell">${age} <small>سنة</small></span>`;
}

function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/* ═══ State ═══ */
let staffList = [];
let salaryMap = {};
let editingId = null;
let originalSalary = null;
const API_BASE = '/api/admin';

function showSkeleton() {
    document.getElementById('tableBody').innerHTML =
        Array(5).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton"></div></td>'.repeat(13)}</tr>`
        ).join('');
}

/* ═══ Advanced Search Toggle ═══ */
const advancedToggle = document.getElementById('advancedToggle');
const advancedSection = document.getElementById('advancedSection');
const advancedCount = document.getElementById('advancedCount');

const ADVANCED_KEY = 'staff_advanced_open';
if (localStorage.getItem(ADVANCED_KEY) === 'true') {
    advancedSection.classList.add('open');
    advancedToggle.classList.add('open');
}

advancedToggle.addEventListener('click', () => {
    const isOpen = advancedSection.classList.toggle('open');
    advancedToggle.classList.toggle('open', isOpen);
    localStorage.setItem(ADVANCED_KEY, isOpen);
});

const advancedFieldIds = [
    'searchQualification', 'searchFromAge', 'searchToAge', 'searchSyndicate',
    'searchEmergencyName', 'searchEmergencyPhone',
    'searchHireDateFrom', 'searchHireDateTo', 'searchLicenseFrom', 'searchLicenseTo'
];

function updateAdvancedCount() {
    const count = advancedFieldIds.reduce((acc, id) => {
        const el = document.getElementById(id);
        return acc + (el && el.value.trim() !== '' ? 1 : 0);
    }, 0);
    advancedCount.textContent = count;
    advancedCount.classList.toggle('visible', count > 0);
}

advancedFieldIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('input', updateAdvancedCount);
        el.addEventListener('change', updateAdvancedCount);
    }
});

/* ═══ Load Staff ═══ */
async function loadStaff() {
    showSkeleton();
    try {
        staffList = (await App.fetch(`${API_BASE}/staff/all`))?.content || [];
        salaryMap = {};
        staffList.forEach(s => {
            if (s.currentSalary) salaryMap[s.staffId] = s.currentSalary;
        });
        renderTable(staffList);
    } catch (error) {
        document.getElementById('tableBody').innerHTML =
            `<tr><td colspan="13" style="text-align:center;padding:2rem;color:var(--danger);">
                ${escapeHtml(error.message || 'فشل تحميل البيانات')}
            </td></tr>`;
        App.error(error.message || 'فشل تحميل البيانات');
    }
}

function renderTable(list) {
    const tbody = document.getElementById('tableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="13" style="text-align:center;padding:3rem;">
            <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
            لا توجد بيانات
        </td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(staff => {
        const salary = salaryMap[staff.staffId] || staff.currentSalary;
        const emergency = staff.emergencyContactPhone
            ? `<span class="emergency-cell" title="${escapeHtml(staff.emergencyContactName || '')}">
                 ${escapeHtml(staff.emergencyContactPhone)}
               </span>`
            : '<span class="salary-cell empty">—</span>';

        return `
        <tr>
            <td>${staff.staffId}</td>
            <td>${escapeHtml(staff.staffFullName)}</td>
            <td>${escapeHtml(staff.staffPhone)}</td>
            <td>${escapeHtml(staff.staffNationalID)}</td>
            <td><span class="${getStaffTypeBadgeClass(staff.staffType)}">${displayStaffType(staff.staffType)}</span></td>
            <td class="qualification-cell">${displayQualification(staff.qualification)}</td>
            <td>${fmtAge(staff.age)}</td>
            <td>${emergency}</td>
            <td>${salary ? fmtSalary(salary.shiftMorningSalary) : '<span class="salary-cell empty">—</span>'}</td>
            <td>${salary ? fmtSalary(salary.shiftMidSalary) : '<span class="salary-cell empty">—</span>'}</td>
            <td>${salary ? fmtSalary(salary.shiftNightSalary) : '<span class="salary-cell empty">—</span>'}</td>
            <td>
                <label class="toggle-switch">
                    <input type="checkbox" ${staff.isActive ? 'checked' : ''} data-id="${staff.staffId}" class="status-toggle">
                    <span class="toggle-slider"></span>
                </label>
            </td>
            <td>
                <div class="action-btns">
                    <button class="btn-action btn-edit" data-id="${staff.staffId}" title="تعديل">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-action btn-hard-delete" data-id="${staff.staffId}" title="حذف نهائي">
                        <i class="fas fa-times-circle"></i>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');

    tbody.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', () => openEditModal(parseInt(btn.dataset.id)));
    });

    tbody.querySelectorAll('.btn-hard-delete').forEach(btn => {
        btn.addEventListener('click', () => hardDeleteStaff(parseInt(btn.dataset.id)));
    });

    tbody.querySelectorAll('.status-toggle').forEach(toggle => {
        toggle.addEventListener('change', async (e) => {
            const id = parseInt(e.target.dataset.id);
            const isActive = e.target.checked;
            const staff = staffList.find(s => s.staffId === id);
            if (!staff) return;

            const fullStaffData = {
                staffFullName: staff.staffFullName,
                staffPhone: staff.staffPhone,
                staffNationalID: staff.staffNationalID,
                staffAddress: staff.staffAddress || '',
                staffDateOfBirth: toDateInput(staff.staffDateOfBirth),
                staffGender: staff.staffGender,
                staffType: staff.staffType,
                isActive: isActive,
                qualification: staff.qualification || null,
                hireDate: toDateInput(staff.hireDate) || null,
                emergencyContactName: staff.emergencyContactName || null,
                emergencyContactPhone: staff.emergencyContactPhone || null,
                syndicateNumber: staff.syndicateNumber || null,
                licenseExpiryDate: toDateInput(staff.licenseExpiryDate) || null
            };

            staff.isActive = isActive;
            e.target.disabled = true;

            try {
                await App.fetch(`${API_BASE}/staff/update/${id}`, {
                    method: 'PUT',
                    body: JSON.stringify(fullStaffData)
                });
                App.success(`تم ${isActive ? 'تفعيل' : 'تعطيل'} الموظف`);
            } catch (error) {
                // ✅ رجّع الحالة لأصلها
                e.target.checked = !isActive;
                staff.isActive = !isActive;
                // ✅ عرض رسالة الخطأ
                App.error(error.message || `فشل ${isActive ? 'تفعيل' : 'تعطيل'} الموظف`);
            } finally {
                e.target.disabled = false;
            }
        });
    });
}

/* ═══ Hard Delete ═══ */
async function hardDeleteStaff(id) {
    const staff = staffList.find(s => s.staffId === id);
    const name = staff ? staff.staffFullName : `#${id}`;

    const ok = await App.confirm({
        title: 'تأكيد الحذف النهائي',
        html: `سيتم حذف الموظف <b style="color:#d33;">${escapeHtml(name)}</b> نهائياً!<br>
               <small style="color:#d33;">
                   سيتم حذف جميع سجلات الحضور والرواتب المرتبطة به،
                   وسيتم فصل حسابه من أي مستخدم مرتبط.<br>
                   لا يمكن التراجع عن هذه العملية.
               </small>`,
        confirmText: 'نعم، حذف نهائي',
        danger: true
    });

    if (!ok) return;

    try {
        await App.fetch(`${API_BASE}/staff/hard-delete/${id}`, { method: 'DELETE' });
        await loadStaff();
        App.success(`تم حذف الموظف "${escapeHtml(name)}" نهائياً`);
    } catch (err) {
        App.error(`فشل حذف الموظف: ${err.message || ''}`);
    }
}

/* ═══ Search ═══ */
document.getElementById('searchBtn').addEventListener('click', async () => {
    const params = new URLSearchParams();

    const id = document.getElementById('searchId').value.trim();
    const name = document.getElementById('searchName').value.trim();
    const phone = document.getElementById('searchPhone').value.trim();
    const nationalId = document.getElementById('searchNationalId').value.trim();
    const staffType = document.getElementById('searchStaffType').value;
    const status = document.getElementById('searchStatus').value;

    const qualification = document.getElementById('searchQualification').value;
    const fromAge = document.getElementById('searchFromAge').value.trim();
    const toAge = document.getElementById('searchToAge').value.trim();
    const syndicate = document.getElementById('searchSyndicate').value.trim();
    const emergencyName = document.getElementById('searchEmergencyName').value.trim();
    const emergencyPhone = document.getElementById('searchEmergencyPhone').value.trim();
    const hireDateFrom = document.getElementById('searchHireDateFrom').value;
    const hireDateTo = document.getElementById('searchHireDateTo').value;
    const licenseFrom = document.getElementById('searchLicenseFrom').value;
    const licenseTo = document.getElementById('searchLicenseTo').value;

    if (id) params.append('id', id);
    if (name) params.append('name', name);
    if (phone) params.append('phone', phone);
    if (nationalId) params.append('nationalId', nationalId);
    if (staffType) params.append('staffType', staffType);
    if (status !== '') params.append('isActive', status);

    if (qualification) params.append('qualification', qualification);
    if (fromAge) params.append('fromAge', fromAge);
    if (toAge) params.append('toAge', toAge);
    if (syndicate) params.append('syndicateNumber', syndicate);
    if (emergencyName) params.append('emergencyContactName', emergencyName);
    if (emergencyPhone) params.append('emergencyContactPhone', emergencyPhone);
    if (hireDateFrom) params.append('hireDateFrom', hireDateFrom);
    if (hireDateTo) params.append('hireDateTo', hireDateTo);
    if (licenseFrom) params.append('licenseExpiryFrom', licenseFrom);
    if (licenseTo) params.append('licenseExpiryTo', licenseTo);

    try {
        const data = (await App.fetch(`${API_BASE}/staff/search?${params.toString()}`))?.content || [];

        salaryMap = {};
        data.forEach(s => {
            if (s.currentSalary) salaryMap[s.staffId] = s.currentSalary;
        });

        staffList = data;
        renderTable(data);
    } catch (error) {
        // ✅ عرض رسالة الخطأ
        App.error(error.message || 'فشل البحث');
    }
});

document.getElementById('resetBtn').addEventListener('click', () => {
    document.querySelectorAll('.search-field input, .search-field select')
        .forEach(el => el.value = '');
    updateAdvancedCount();
    loadStaff();
});

/* ═══ Modal ═══ */
const modalOverlay = document.getElementById('modalOverlay');
const modalForm = document.getElementById('modalForm');
const modalTitle = document.getElementById('modalTitle');

function validateStaffData(data) {
    if (!data.staffFullName) return 'الاسم الكامل مطلوب';
    if (!data.staffPhone) return 'رقم الهاتف مطلوب';
    if (!data.staffPhone.match(/^01\d{9}$/)) return 'رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا';
    if (!data.staffNationalID) return 'الرقم القومي مطلوب';
    if (!data.staffNationalID.match(/^\d{14}$/)) return 'الرقم القومي يجب أن يتكون من 14 رقمًا';
    if (!data.staffDateOfBirth) return 'تاريخ الميلاد مطلوب';
    if (!data.staffGender) return 'النوع مطلوب';
    if (!data.staffType) return 'نوع الموظف مطلوب';
    return null;
}

function validateEmergencyPhone(value) {
    if (!value) return null;
    if (!value.match(/^01\d{9}$/)) {
        return 'رقم الطوارئ يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا';
    }
    return null;
}

function validateSalaryData() {
    const m = document.getElementById('salaryMorning').value.trim();
    const mid = document.getElementById('salaryMid').value.trim();
    const n = document.getElementById('salaryNight').value.trim();

    if (!m && !mid && !n) return null;
    if (!m || !mid || !n) {
        return 'يجب إدخال رواتب الشيفتات الثلاثة معاً أو تركهم فارغين';
    }

    const mVal = parseFloat(m);
    const midVal = parseFloat(mid);
    const nVal = parseFloat(n);

    if (isNaN(mVal) || mVal < 0) return 'راتب الشيفت الصباحي غير صالح';
    if (isNaN(midVal) || midVal < 0) return 'راتب الشيفت الوسطي غير صالح';
    if (isNaN(nVal) || nVal < 0) return 'راتب الشيفت المسائي غير صالح';

    const eff = document.getElementById('salaryEffectiveDate').value;
    if (eff) {
        const today = toLocalISO(new Date());
        if (eff > today) return 'تاريخ سريان الراتب لا يمكن أن يكون في المستقبل';
    }

    return null;
}

function resetSalaryInputs() {
    document.getElementById('salaryMorning').value = '';
    document.getElementById('salaryMid').value = '';
    document.getElementById('salaryNight').value = '';
    document.getElementById('salaryEffectiveDate').value = toLocalISO(new Date());
    originalSalary = null;
}

function resetExtraInputs() {
    document.getElementById('qualificationInput').value = '';
    document.getElementById('hireDateInput').value = '';
    document.getElementById('syndicateInput').value = '';
    document.getElementById('licenseExpiryInput').value = '';
    document.getElementById('emergencyNameInput').value = '';
    document.getElementById('emergencyPhoneInput').value = '';
}

document.getElementById('addBtn').addEventListener('click', () => {
    editingId = null;
    originalSalary = null;
    modalTitle.textContent = 'إضافة موظف';
    modalForm.reset();
    document.getElementById('genderInput').value = 'Male';
    document.getElementById('isActiveInput').value = 'true';
    resetExtraInputs();
    resetSalaryInputs();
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

    const staffType = document.getElementById('staffTypeSelect').value;
    if (!staffType) {
        App.error('يرجى اختيار نوع الموظف');
        return;
    }

    const qualification = document.getElementById('qualificationInput').value || null;
    const hireDate = document.getElementById('hireDateInput').value || null;
    const emergencyContactName = document.getElementById('emergencyNameInput').value.trim() || null;
    const emergencyContactPhone = document.getElementById('emergencyPhoneInput').value.trim() || null;
    const syndicateNumber = document.getElementById('syndicateInput').value.trim() || null;
    const licenseExpiryDate = document.getElementById('licenseExpiryInput').value || null;

    const staffData = {
        staffFullName: document.getElementById('nameInput').value.trim(),
        staffPhone: document.getElementById('phoneInput').value.trim(),
        staffNationalID: document.getElementById('nationalIdInput').value.trim(),
        staffAddress: document.getElementById('addressInput').value.trim(),
        staffDateOfBirth: document.getElementById('dobInput').value,
        staffGender: document.getElementById('genderInput').value,
        staffType: staffType,
        isActive: document.getElementById('isActiveInput').value === 'true',
        qualification,
        hireDate,
        emergencyContactName,
        emergencyContactPhone,
        syndicateNumber,
        licenseExpiryDate
    };

    const staffError = validateStaffData(staffData);
    if (staffError) { App.error(staffError); return; }

    const emergencyError = validateEmergencyPhone(emergencyContactPhone);
    if (emergencyError) { App.error(emergencyError); return; }

    const salaryError = validateSalaryData();
    if (salaryError) { App.error(salaryError); return; }

    const submitBtn = modalForm.querySelector('.btn-save');
    const originalBtnHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        const staffUrl = editingId
            ? `${API_BASE}/staff/update/${editingId}`
            : `${API_BASE}/staff/save`;
        const staffMethod = editingId ? 'PUT' : 'POST';

        // ✅ حفظ الموظف
        const savedStaff = await App.fetch(staffUrl, {
            method: staffMethod,
            body: JSON.stringify(staffData)
        });

        const staffId = editingId ? editingId : (savedStaff && savedStaff.staffId);

        // ✅ حفظ الراتب (لو موجود)
        const sM = document.getElementById('salaryMorning').value.trim();
        const sMid = document.getElementById('salaryMid').value.trim();
        const sN = document.getElementById('salaryNight').value.trim();
        const sD = document.getElementById('salaryEffectiveDate').value;

        const hasSalaryData = sM !== '' && sMid !== '' && sN !== '';

        const salaryChanged = !originalSalary ||
            String(originalSalary.m) !== sM ||
            String(originalSalary.mid) !== sMid ||
            String(originalSalary.n) !== sN ||
            (originalSalary.d || '') !== (sD || '');

        if (hasSalaryData && staffId && salaryChanged) {
            const salaryBody = {
                staffId: staffId,
                shiftMorningSalary: parseFloat(sM),
                shiftMidSalary: parseFloat(sMid),
                shiftNightSalary: parseFloat(sN),
                effectiveDate: sD || toLocalISO(new Date()),
                isCurrent: true
            };

            try {
                await App.fetch(`${API_BASE}/staff/salary`, {
                    method: 'POST',
                    body: JSON.stringify(salaryBody)
                });
            } catch (salaryErr) {
                // ✅ الموظف اتحفظ، بس الراتب فشل — رسالة منفصلة
                App.error(`تم حفظ الموظف، لكن فشل حفظ الراتب: ${salaryErr.message || ''}`);
                modalOverlay.classList.remove('active');
                loadStaff();
                return;
            }
        }

        modalOverlay.classList.remove('active');
        App.success(editingId ? 'تم التعديل بنجاح' : 'تمت الإضافة بنجاح');
        loadStaff();

    } catch (error) {
        // ✅ عرض رسالة الخطأ الحقيقية من السيرفر
        App.error(error.message || (editingId ? 'فشل تعديل الموظف' : 'فشل إضافة الموظف'));
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHTML;
    }
});

function openEditModal(id) {
    const staff = staffList.find(s => s.staffId === id);
    if (!staff) {
        App.error('الموظف غير موجود');
        return;
    }
    editingId = id;
    modalTitle.textContent = 'تعديل موظف';

    document.getElementById('nameInput').value = staff.staffFullName || '';
    document.getElementById('phoneInput').value = staff.staffPhone || '';
    document.getElementById('nationalIdInput').value = staff.staffNationalID || '';
    document.getElementById('addressInput').value = staff.staffAddress || '';
    document.getElementById('dobInput').value = toDateInput(staff.staffDateOfBirth);
    document.getElementById('genderInput').value = staff.staffGender || 'Male';
    document.getElementById('staffTypeSelect').value = staff.staffType || '';
    document.getElementById('isActiveInput').value = staff.isActive ? 'true' : 'false';

    document.getElementById('qualificationInput').value = staff.qualification || '';
    document.getElementById('hireDateInput').value = toDateInput(staff.hireDate);
    document.getElementById('syndicateInput').value = staff.syndicateNumber || '';
    document.getElementById('licenseExpiryInput').value = toDateInput(staff.licenseExpiryDate);

    document.getElementById('emergencyNameInput').value = staff.emergencyContactName || '';
    document.getElementById('emergencyPhoneInput').value = staff.emergencyContactPhone || '';

    const salary = salaryMap[id] || staff.currentSalary;
    if (salary) {
        const mVal = salary.shiftMorningSalary ?? '';
        const midVal = salary.shiftMidSalary ?? '';
        const nVal = salary.shiftNightSalary ?? '';
        const dVal = toDateInput(salary.effectiveDate) || toLocalISO(new Date());

        document.getElementById('salaryMorning').value = mVal;
        document.getElementById('salaryMid').value = midVal;
        document.getElementById('salaryNight').value = nVal;
        document.getElementById('salaryEffectiveDate').value = dVal;

        originalSalary = { m: mVal, mid: midVal, n: nVal, d: dVal };
    } else {
        resetSalaryInputs();
    }

    modalOverlay.classList.add('active');
}

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) { }
    finally { window.location.href = '../index.html'; }
});

/* ═══ Debounce بحث تلقائي ═══ */
(function attachAutoSearch() {
    let timer = null;
    const trigger = () => {
        clearTimeout(timer);
        timer = setTimeout(() => document.getElementById('searchBtn').click(), 450);
    };
    ['searchName', 'searchPhone', 'searchNationalId', 'searchSyndicate',
        'searchEmergencyName', 'searchEmergencyPhone'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', trigger);
        });
})();

/* ═══ Init ═══ */
loadStaff();