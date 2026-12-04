/* ═══ Helpers ═══ */
    const escapeHtml = App.escapeHtml;

    function getPatientId(p) {
        if (!p) return null;
        return p.patientId ?? p.patientID ?? p.id ?? null;
    }

    function findPatientById(id) {
        return patientsList.find(x => getPatientId(x) === id);
    }

    function normalizePhone(v) {
        if (v === null || v === undefined) return '';
        return String(v).replace(/\D/g, '');
    }

    function contactsEqual(a, b) {
        if (!a || !b) return false;
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) {
            if ((a[i].fullName || '') !== (b[i].fullName || '')) return false;
            if (normalizePhone(a[i].phone) !== normalizePhone(b[i].phone)) return false;
            if ((a[i].address || '') !== (b[i].address || '')) return false;
        }
        return true;
    }

    function successMsg(icon, title, subtitle = '') {
        return `<div style="display:flex;flex-direction:column;gap:4px;text-align:right;">
                    <strong style="color:var(--success);font-size:0.95rem;">${icon} ${title}</strong>
                    ${subtitle ? `<span style="font-size:0.8rem;color:var(--text-secondary);">${subtitle}</span>` : ''}
                </div>`;
    }

    function patientLabel(p) {
        if (!p) return '—';
        const id = getPatientId(p);
        return `${escapeHtml(p.patientFullName) || '—'}${id ? ` (#${id})` : ''}`;
    }

    const genderMap = { 'Male': 'ذكر', 'Female': 'أنثى' };
    const displayGender = g => genderMap[g] || g;

    const bloodTypeMap = {
        'A_POSITIVE': 'A+', 'A_NEGATIVE': 'A-',
        'B_POSITIVE': 'B+', 'B_NEGATIVE': 'B-',
        'AB_POSITIVE': 'AB+', 'AB_NEGATIVE': 'AB-',
        'O_POSITIVE': 'O+', 'O_NEGATIVE': 'O-',
        'UNKNOWN': '؟'
    };
    const displayBloodType = b => bloodTypeMap[b] || null;

    const maritalStatusMap = {
        'SINGLE': 'أعزب', 'MARRIED': 'متزوج',
        'DIVORCED': 'مطلق', 'WIDOWED': 'أرمل'
    };
    const displayMaritalStatus = m => maritalStatusMap[m] || '—';

    function formatDate(dateStr) { return dateStr || ''; }

    /* ═══ Total Count Badge ═══ */
    function updateTotalBadge(count, isLoading = false) {
        const badge = document.getElementById('totalPatientsBadge');
        const numEl = document.getElementById('totalPatientsCount');
        if (!badge || !numEl) return;
        numEl.textContent = count ?? 0;
        badge.classList.toggle('loading', isLoading);
    }

    /* ═══ State ═══ */
    let patientsList = [];
    let editingId = null;
    let currentAllergies = [];
    let currentChronicDiseases = [];
    let originalPatientData = null;
    const API_BASE = '/api/admin/patients';

    /* ═══ Pagination State ═══ */
    let currentPage = 0;
    let pageSize = 50;
    let totalPages = 0;
    let totalElements = 0;
    let currentMode = 'list'; // 'list' | 'search'

    /* ═══ Advanced Search Toggle ═══ */
    const advancedToggle = document.getElementById('advancedToggle');
    const advancedSection = document.getElementById('advancedSection');
    const advancedCount = document.getElementById('advancedCount');

    const ADVANCED_KEY = 'patients_advanced_open';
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
        'searchBloodType', 'searchMaritalStatus', 'searchOccupation',
        'searchFromAge', 'searchToAge', 'searchAllergy',
        'searchChronicDisease', 'searchGuardianName'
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

    function showSkeleton() {
        const tbody = document.getElementById('tableBody');
        tbody.innerHTML = Array(5).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton"></div></td>'.repeat(13)}</tr>`
        ).join('');
    }

    /* ═══ Load Patients — Paginated ═══ */
    async function loadPatients(page = 0) {
        updateTotalBadge(totalElements, true);
        showSkeleton();
        currentMode = 'list';
        try {
            const res = await App.fetch(
                `${API_BASE}/all/paged?page=${page}&size=${pageSize}&sortBy=patientID&sortDir=DESC`
            );
            patientsList = res.content || [];
            currentPage = res.number ?? page;
            totalPages = res.totalPages ?? 1;
            totalElements = res.totalElements ?? 0;
            updateTotalBadge(totalElements);
            renderTable(patientsList);
            renderPagination();
        } catch (err) {
            updateTotalBadge(0);
            document.getElementById('tableBody').innerHTML =
                `<tr><td colspan="13" style="text-align:center;padding:2rem;color:var(--danger);">
                    فشل تحميل البيانات: ${escapeHtml(err.message || '')}
                </td></tr>`;
            document.getElementById('paginationBar').classList.remove('visible');
        }
    }

    /* ═══ Search — Paginated ═══ */
    async function runSearch(page = 0) {
        updateTotalBadge(totalElements, true);
        showSkeleton();
        currentMode = 'search';

        const params = new URLSearchParams();
        const id = document.getElementById('searchPatientId').value.trim();
        const name = document.getElementById('searchName').value.trim();
        const phone = document.getElementById('searchPhone').value.trim();
        const nationalId = document.getElementById('searchNationalId').value.trim();
        const dob = document.getElementById('searchDob').value;
        const gender = document.getElementById('searchGender').value;
        const status = document.getElementById('searchStatus').value;

        const bloodType = document.getElementById('searchBloodType').value;
        const maritalStatus = document.getElementById('searchMaritalStatus').value;
        const occupation = document.getElementById('searchOccupation').value.trim();
        const fromAge = document.getElementById('searchFromAge').value.trim();
        const toAge = document.getElementById('searchToAge').value.trim();
        const allergy = document.getElementById('searchAllergy').value.trim();
        const chronicDisease = document.getElementById('searchChronicDisease').value.trim();
        const guardianName = document.getElementById('searchGuardianName').value.trim();

        if (id) params.append('id', id);
        if (name) params.append('name', name);
        if (phone) params.append('phone', phone);
        if (nationalId) params.append('nationalId', nationalId);
        if (dob) params.append('dateOfBirth', dob);
        if (gender) params.append('gender', gender);
        if (status !== '') params.append('isActive', status);

        if (bloodType) params.append('bloodType', bloodType);
        if (maritalStatus) params.append('maritalStatus', maritalStatus);
        if (occupation) params.append('occupation', occupation);
        if (fromAge) params.append('fromAge', fromAge);
        if (toAge) params.append('toAge', toAge);
        if (allergy) params.append('allergy', allergy);
        if (chronicDisease) params.append('chronicDisease', chronicDisease);
        if (guardianName) params.append('guardianName', guardianName);

        params.append('page', page);
        params.append('size', pageSize);
        params.append('sortBy', 'patientID');
        params.append('sortDir', 'DESC');

        try {
            const res = await App.fetch(`${API_BASE}/search/paged?${params.toString()}`);
            patientsList = res.content || [];
            currentPage = res.number ?? page;
            totalPages = res.totalPages ?? 1;
            totalElements = res.totalElements ?? 0;
            updateTotalBadge(totalElements);
            renderTable(patientsList);
            renderPagination();

            if (totalElements === 0) {
                App.info('لا توجد نتائج مطابقة للبحث');
            } else {
                App.success(successMsg(
                    '🔍',
                    `تم العثور على ${totalElements} مريض`,
                    `الصفحة ${currentPage + 1} من ${totalPages}`
                ));
            }
        } catch (err) {
            updateTotalBadge(0);
            document.getElementById('tableBody').innerHTML =
                `<tr><td colspan="13" style="text-align:center;padding:2rem;color:var(--danger);">
                    فشل البحث: ${escapeHtml(err.message || '')}
                </td></tr>`;
            document.getElementById('paginationBar').classList.remove('visible');
        }
    }

    /* ═══ Reload current page (used after save/delete) ═══ */
    function reloadCurrentPage() {
        const targetPage = currentPage;
        if (currentMode === 'search') {
            runSearch(targetPage);
        } else {
            loadPatients(targetPage);
        }
    }

    /* ═══ Render Pagination ═══ */
    function renderPagination() {
        const bar = document.getElementById('paginationBar');

        if (totalElements === 0) {
            bar.classList.remove('visible');
            return;
        }
        bar.classList.add('visible');

        const from = currentPage * pageSize + 1;
        const to = Math.min((currentPage + 1) * pageSize, totalElements);

        document.getElementById('pFrom').textContent = from;
        document.getElementById('pTo').textContent = to;
        document.getElementById('pTotal').textContent = totalElements;

        document.getElementById('firstPage').disabled = currentPage === 0;
        document.getElementById('prevPage').disabled = currentPage === 0;
        document.getElementById('nextPage').disabled = currentPage >= totalPages - 1;
        document.getElementById('lastPage').disabled = currentPage >= totalPages - 1;

        // أرقام الصفحات (5 حوالين الحالية)
        const pageNumbers = document.getElementById('pageNumbers');
        const start = Math.max(0, currentPage - 2);
        const end = Math.min(totalPages - 1, currentPage + 2);
        let html = '';
        for (let i = start; i <= end; i++) {
            html += `<button class="btn-page ${i === currentPage ? 'active' : ''}"
                        data-page="${i}">${i + 1}</button>`;
        }
        pageNumbers.innerHTML = html;

        pageNumbers.querySelectorAll('.btn-page').forEach(btn =>
            btn.addEventListener('click', () => {
                const p = parseInt(btn.dataset.page);
                currentMode === 'search' ? runSearch(p) : loadPatients(p);
            })
        );
    }

    /* ═══ Pagination Listeners ═══ */
    document.getElementById('firstPage').addEventListener('click', () => {
        currentMode === 'search' ? runSearch(0) : loadPatients(0);
    });
    document.getElementById('prevPage').addEventListener('click', () => {
        if (currentPage > 0) {
            currentMode === 'search' ? runSearch(currentPage - 1) : loadPatients(currentPage - 1);
        }
    });
    document.getElementById('nextPage').addEventListener('click', () => {
        if (currentPage < totalPages - 1) {
            currentMode === 'search' ? runSearch(currentPage + 1) : loadPatients(currentPage + 1);
        }
    });
    document.getElementById('lastPage').addEventListener('click', () => {
        if (totalPages > 0) {
            const last = totalPages - 1;
            currentMode === 'search' ? runSearch(last) : loadPatients(last);
        }
    });
    document.getElementById('pageSizeSelect').addEventListener('change', (e) => {
        pageSize = parseInt(e.target.value) || 50;
        currentMode === 'search' ? runSearch(0) : loadPatients(0);
    });

    /* ═══ Render Table ═══ */
    function renderTable(list) {
        const tbody = document.getElementById('tableBody');
        if (!list || list.length === 0) {
            tbody.innerHTML = `<tr><td colspan="13" style="text-align:center;padding:3rem;">
                <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
                لا يوجد مرضى
            </td></tr>`;
            return;
        }

        tbody.innerHTML = list.map(p => {
            const pid = getPatientId(p);
            // دعم PatientSummaryDTO (counts) و PatientResponseDTO (arrays)
            const allergyCount = p.allergyCount ?? (p.allergies || []).length;
            const chronicCount = p.chronicDiseaseCount ?? (p.chronicDiseases || []).length;
            const contactsCount = p.emergencyContactsCount ?? (p.emergencyContacts || []).length;

            const genderClass = p.patientGender === 'Male' ? 'gender-male' : 'gender-female';
            const bloodType = displayBloodType(p.bloodType);
            const bloodHtml = bloodType
                ? `<span class="blood-badge">${bloodType}</span>`
                : `<span class="blood-badge unknown">—</span>`;

            const ageHtml = p.age !== null && p.age !== undefined
                ? `<span class="age-cell ${p.isMinor ? 'minor' : ''}">${p.age} <small>سنة</small></span>`
                : '<span style="color:var(--text-muted);">—</span>';

            const allergiesHtml = allergyCount > 0
                ? `<span class="allergy-badge"><i class="fas fa-exclamation-triangle"></i> ${allergyCount}</span>`
                : `<span class="allergy-badge none">—</span>`;

            const diseasesHtml = chronicCount > 0
                ? `<span class="disease-badge"><i class="fas fa-notes-medical"></i> ${chronicCount}</span>`
                : `<span style="color:var(--text-muted);">—</span>`;

            return `
            <tr>
                <td>${pid}</td>
                <td>${escapeHtml(p.patientFullName)}</td>
                <td>${escapeHtml(p.patientPhone)}</td>
                <td>${escapeHtml(p.patientNationalID)}</td>
                <td>${bloodHtml}</td>
                <td>${ageHtml}</td>
                <td><span class="role-badge ${genderClass}">${displayGender(p.patientGender)}</span></td>
                <td class="occupation-cell">${escapeHtml(p.occupation) || '—'}</td>
                <td>${allergiesHtml}</td>
                <td>${diseasesHtml}</td>
                <td>${contactsCount > 0 ? `<span class="role-badge">${contactsCount} جهة</span>` : '—'}</td>
                <td>
                    <label class="toggle-switch">
                        <input type="checkbox" ${p.isActive ? 'checked' : ''} data-id="${pid}" class="patient-status-toggle">
                        <span class="toggle-slider"></span>
                    </label>
                </td>
                <td>
                    <div class="action-btns">
                        <button class="btn-action btn-view" data-id="${pid}" title="عرض التفاصيل"><i class="fas fa-eye"></i></button>
                        <button class="btn-action btn-edit" data-id="${pid}" title="تعديل"><i class="fas fa-edit"></i></button>
                        <button class="btn-action btn-hard-delete" data-id="${pid}" title="حذف نهائي"><i class="fas fa-times-circle"></i></button>
                    </div>
                </td>
            </tr>`;
        }).join('');

        tbody.querySelectorAll('.btn-view').forEach(btn =>
            btn.addEventListener('click', () => openViewModal(parseInt(btn.dataset.id))));
        tbody.querySelectorAll('.btn-edit').forEach(btn =>
            btn.addEventListener('click', () => openEditModal(parseInt(btn.dataset.id))));
        tbody.querySelectorAll('.patient-status-toggle').forEach(toggle => {
            toggle.addEventListener('change', async (e) => {
                const id = parseInt(e.target.dataset.id);
                const isActive = e.target.checked;
                const p = findPatientById(id);
                const label = patientLabel(p);
                e.target.disabled = true;
                try {
                    await App.fetch(`${API_BASE}/toggle-status/${id}`, { method: 'PATCH' });
                    if (p) p.isActive = isActive;
                    App.success(successMsg(
                        isActive ? '✅' : '⏸️',
                        `تم ${isActive ? 'تفعيل' : 'تعطيل'} المريض`,
                        label
                    ));
                } catch (err) {
                    e.target.checked = !isActive;
                    App.error(`فشل تغيير حالة المريض ${label}: ${err.message || ''}`);
                } finally {
                    e.target.disabled = false;
                }
            });
        });
        tbody.querySelectorAll('.btn-hard-delete').forEach(btn =>
            btn.addEventListener('click', () => hardDeletePatient(parseInt(btn.dataset.id))));
    }

    /* ═══ Search Button ═══ */
    document.getElementById('searchBtn').addEventListener('click', () => runSearch(0));

    // Enter في حقول البحث
    ['searchPatientId', 'searchName', 'searchPhone', 'searchNationalId'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); runSearch(0); }
        });
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        document.querySelectorAll('.search-field input, .search-field select').forEach(el => el.value = '');
        updateAdvancedCount();
        loadPatients(0);
    });

    /* ═══ View Modal — يجيب التفاصيل الكاملة من API ═══ */
    const viewModalOverlay = document.getElementById('viewModalOverlay');
    const viewContent = document.getElementById('viewContent');

    async function openViewModal(id) {
        viewContent.innerHTML = '<div class="empty-state" style="padding:2rem;text-align:center;color:var(--text-muted);"><i class="fas fa-spinner fa-spin" style="font-size:2rem;"></i><p style="margin-top:0.5rem;">جاري التحميل...</p></div>';
        viewModalOverlay.classList.add('active');

        let p;
        try {
            p = await App.fetch(`${API_BASE}/${id}`);
        } catch (err) {
            viewContent.innerHTML = `<div style="text-align:center;padding:2rem;color:var(--danger);">
                <i class="fas fa-exclamation-circle" style="font-size:2rem;"></i>
                <p style="margin-top:0.5rem;">فشل تحميل التفاصيل: ${escapeHtml(err.message || '')}</p>
            </div>`;
            return;
        }

        const pid = getPatientId(p);
        const genderClass = p.patientGender === 'Male' ? 'gender-male' : 'gender-female';
        const bloodType = displayBloodType(p.bloodType);

        let emergencyHtml = '';
        if (p.emergencyContacts && p.emergencyContacts.length > 0) {
            emergencyHtml = `
                <div class="view-emergency-list">
                    ${p.emergencyContacts.map(c => `
                        <div class="view-emergency-card">
                            <div>
                                <div class="view-label">الاسم</div>
                                <div class="view-value">${escapeHtml(c.fullName) || '—'}</div>
                            </div>
                            <div>
                                <div class="view-label">الهاتف</div>
                                <div class="view-value">${escapeHtml(c.phone) || '—'}</div>
                            </div>
                            <div class="full">
                                <div class="view-label">العنوان</div>
                                <div class="view-value ${!c.address ? 'empty' : ''}">${escapeHtml(c.address) || 'لا يوجد عنوان'}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>`;
        } else {
            emergencyHtml = `<div class="view-value empty">لا توجد جهات اتصال طوارئ مسجلة</div>`;
        }

        const allergies = p.allergies || [];
        const allergiesHtml = allergies.length > 0
            ? `<div class="view-tag-list">${allergies.map(a => `<span class="view-tag allergy"><i class="fas fa-exclamation-triangle"></i> ${escapeHtml(a)}</span>`).join('')}</div>`
            : `<span class="view-tag empty">لا توجد حساسية مسجلة</span>`;

        const diseases = p.chronicDiseases || [];
        const diseasesHtml = diseases.length > 0
            ? `<div class="view-tag-list">${diseases.map(d => `<span class="view-tag disease"><i class="fas fa-notes-medical"></i> ${escapeHtml(d)}</span>`).join('')}</div>`
            : `<span class="view-tag empty">لا توجد أمراض مزمنة مسجلة</span>`;

        const hasGuardian = p.guardianName || p.guardianPhone;
        const guardianHtml = hasGuardian ? `
            <div class="view-item"><div class="view-label">اسم ولي الأمر</div><div class="view-value">${escapeHtml(p.guardianName) || '—'}</div></div>
            <div class="view-item"><div class="view-label">رقم ولي الأمر</div><div class="view-value">${escapeHtml(p.guardianPhone) || '—'}</div></div>
            <div class="view-item"><div class="view-label">صلة القرابة</div><div class="view-value">${escapeHtml(p.guardianRelation) || '—'}</div></div>
        ` : `<div class="view-item full"><div class="view-value empty">لا يوجد ولي أمر مسجل</div></div>`;

        viewContent.innerHTML = `
            <div class="view-section">
                <div class="view-section-title"><i class="fas fa-user"></i> المعلومات الأساسية</div>
                <div class="view-grid">
                    <div class="view-item">
                        <div class="view-label">رقم المريض</div>
                        <div class="view-value">#${pid}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">الحالة</div>
                        <div class="view-value">
                            <span class="view-status-badge ${p.isActive ? 'view-status-active' : 'view-status-inactive'}">
                                <i class="fas ${p.isActive ? 'fa-check-circle' : 'fa-times-circle'}"></i>
                                ${p.isActive ? 'نشط' : 'غير نشط'}
                            </span>
                        </div>
                    </div>
                    <div class="view-item full">
                        <div class="view-label">الاسم الكامل</div>
                        <div class="view-value">${escapeHtml(p.patientFullName) || '—'}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">النوع</div>
                        <div class="view-value"><span class="role-badge ${genderClass}">${displayGender(p.patientGender)}</span></div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">تاريخ الميلاد</div>
                        <div class="view-value">${formatDate(p.patientDateOfBirth) || '—'}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">العمر</div>
                        <div class="view-value">${p.age !== null && p.age !== undefined ? `${p.age} سنة` : '—'} ${p.isMinor ? ' (قاصر)' : ''}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">فصيلة الدم</div>
                        <div class="view-value">${bloodType ? `<span class="blood-badge">${bloodType}</span>` : '<span class="view-tag empty">غير محددة</span>'}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">الحالة الاجتماعية</div>
                        <div class="view-value">${displayMaritalStatus(p.maritalStatus)}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">المهنة</div>
                        <div class="view-value ${!p.occupation ? 'empty' : ''}">${escapeHtml(p.occupation) || 'غير محددة'}</div>
                    </div>
                </div>
            </div>

            <div class="view-section">
                <div class="view-section-title"><i class="fas fa-address-card"></i> معلومات التواصل</div>
                <div class="view-grid">
                    <div class="view-item">
                        <div class="view-label">الهاتف</div>
                        <div class="view-value">${escapeHtml(p.patientPhone) || '—'}</div>
                    </div>
                    <div class="view-item">
                        <div class="view-label">الرقم القومي</div>
                        <div class="view-value">${escapeHtml(p.patientNationalID) || '—'}</div>
                    </div>
                    <div class="view-item full">
                        <div class="view-label">العنوان</div>
                        <div class="view-value ${!p.patientAddress ? 'empty' : ''}">${escapeHtml(p.patientAddress) || 'لا يوجد عنوان مسجل'}</div>
                    </div>
                </div>
            </div>

            <div class="view-section">
                <div class="view-section-title"><i class="fas fa-heartbeat"></i> المعلومات الطبية</div>
                <div class="view-grid">
                    <div class="view-item full">
                        <div class="view-label">الحساسية (${allergies.length})</div>
                        ${allergiesHtml}
                    </div>
                    <div class="view-item full" style="margin-top:0.5rem;">
                        <div class="view-label">الأمراض المزمنة (${diseases.length})</div>
                        ${diseasesHtml}
                    </div>
                </div>
            </div>

            <div class="view-section">
                <div class="view-section-title"><i class="fas fa-user-shield"></i> ولي الأمر</div>
                <div class="view-grid">${guardianHtml}</div>
            </div>

            <div class="view-section">
                <div class="view-section-title"><i class="fas fa-phone-volume"></i> جهات اتصال الطوارئ (${p.emergencyContacts ? p.emergencyContacts.length : 0})</div>
                ${emergencyHtml}
            </div>

            ${p.notes ? `
            <div class="view-section">
                <div class="view-section-title"><i class="fas fa-sticky-note"></i> ملاحظات</div>
                <div class="view-value">${escapeHtml(p.notes)}</div>
            </div>
            ` : ''}
        `;
    }

    document.getElementById('viewModalClose').addEventListener('click', () => viewModalOverlay.classList.remove('active'));
    viewModalOverlay.addEventListener('click', (e) => { if (e.target === viewModalOverlay) viewModalOverlay.classList.remove('active'); });

    /* ═══ Modal Add/Edit ═══ */
    const modalOverlay = document.getElementById('modalOverlay');
    const modalForm = document.getElementById('modalForm');
    const modalTitle = document.getElementById('modalTitle');
    const emergencyContainer = document.getElementById('emergencyContainer');
    const allergiesContainer = document.getElementById('allergiesContainer');
    const chronicDiseasesContainer = document.getElementById('chronicDiseasesContainer');

    function renderAllergies() {
        allergiesContainer.innerHTML = currentAllergies.map((a, i) =>
            `<span class="list-item allergy">
                <i class="fas fa-exclamation-triangle"></i>
                ${escapeHtml(a)}
                <button type="button" onclick="removeAllergy(${i})"><i class="fas fa-times"></i></button>
            </span>`
        ).join('');
    }
    function addAllergy() {
        const input = document.getElementById('allergyInput');
        const v = input.value.trim();
        if (!v) return;
        if (currentAllergies.includes(v)) { App.warning('هذه الحساسية مضافة بالفعل'); return; }
        currentAllergies.push(v);
        input.value = '';
        renderAllergies();
    }
    window.removeAllergy = (i) => {
        currentAllergies.splice(i, 1);
        renderAllergies();
    };
    document.getElementById('addAllergyBtn').addEventListener('click', addAllergy);
    document.getElementById('allergyInput').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); addAllergy(); }
    });

    function renderChronicDiseases() {
        chronicDiseasesContainer.innerHTML = currentChronicDiseases.map((d, i) =>
            `<span class="list-item disease">
                <i class="fas fa-notes-medical"></i>
                ${escapeHtml(d)}
                <button type="button" onclick="removeChronic(${i})"><i class="fas fa-times"></i></button>
            </span>`
        ).join('');
    }
    function addChronic() {
        const input = document.getElementById('chronicDiseaseInput');
        const v = input.value.trim();
        if (!v) return;
        if (currentChronicDiseases.includes(v)) { App.warning('هذا المرض مضاف بالفعل'); return; }
        currentChronicDiseases.push(v);
        input.value = '';
        renderChronicDiseases();
    }
    window.removeChronic = (i) => {
        currentChronicDiseases.splice(i, 1);
        renderChronicDiseases();
    };
    document.getElementById('addChronicBtn').addEventListener('click', addChronic);
    document.getElementById('chronicDiseaseInput').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); addChronic(); }
    });

    function createEmergencyRow(contact = null) {
        const div = document.createElement('div');
        div.className = 'emergency-row';
        div.innerHTML = `
            <input type="text" placeholder="الاسم" class="emergency-name" value="${contact?.fullName || ''}">
            <input type="text" placeholder="الهاتف" maxlength="11" class="emergency-phone" value="${contact?.phone || ''}">
            <input type="text" placeholder="العنوان" class="emergency-address" value="${contact?.address || ''}">
            <button type="button" class="btn-remove-emergency" title="حذف"><i class="fas fa-times"></i></button>
        `;
        div.querySelector('.btn-remove-emergency').addEventListener('click', () => div.remove());
        return div;
    }

    document.getElementById('addEmergencyBtn').addEventListener('click', () => {
        emergencyContainer.appendChild(createEmergencyRow());
    });

    document.getElementById('addBtn').addEventListener('click', () => {
        editingId = null;
        originalPatientData = null;
        modalTitle.textContent = 'إضافة مريض';
        modalForm.reset();
        emergencyContainer.innerHTML = '';
        currentAllergies = [];
        currentChronicDiseases = [];
        renderAllergies();
        renderChronicDiseases();
        document.getElementById('genderInput').value = 'Male';
        document.getElementById('isActiveInput').value = 'true';
        document.getElementById('bloodTypeInput').value = '';
        document.getElementById('maritalStatusInput').value = '';
        modalOverlay.classList.add('active');
    });

    document.getElementById('modalClose').addEventListener('click', () => modalOverlay.classList.remove('active'));
    modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) modalOverlay.classList.remove('active'); });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            modalOverlay.classList.remove('active');
            viewModalOverlay.classList.remove('active');
        }
    });

    /* ═══ Edit — يجيب التفاصيل الكاملة من API ═══ */
    async function openEditModal(id) {
        let p;
        try {
            p = await App.fetch(`${API_BASE}/${id}`);
        } catch (err) {
            App.error(`فشل تحميل بيانات المريض: ${err.message || ''}`);
            return;
        }

        editingId = id;

        originalPatientData = {
            patientPhone: p.patientPhone || '',
            guardianPhone: p.guardianPhone || '',
            emergencyContacts: (p.emergencyContacts || []).map(c => ({
                fullName: c.fullName || '',
                phone: c.phone || '',
                address: c.address || ''
            }))
        };

        modalTitle.textContent = `تعديل بيانات المريض — ${p.patientFullName || ''}`;

        document.getElementById('nameInput').value = p.patientFullName || '';
        document.getElementById('phoneInput').value = p.patientPhone || '';
        document.getElementById('nationalIdInput').value = p.patientNationalID || '';
        document.getElementById('addressInput').value = p.patientAddress || '';
        document.getElementById('dobInput').value = p.patientDateOfBirth || '';
        document.getElementById('genderInput').value = p.patientGender || 'Male';
        document.getElementById('isActiveInput').value = p.isActive ? 'true' : 'false';

        document.getElementById('bloodTypeInput').value = p.bloodType || '';
        document.getElementById('maritalStatusInput').value = p.maritalStatus || '';
        document.getElementById('occupationInput').value = p.occupation || '';
        document.getElementById('guardianNameInput').value = p.guardianName || '';
        document.getElementById('guardianPhoneInput').value = p.guardianPhone || '';
        document.getElementById('guardianRelationInput').value = p.guardianRelation || '';
        document.getElementById('notesInput').value = p.notes || '';

        currentAllergies = (p.allergies || []).slice();
        currentChronicDiseases = (p.chronicDiseases || []).slice();
        renderAllergies();
        renderChronicDiseases();

        emergencyContainer.innerHTML = '';
        if (p.emergencyContacts && p.emergencyContacts.length > 0) {
            p.emergencyContacts.forEach(c => emergencyContainer.appendChild(createEmergencyRow(c)));
        }

        modalOverlay.classList.add('active');
    }

    /* ═══ Validation ═══ */
    function validatePatientData(data, original) {
        if (!data.patientFullName || data.patientFullName.length < 3)
            return 'الاسم الكامل مطلوب (3 أحرف على الأقل)';
        if (data.patientFullName.length > 100)
            return 'الاسم لا يزيد عن 100 حرف';

        if (!data.patientPhone) return 'رقم الهاتف مطلوب';

        const patientPhoneChanged =
            !original || normalizePhone(data.patientPhone) !== normalizePhone(original.patientPhone);
        if (patientPhoneChanged && !normalizePhone(data.patientPhone).match(/^01\d{9}$/)) {
            return 'رقم الهاتف يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا (بدون مسافات أو شرطات)';
        }

        if (!data.patientNationalID) return 'الرقم القومي مطلوب';
        if (!data.patientNationalID.match(/^\d{14}$/)) return 'الرقم القومي يجب أن يتكون من 14 رقمًا';
        if (!data.patientDateOfBirth) return 'تاريخ الميلاد مطلوب';

        const dob = new Date(data.patientDateOfBirth);
        if (dob > new Date()) return 'تاريخ الميلاد لا يمكن أن يكون في المستقبل';
        if (!data.patientGender) return 'النوع مطلوب';

        if (data.guardianPhone) {
            const guardianChanged =
                !original || normalizePhone(data.guardianPhone) !== normalizePhone(original.guardianPhone);
            if (guardianChanged && !normalizePhone(data.guardianPhone).match(/^01\d{9}$/)) {
                return 'رقم ولي الأمر يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا';
            }
        }

        const contactsChanged =
            !original || !contactsEqual(data.emergencyContacts, original.emergencyContacts);

        if (contactsChanged) {
            for (let i = 0; i < data.emergencyContacts.length; i++) {
                const c = data.emergencyContacts[i];
                if (!c.fullName || c.fullName.length < 2) {
                    return `جهة الاتصال #${i + 1}: الاسم مطلوب`;
                }
                if (!normalizePhone(c.phone).match(/^01\d{9}$/)) {
                    return `جهة الاتصال #${i + 1}: رقم الهاتف غير صحيح (01xxxxxxxxx بدون مسافات)`;
                }
            }
        }

        return null;
    }

    /* ═══ Save ═══ */
    modalForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const emergencyContacts = [];
        let hasError = false;
        emergencyContainer.querySelectorAll('.emergency-row').forEach(row => {
            const fullName = row.querySelector('.emergency-name').value.trim();
            const phone = normalizePhone(row.querySelector('.emergency-phone').value);
            const address = row.querySelector('.emergency-address').value.trim();
            if (fullName || phone) {
                if (!fullName || !phone) { hasError = true; return; }
                emergencyContacts.push({ fullName, phone, address });
            }
        });

        if (hasError) {
            App.error('كل جهة اتصال طوارئ يجب أن تحتوي على الاسم والهاتف');
            return;
        }

        const patientData = {
            patientFullName: document.getElementById('nameInput').value.trim(),
            patientPhone: normalizePhone(document.getElementById('phoneInput').value),
            patientNationalID: document.getElementById('nationalIdInput').value.trim(),
            patientAddress: document.getElementById('addressInput').value.trim(),
            patientDateOfBirth: document.getElementById('dobInput').value,
            patientGender: document.getElementById('genderInput').value,
            isActive: document.getElementById('isActiveInput').value === 'true',
            bloodType: document.getElementById('bloodTypeInput').value || null,
            maritalStatus: document.getElementById('maritalStatusInput').value || null,
            occupation: document.getElementById('occupationInput').value.trim() || null,
            guardianName: document.getElementById('guardianNameInput').value.trim() || null,
            guardianPhone: normalizePhone(document.getElementById('guardianPhoneInput').value) || null,
            guardianRelation: document.getElementById('guardianRelationInput').value.trim() || null,
            notes: document.getElementById('notesInput').value.trim() || null,
            allergies: currentAllergies,
            chronicDiseases: currentChronicDiseases,
            emergencyContacts
        };

        const validationError = validatePatientData(patientData, originalPatientData);
        if (validationError) { App.error(validationError); return; }

        const saveBtn = document.getElementById('saveBtn');
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

        const isEdit = !!editingId;

        try {
            let saved;
            if (isEdit) {
                saved = await App.fetch(`${API_BASE}/update/${editingId}`, {
                    method: 'PUT',
                    body: JSON.stringify(patientData)
                });
            } else {
                saved = await App.fetch(`${API_BASE}/save`, {
                    method: 'POST',
                    body: JSON.stringify(patientData)
                });
            }

            modalOverlay.classList.remove('active');

            const extra = [];
            if (currentAllergies.length > 0) extra.push(`🚨 ${currentAllergies.length} حساسية`);
            if (currentChronicDiseases.length > 0) extra.push(`💊 ${currentChronicDiseases.length} مرض مزمن`);
            if (emergencyContacts.length > 0) extra.push(`📞 ${emergencyContacts.length} جهة طوارئ`);

            App.success(successMsg(
                isEdit ? '✏️' : '✅',
                isEdit
                    ? `تم تعديل بيانات المريض "${saved.patientFullName || patientData.patientFullName}"`
                    : `تم إضافة المريض "${saved.patientFullName || patientData.patientFullName}"`,
                `رقم المريض: #${getPatientId(saved) || '—'} • 📱 ${patientData.patientPhone}${extra.length ? ' • ' + extra.join(' • ') : ''}`
            ));

            // بعد الإضافة الجديدة → نرجع للصفحة الأولى
            if (!isEdit) currentPage = 0;
            reloadCurrentPage();
        } catch (err) {
            App.error(`فشل ${isEdit ? 'تعديل' : 'إضافة'} المريض: ${err.message || ''}`);
        } finally {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<i class="fas fa-save"></i> حفظ';
        }
    });

    /* ═══ Hard Delete ═══ */
    async function hardDeletePatient(id) {
        const p = findPatientById(id);
        const name = p ? p.patientFullName : `#${id}`;
        const label = patientLabel(p);

        const ok = await App.confirm({
            title: 'تأكيد الحذف النهائي',
            html: `سيتم حذف المريض <b style="color:#d33;">${escapeHtml(name)}</b> نهائياً من قاعدة البيانات!<br><small style="color:#d33;">لا يمكن التراجع عن هذه العملية.</small>`,
            confirmText: 'نعم، حذف نهائي',
            danger: true
        });

        if (!ok) return;

        try {
            await App.fetch(`${API_BASE}/hard-delete/${id}`, { method: 'DELETE' });
            App.success(successMsg(
                '🗑️',
                `تم حذف المريض "${name}" نهائياً`,
                `رقم المريض: ${label}`
            ));
            // لو كانت آخر عنصر في الصفحة → نرجع لصفحة سابقة
            if (patientsList.length === 1 && currentPage > 0) currentPage--;
            reloadCurrentPage();
        } catch (err) {
            App.error(`فشل حذف المريض "${name}": ${err.message || ''}`);
        }
    }

    /* ═══ Logout ═══ */
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    /* ═══ Init ═══ */
    loadPatients(0);