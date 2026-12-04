const escapeHtml = App.escapeHtml;

/* ✅ دالة موحدة للتعامل مع ردود API (array أو paginated { content: [] }) */
function unwrap(res) {
    if (Array.isArray(res)) return res;
    return res?.content || [];
}

function fmtMoney(v) {
    if (v === null || v === undefined) return '—';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getPatientPk(p) {
    if (!p) return null;
    const raw = p.patientID ?? p.patientId ?? p.id ?? null;
    if (raw === null || raw === undefined || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
}

function getDoctorPk(d) {
    if (!d) return null;
    const raw = d.doctorID ?? d.doctorId ?? d.id ?? null;
    if (raw === null || raw === undefined || raw === '') return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
}

function normalizeStaff(s) {
    return {
        staffId:       s.staffId       ?? s.id       ?? null,
        staffFullName: s.staffFullName ?? s.fullName ?? '',
        staffType:     s.staffType     ?? s.type     ?? ''
    };
}

const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = {
    phase1: document.getElementById('tab-phase1'),
    phase2: document.getElementById('tab-phase2'),
    phase3: document.getElementById('tab-phase3'),
    completed: document.getElementById('tab-completed')
};
let currentTab = 'phase1';

const paginationState = {
    completed: { page: 0, size: 20 }
};

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentTab = btn.dataset.tab;
        Object.values(tabContents).forEach(tc => tc.classList.remove('active'));
        tabContents[currentTab].classList.add('active');
        loadSurgeriesByPhase(currentTab);
    });
});

async function loadSurgeriesByPhase(phase) {
    const isCompleted = phase === 'completed';
    const container = isCompleted
        ? document.getElementById('completedTableBody')
        : document.getElementById(`${phase}Cards`);
    const bar = document.getElementById(`${phase}Pagination`);

    if (isCompleted) {
        container.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:2rem;"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';
        bar.innerHTML = '';
        bar.classList.remove('visible');
    } else {
        container.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</div>';
    }

    const idMap = {
        phase1: 'searchId1', phase2: 'searchId2',
        phase3: 'searchId3', completed: 'searchId4'
    };
    const patientMap = {
        phase1: 'searchPatient1', phase2: 'searchPatient2',
        phase3: 'searchPatient3', completed: 'searchPatient4'
    };
    const doctorMap = {
        phase1: 'searchDoctor1', phase2: 'searchDoctor2',
        phase3: 'searchDoctor3', completed: 'searchDoctor4'
    };

    const params = new URLSearchParams();
    const idVal = document.getElementById(idMap[phase])?.value?.trim();
    const pidVal = document.getElementById(patientMap[phase])?.value?.trim();
    const didVal = document.getElementById(doctorMap[phase])?.value?.trim();

    if (idVal) params.append('surgeryId', idVal);
    if (pidVal) params.append('patientName', pidVal);
    if (didVal) params.append('doctorName', didVal);

    if (isCompleted) {
        params.append('phases', 'COMPLETED');
        params.append('phases', 'CANCELLED');
        params.append('showDeleted', 'true');
        params.append('page', paginationState.completed.page);
        params.append('size', paginationState.completed.size);
    } else if (phase === 'phase1') {
        params.append('phases', 'PHASE_ONE');
        params.append('showDeleted', 'false');
        params.append('page', 0);
        params.append('size', 10000);
    } else if (phase === 'phase2') {
        params.append('phases', 'PHASE_TWO');
        params.append('showDeleted', 'false');
        params.append('page', 0);
        params.append('size', 10000);
    } else if (phase === 'phase3') {
        params.append('phases', 'PHASE_THREE');
        params.append('showDeleted', 'false');
        params.append('page', 0);
        params.append('size', 10000);
    }

    params.append('sortBy', 'surgeryDate');
    params.append('sortDir', 'DESC');

    try {
        const page = await App.fetch(`/api/reception/surgeries/search/summary?${params.toString()}`);
        const content = page.content || [];
        window.__currentSurgeries = content;

        if (isCompleted) {
            renderCompletedTable(content);
            renderPagination('completed', paginationState.completed.page, page.totalPages || 0, page.totalElements || 0);
        } else {
            renderCardsForPhase(phase, content);
        }
    } catch (e) {
        if (isCompleted) {
            container.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:2rem;color:var(--danger);">${escapeHtml(e.message)}</td></tr>`;
        } else {
            container.innerHTML = `<div class="empty-state" style="color:var(--danger);"><i class="fas fa-exclamation-circle"></i>${escapeHtml(e.message)}</div>`;
        }
    }
}

function renderPagination(phase, currentPage, totalPages, totalElements) {
    const bar = document.getElementById(`${phase}Pagination`);
    const state = paginationState[phase];

    if (totalElements === 0) {
        bar.classList.remove('visible');
        bar.innerHTML = '';
        return;
    }

    bar.classList.add('visible');

    const pageSize = state.size;
    const from = currentPage * pageSize + 1;
    const to = Math.min((currentPage + 1) * pageSize, totalElements);

    let pageNumbersHtml = '';
    if (totalPages > 1) {
        const start = Math.max(0, currentPage - 2);
        const end = Math.min(totalPages - 1, currentPage + 2);
        for (let i = start; i <= end; i++) {
            pageNumbersHtml += `<button class="btn-page ${i === currentPage ? 'active' : ''}"
                                    onclick="goToPage('${phase}', ${i})">${i + 1}</button>`;
        }
    }

    bar.innerHTML = `
        <div class="pagination-info">
            عرض <strong>${from}</strong>–<strong>${to}</strong>
            من <strong>${totalElements}</strong> عملية
        </div>
        <div class="pagination-controls">
            <button class="btn-page" ${currentPage === 0 ? 'disabled' : ''}
                    onclick="goToPage('${phase}', 0)" title="الأولى">
                <i class="fas fa-angle-double-right"></i>
            </button>
            <button class="btn-page" ${currentPage === 0 ? 'disabled' : ''}
                    onclick="goToPage('${phase}', ${currentPage - 1})" title="السابقة">
                <i class="fas fa-angle-right"></i>
            </button>
            ${pageNumbersHtml}
            <button class="btn-page" ${currentPage >= totalPages - 1 ? 'disabled' : ''}
                    onclick="goToPage('${phase}', ${currentPage + 1})" title="التالية">
                <i class="fas fa-angle-left"></i>
            </button>
            <button class="btn-page" ${currentPage >= totalPages - 1 ? 'disabled' : ''}
                    onclick="goToPage('${phase}', ${totalPages - 1})" title="الأخيرة">
                <i class="fas fa-angle-double-left"></i>
            </button>
        </div>
        <div class="page-size-selector">
            <label>لكل صفحة:</label>
            <select onchange="changePageSize('${phase}', this.value)">
                <option value="10" ${pageSize === 10 ? 'selected' : ''}>10</option>
                <option value="20" ${pageSize === 20 ? 'selected' : ''}>20</option>
                <option value="50" ${pageSize === 50 ? 'selected' : ''}>50</option>
                <option value="100" ${pageSize === 100 ? 'selected' : ''}>100</option>
            </select>
        </div>
    `;
}

function goToPage(phase, page) {
    if (page < 0) return;
    paginationState[phase].page = page;
    loadSurgeriesByPhase(phase);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function changePageSize(phase, newSize) {
    paginationState[phase].size = parseInt(newSize) || 20;
    paginationState[phase].page = 0;
    loadSurgeriesByPhase(phase);
}

function renderCardsForPhase(phase, list) {
    const container = document.getElementById(`${phase}Cards`);
    if (!list || list.length === 0) {
        container.innerHTML = `<div class="empty-state"><i class="fas fa-inbox"></i>لا توجد عمليات في هذه المرحلة</div>`;
        return;
    }
    container.innerHTML = list.map(s => buildCard(phase, s)).join('');
}

function buildCard(phase, s) {
    const cardClass = phase === 'phase1' ? 'phase-1' : phase === 'phase2' ? 'phase-2' : 'phase-3';
    let statusBadge = '';
    if (s.surgeryStatus === 'SCHEDULED') statusBadge = '<span class="badge badge-info">مجدولة</span>';
    else if (s.surgeryStatus === 'IN_PROGRESS') statusBadge = '<span class="badge badge-warning">جارية</span>';

    // ✨ علامة التطابق — لو فيه عملية تانية بنفس المريض أو نفس الدكتور في نفس اليوم
    let duplicateBadge = '';
    if (window.__currentSurgeries && window.__currentSurgeries.length > 1) {
        const dupes = window.__currentSurgeries.filter(other =>
            other.surgeryId !== s.surgeryId &&
            other.surgeryDate === s.surgeryDate &&
            (
                (other.patientFullName && other.patientFullName === s.patientFullName) ||
                (other.doctorFullName && other.doctorFullName === s.doctorFullName)
            )
        );
        if (dupes.length > 0) {
            const samePatientAndDoctor = dupes.some(d =>
                d.patientFullName === s.patientFullName && d.doctorFullName === s.doctorFullName
            );
            const badgeColor = samePatientAndDoctor ? '#bf616a' : '#d97706';
            const badgeText = samePatientAndDoctor ? '⚠️ تطابق كامل' : '⚠️ تعارض محتمل';
            duplicateBadge = `<div class="surgery-card-row">
                <span class="badge" style="background:${badgeColor};color:white;font-size:0.7rem;padding:0.15rem 0.5rem;"
                      title="قد يكون هناك عملية أخرى بنفس البيانات">
                    ${badgeText} — مع #${dupes[0].surgeryId}
                </span>
            </div>`;
        }
    }

    let actionButtons = '';
    if (phase === 'phase1') {
        actionButtons = `
            <button class="btn-success" onclick="startSurgery(${s.surgeryId})">
                <i class="fas fa-play"></i> بدء العملية
            </button>
            <button onclick="openStartRecoveryModal(${s.surgeryId})"
                    style="background:linear-gradient(135deg,#8b5cf6,#6366f1);color:white;border:none;padding:0.5rem 0.9rem;border-radius:0.7rem;font-size:0.8rem;font-weight:600;cursor:pointer;display:flex;align-items:center;gap:0.4rem;font-family:inherit;">
                <i class="fas fa-bed"></i> بدء إفاقة
            </button>
            <button class="btn-danger" onclick="cancelSurgery(${s.surgeryId})">
                <i class="fas fa-times"></i> إلغاء
            </button>`;
    } else if (phase === 'phase2') {
        actionButtons = `
            <button class="btn-success" onclick="openFinishSurgeryModal(${s.surgeryId})"><i class="fas fa-stop"></i> انتهت الجراحة</button>
            <button class="btn-danger" onclick="cancelSurgery(${s.surgeryId})"><i class="fas fa-times"></i> إلغاء</button>`;
    } else if (phase === 'phase3') {
        actionButtons = `
            <button class="btn-success" onclick="openCompleteSurgeryModal(${s.surgeryId})"><i class="fas fa-check-double"></i> إغلاق العملية</button>
            <button class="btn-danger" onclick="cancelSurgery(${s.surgeryId})"><i class="fas fa-times"></i> إلغاء</button>`;
    }
    return `
        <div class="surgery-card ${cardClass}">
            <div class="surgery-card-header">
                <span class="surgery-id">#${s.surgeryId}</span>
                <span class="surgery-time"><i class="far fa-calendar"></i> ${s.surgeryDate || '—'}</span>
            </div>
            <div class="surgery-card-body">
                <div class="surgery-card-row"><i class="fas fa-user-injured"></i><span class="value">${escapeHtml(s.patientFullName) || '—'}</span></div>
                <div class="surgery-card-row"><i class="fas fa-user-doctor"></i><span class="value">${escapeHtml(s.doctorFullName) || '—'}</span></div>
                <div class="surgery-card-row"><i class="fas fa-procedures"></i><span class="value">${escapeHtml(s.surgeryTypeName) || '—'}</span></div>
                ${s.anesthesiaTypeName ? `<div class="surgery-card-row"><i class="fas fa-syringe"></i><span class="value">تخدير: ${escapeHtml(s.anesthesiaTypeName)}</span></div>` : ''}
                ${s.operationRoomNumber ? `<div class="surgery-card-row"><i class="fas fa-door-closed"></i><span class="value">غرفة العمليات: ${escapeHtml(s.operationRoomNumber)}</span></div>` : ''}
                ${s.recoveryRoomNumber ? `<div class="surgery-card-row"><i class="fas fa-bed"></i><span class="value">إفاقة: ${escapeHtml(s.recoveryRoomNumber)}</span></div>` : ''}
                ${s.createdByUsername ? `<div class="surgery-card-row"><i class="fas fa-user-plus"></i><span class="value" style="font-size:0.75rem;color:var(--text-muted);">أنشأها: ${escapeHtml(s.createdByUsername)}</span></div>` : ''}
                ${statusBadge ? `<div class="surgery-card-row">${statusBadge}</div>` : ''}
                ${duplicateBadge}
            </div>
            <div class="surgery-card-footer"><div class="surgery-card-actions">${actionButtons}</div></div>
        </div>`;
}

function renderCompletedTable(list) {
    const tbody = document.getElementById('completedTableBody');
    if (!list || list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:3rem;"><i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>لا توجد عمليات منتهية</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(s => {
        const isCancelled = s.surgeryStatus === 'CANCELLED';
        const isDeleted = s.deleted === true;
        let statusBadge;
        if (isCancelled) statusBadge = '<span class="badge badge-danger">ملغاة</span>';
        else if (isDeleted) statusBadge = '<span class="badge badge-deleted">محذوفة</span>';
        else statusBadge = '<span class="badge badge-success">مكتملة</span>';
        let actionButtons = '';
        if (isCancelled) {
            actionButtons = `
                <div class="action-btns">
                    <button class="btn-action btn-view" title="التفاصيل" onclick="openDetailsModal(${s.surgeryId})"><i class="fas fa-eye"></i></button>
                    <button class="btn-action" title="إعادة العملية" onclick="restoreCancelledSurgery(${s.surgeryId})" style="color:#4c8b3f;"><i class="fas fa-undo"></i></button>
                    <button class="btn-action" title="حذف العملية" onclick="deleteCancelledSurgery(${s.surgeryId})" style="color:#d32f2f;"><i class="fas fa-trash"></i></button>
                </div>`;
        } else if (isDeleted) {
            actionButtons = `
                <div class="action-btns">
                    <button class="btn-action btn-view" title="التفاصيل" onclick="openDetailsModal(${s.surgeryId})"><i class="fas fa-eye"></i></button>
                    <button class="btn-action" title="إرجاع العملية" onclick="restoreDeletedSurgery(${s.surgeryId})" style="color:#4c8b3f;"><i class="fas fa-undo"></i></button>
                    <button class="btn-action" title="حذف نهائي" onclick="permanentDeleteSurgery(${s.surgeryId})" style="color:#d32f2f;"><i class="fas fa-trash"></i></button>
                </div>`;
        } else {
            actionButtons = `
                <div class="action-btns">
                    <button class="btn-action btn-view" title="التفاصيل" onclick="openDetailsModal(${s.surgeryId})"><i class="fas fa-eye"></i></button>
                    <button class="btn-action btn-invoice" title="الفاتورة" onclick="openInvoiceModal(${s.surgeryId})"><i class="fas fa-file-invoice-dollar"></i></button>
                    <button class="btn-action" title="حذف" onclick="softDeleteCompletedSurgery(${s.surgeryId})" style="color:#d97706;"><i class="fas fa-trash-alt"></i></button>
                </div>`;
        }
        return `
        <tr>
            <td>#${s.surgeryId}</td>
            <td>${escapeHtml(s.patientFullName) || '—'}</td>
            <td>${escapeHtml(s.doctorFullName) || '—'}</td>
            <td>${escapeHtml(s.surgeryTypeName) || '—'}</td>
            <td>${s.surgeryDate || '—'}</td>
            <td><span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(s.createdByUsername) || '—'}</span></td>
            <td>${statusBadge}</td>
            <td>${actionButtons}</td>
        </tr>`;
    }).join('');
}

const detailsModalOverlay = document.getElementById('detailsModalOverlay');
const detailsContent = document.getElementById('detailsContent');
const detailsSubtitle = document.getElementById('detailsSubtitle');

async function openDetailsModal(surgeryId) {
    detailsSubtitle.textContent = `العملية #${surgeryId}`;
    detailsContent.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</div>';
    detailsModalOverlay.classList.add('active');

    let surgery, staffList = [];
    try {
        const [surgeryRes, staffRes] = await Promise.all([
            App.fetch(`/api/reception/surgeries/${surgeryId}`),
            App.fetch(`/api/reception/surgeries/${surgeryId}/staff`).catch(() => [])
        ]);
        surgery = surgeryRes;
        staffList = Array.isArray(staffRes) ? staffRes : unwrap(staffRes);
    } catch (e) {
        detailsContent.innerHTML = `<div class="empty-state" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i>
            فشل التحميل: ${escapeHtml(e.message || '')}
        </div>`;
        return;
    }

    const roleLabels = {
        'OPERATIONS_NURSE': 'ممرض عمليات', 'OPERATIONS_CLEANER': 'عامل عمليات',
        'WARD_NURSE': 'ممرض داخلي', 'WARD_CLEANER': 'عامل داخلي',
        'ANESTHESIA_TECH': 'فني تخدير', 'ANESTHESIA_DOCTOR': 'طبيب تخدير'
    };
    let staffHtml = '';
    if (staffList.length > 0) {
        staffHtml = `<div class="staff-list">${staffList.map(st => {
            const isDoctor = st.role === 'ANESTHESIA_DOCTOR';
            const name = isDoctor ? st.doctorFullName : st.staffFullName;
            const icon = isDoctor ? 'fa-user-doctor' : 'fa-user';
            const itemClass = isDoctor ? 'staff-item anesthesia-doctor' : 'staff-item';
            return `<div class="${itemClass}"><span class="staff-name"><i class="fas ${icon}"></i> ${escapeHtml(name) || '—'}</span><span class="staff-role">${roleLabels[st.role] || st.role}</span></div>`;
        }).join('')}</div>`;
    } else {
        staffHtml = `<div class="details-value empty">لم يتم تسجيل طاقم لهذه العملية</div>`;
    }
    detailsContent.innerHTML = `
        <div class="details-section">
            <div class="details-section-title"><i class="fas fa-user-injured"></i> معلومات المريض</div>
            <div class="details-grid">
                <div class="details-item full"><div class="details-label">الاسم</div><div class="details-value">${escapeHtml(surgery.patientFullName) || '—'}</div></div>
                <div class="details-item"><div class="details-label">رقم المريض</div><div class="details-value">#${surgery.patientId || '—'}</div></div>
            </div>
        </div>
        <div class="details-section">
            <div class="details-section-title"><i class="fas fa-user-doctor"></i> الطبيب الجراح</div>
            <div class="details-grid">
                <div class="details-item full"><div class="details-label">اسم الطبيب</div><div class="details-value">${escapeHtml(surgery.doctorFullName) || '—'}</div></div>
                <div class="details-item"><div class="details-label">رقم الطبيب</div><div class="details-value">#${surgery.doctorId || '—'}</div></div>
            </div>
        </div>
        <div class="details-section">
            <div class="details-section-title"><i class="fas fa-procedures"></i> تفاصيل العملية</div>
            <div class="details-grid">
                <div class="details-item"><div class="details-label">نوع العملية</div><div class="details-value">${escapeHtml(surgery.surgeryTypeName) || '—'}</div></div>
                <div class="details-item"><div class="details-label">نوع التخدير</div><div class="details-value ${!surgery.anesthesiaTypeName ? 'empty' : ''}">${escapeHtml(surgery.anesthesiaTypeName) || 'لم يُحدد'}</div></div>
                <div class="details-item"><div class="details-label">التاريخ</div><div class="details-value">${surgery.surgeryDate || '—'}</div></div>
                <div class="details-item"><div class="details-label">غرفة العمليات</div><div class="details-value">${escapeHtml(surgery.operationRoomNumber) || '—'}</div></div>
                <div class="details-item"><div class="details-label">غرفة الإفاقة</div><div class="details-value">${escapeHtml(surgery.recoveryRoomNumber) || '—'}</div></div>
                <div class="details-item"><div class="details-label">أنشأها</div><div class="details-value">${escapeHtml(surgery.createdByUsername) || 'غير معروف'}</div></div>
                <div class="details-item full"><div class="details-label">ملاحظات</div><div class="details-value ${!surgery.notes ? 'empty' : ''}">${escapeHtml(surgery.notes) || 'لا توجد ملاحظات'}</div></div>
            </div>
        </div>
        <div class="details-section">
            <div class="details-section-title"><i class="fas fa-users"></i> الطاقم المسجل (${staffList.length})</div>
            ${staffHtml}
        </div>`;
}

document.getElementById('detailsModalClose').addEventListener('click', () => detailsModalOverlay.classList.remove('active'));
detailsModalOverlay.addEventListener('click', e => { if (e.target === detailsModalOverlay) detailsModalOverlay.classList.remove('active'); });

const invoiceModalOverlay = document.getElementById('invoiceModalOverlay');
const invoiceContent = document.getElementById('invoiceContent');
const invoiceSubtitle = document.getElementById('invoiceSubtitle');

async function openInvoiceModal(surgeryId) {
    const surgery = (window.__currentSurgeries || []).find(s => s.surgeryId === surgeryId);
    invoiceSubtitle.textContent = `العملية #${surgeryId}${surgery?.patientFullName ? ' — ' + surgery.patientFullName : ''}`;
    invoiceContent.innerHTML = '<div class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</div>';
    invoiceModalOverlay.classList.add('active');
    try {
        const inv = await App.fetch(`/api/reception/patient-invoices/${surgeryId}`);
        invoiceContent.innerHTML = `
            <div class="details-section">
                <div class="details-section-title"><i class="fas fa-list-ul"></i> تفاصيل الفاتورة</div>
                <div class="invoice-row">
                    <span class="row-label"><i class="fas fa-door-closed"></i> غرفة العمليات</span>
                    <span class="row-value">${fmtMoney(inv.operationRoomFee)}</span>
                </div>
                <div class="invoice-row">
                    <span class="row-label"><i class="fas fa-bed"></i> غرفة الإفاقة</span>
                    <span class="row-value">${fmtMoney(inv.recoveryRoomFee)}</span>
                </div>
            </div>
            <div class="invoice-total">
                <span class="label"><i class="fas fa-coins"></i> الإجمالي</span>
                <span class="value">${fmtMoney(inv.totalAmount)}</span>
            </div>
            <button onclick="closeInvoiceModal()" style="width:100%;margin-top:1rem;padding:0.85rem;border:2px solid var(--border);border-radius:0.8rem;background:var(--bg-hover);color:var(--text-secondary);font-family:inherit;font-size:0.95rem;font-weight:700;cursor:pointer;">
                <i class="fas fa-times"></i> إغلاق
            </button>`;
    } catch (e) {
        invoiceContent.innerHTML = `<div class="empty-state" style="color:var(--text-muted);"><i class="fas fa-file-invoice" style="opacity:0.4;"></i><p style="margin-top:1rem;font-weight:700;">لا توجد فاتورة لهذه العملية</p><p style="font-size:0.85rem;margin-top:0.5rem;">تُنشأ تلقائياً عند إغلاق العملية</p></div>`;
    }
}
function closeInvoiceModal() { invoiceModalOverlay.classList.remove('active'); }
document.getElementById('invoiceModalClose').addEventListener('click', closeInvoiceModal);
invoiceModalOverlay.addEventListener('click', e => { if (e.target === invoiceModalOverlay) closeInvoiceModal(); });

async function cleanupCancelledSurgeries() {
    const ok = await App.confirm({ title: 'مسح العمليات الملغاة', html: 'سيتم <b style="color:#bf616a;">حذف جميع العمليات الملغاة نهائياً</b><br><br><small>لا يمكن التراجع!</small>', confirmText: 'نعم، امسح الكل', danger: true });
    if (!ok) return;
    try {
        const data = await App.fetch('/api/reception/surgeries/cleanup-cancelled', { method: 'DELETE' });
        await Swal.fire({ icon: 'success', title: 'تم المسح', text: `تم مسح ${data.deletedCount} عملية`, timer: 2500, showConfirmButton: false });
        paginationState.completed.page = 0;
        loadSurgeriesByPhase('completed');
    } catch (e) { App.error(e.message); }
}

async function restoreCancelledSurgery(surgeryId) {
    const ok = await App.confirm({ title: 'إعادة العملية', html: `سيتم <b>إعادة تشغيل العملية #${surgeryId}</b>`, confirmText: 'نعم، إعادة' });
    if (!ok) return;
    try {
        await App.fetch(`/api/reception/surgeries/${surgeryId}/restore-cancelled`, { method: 'POST' });
        App.success(`✅ تم إعادة العملية #${surgeryId}`);
        paginationState.completed.page = 0;
        loadSurgeriesByPhase('completed');
        loadSurgeriesByPhase('phase1');
    } catch (e) { App.error(e.message); }
}

async function deleteCancelledSurgery(surgeryId) {
    const ok = await App.confirm({ title: 'تأكيد الحذف', html: `سيتم حذف العملية <b>#${surgeryId}</b> نهائياً`, confirmText: 'نعم، احذف', danger: true });
    if (!ok) return;
    try {
        await App.fetch(`/api/reception/surgeries/${surgeryId}/delete-cancelled`, { method: 'DELETE' });
        App.success(`🗑️ تم حذف العملية #${surgeryId}`);
        paginationState.completed.page = 0;
        loadSurgeriesByPhase('completed');
    } catch (e) { App.error(e.message); }
}

async function softDeleteCompletedSurgery(surgeryId) {
    const ok = await App.confirm({ title: 'حذف العملية', html: `سيتم <b style="color:#d97706;">حذف العملية #${surgeryId}</b> (حذف مبدئي)`, confirmText: 'نعم، حذف', danger: true });
    if (!ok) return;
    try {
        await App.fetch(`/api/reception/surgeries/${surgeryId}/soft-delete`, { method: 'POST' });
        App.success(`🗑️ تم حذف العملية #${surgeryId}`);
        paginationState.completed.page = 0;
        loadSurgeriesByPhase('completed');
    } catch (e) { App.error(e.message); }
}

async function restoreDeletedSurgery(surgeryId) {
    const ok = await App.confirm({ title: 'إرجاع العملية', html: `سيتم <b style="color:#4c8b3f;">إرجاع العملية #${surgeryId}</b>`, confirmText: 'نعم، إرجاع' });
    if (!ok) return;
    try {
        await App.fetch(`/api/reception/surgeries/${surgeryId}/restore-deleted`, { method: 'POST' });
        App.success(`✅ تم إرجاع العملية #${surgeryId}`);
        paginationState.completed.page = 0;
        loadSurgeriesByPhase('completed');
    } catch (e) { App.error(e.message); }
}

async function permanentDeleteSurgery(surgeryId) {
    const ok = await App.confirm({ title: 'حذف نهائي', html: `سيتم <b style="color:#bf616a;">حذف العملية #${surgeryId} نهائياً</b>`, confirmText: 'نعم، حذف نهائي', danger: true });
    if (!ok) return;
    try {
        await App.fetch(`/api/reception/surgeries/${surgeryId}/permanent-delete`, { method: 'DELETE' });
        App.success(`🗑️ تم الحذف النهائي للعملية #${surgeryId}`);
        paginationState.completed.page = 0;
        loadSurgeriesByPhase('completed');
    } catch (e) { App.error(e.message); }
}

function searchPhase(phase) {
    if (phase === 'completed') paginationState.completed.page = 0;
    loadSurgeriesByPhase(phase);
}
function resetSearch(phase) {
    document.querySelectorAll(`#tab-${phase} input`).forEach(el => el.value = '');
    if (phase === 'completed') paginationState.completed.page = 0;
    loadSurgeriesByPhase(phase);
}

let selectedPatientId = null;
let selectedPatientCache = null;
let patientSearchAbort = null;
let patientSearchTimer = null;
const PATIENT_MIN_CHARS = 1;
const PATIENT_SEARCH_LIMIT = 40;
const PATIENT_DEBOUNCE_MS = 300;

const patientFilterInput = document.getElementById('patientFilter');
const patientSelectEl = document.getElementById('patientSelect');
const patientCountEl = document.getElementById('patientCount');
const patientHintEl = document.getElementById('patientHint');

function formatPatientLabel(p) {
    const name = p.patientFullName || 'بدون اسم';
    const phone = p.patientPhone ? ` — ${p.patientPhone}` : '';
    const nid = p.patientNationalID ? ` | ${p.patientNationalID}` : '';
    return `${name}${phone}${nid}`;
}

function setPatientSearchLoading(isLoading) {
    if (!patientCountEl) return;
    if (isLoading) {
        patientCountEl.textContent = '…';
        patientCountEl.classList.remove('empty');
    }
}

function renderPatientResults(list, query, errorMsg) {
    if (errorMsg) {
        patientSelectEl.innerHTML =
            `<option value="">— فشل البحث: ${escapeHtml(errorMsg)} —</option>`;
        patientCountEl.textContent = '0';
        patientCountEl.classList.add('empty');
        return;
    }

    const q = (query || '').trim();

    if (!list || list.length === 0) {
        patientCountEl.textContent = '0';
        patientCountEl.classList.add('empty');

        if (q.length < PATIENT_MIN_CHARS) {
            patientSelectEl.innerHTML =
                `<option value="">— ابدأ الكتابة للبحث —</option>`;
        } else {
            patientSelectEl.innerHTML =
                `<option value="">— لا توجد نتائج مطابقة —</option>`;
        }
        if (selectedPatientCache) {
            const lbl = selectedPatientCache.label || `#${selectedPatientCache.id}`;
            patientSelectEl.innerHTML =
                `<option value="${selectedPatientCache.id}">✓ ${escapeHtml(lbl)}</option>` +
                patientSelectEl.innerHTML;
            patientSelectEl.value = String(selectedPatientCache.id);
            patientSelectEl.classList.add('has-value');
        }
        return;
    }

    const visibleResults = list.filter(p => getPatientPk(p) !== null);

    let html = `<option value="">— اختر المريض (${visibleResults.length} نتيجة) —</option>`;

    const selectedInResults = selectedPatientCache &&
        visibleResults.some(p => getPatientPk(p) === selectedPatientCache.id);

    if (selectedPatientCache && !selectedInResults) {
        const lbl = selectedPatientCache.label || `#${selectedPatientCache.id}`;
        html += `<option value="${selectedPatientCache.id}">✓ ${escapeHtml(lbl)}</option>`;
    }

    visibleResults.forEach(p => {
        const pk = getPatientPk(p);
        const label = formatPatientLabel(p);
        const isSelected = selectedPatientCache && selectedPatientCache.id === pk;
        html += `<option value="${pk}"${isSelected ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    });

    patientSelectEl.innerHTML = html;
    patientCountEl.textContent = visibleResults.length;
    patientCountEl.classList.remove('empty');

    if (selectedPatientCache) {
        patientSelectEl.value = String(selectedPatientCache.id);
        patientSelectEl.classList.add('has-value');
    }
}

async function doPatientSearch(query) {
    if (patientSearchAbort) {
        try { patientSearchAbort.abort(); } catch (_) {}
    }
    patientSearchAbort = new AbortController();

    const q = (query || '').trim();
    if (q.length < PATIENT_MIN_CHARS) {
        renderPatientResults([], q);
        return;
    }

    setPatientSearchLoading(true);

    try {
        const url = `/api/admin/patients/search-lite`
            + `?query=${encodeURIComponent(q)}`
            + `&limit=${PATIENT_SEARCH_LIMIT}`;

        const data = await App.fetch(url, { signal: patientSearchAbort.signal });
        renderPatientResults(Array.isArray(data) ? data : [], q);
    } catch (e) {
        if (e.name === 'AbortError') return;
        console.error('[PatientSearch]', e);
        renderPatientResults([], q, e.message || 'خطأ غير متوقع');
    }
}

patientFilterInput.addEventListener('input', function () {
    const q = this.value;

    if (!q.trim()) {
        clearTimeout(patientSearchTimer);
        if (patientSearchAbort) {
            try { patientSearchAbort.abort(); } catch (_) {}
        }
        renderPatientResults([], '');
        return;
    }

    clearTimeout(patientSearchTimer);
    patientSearchTimer = setTimeout(() => doPatientSearch(q), PATIENT_DEBOUNCE_MS);
});

patientFilterInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(patientSearchTimer);
        doPatientSearch(this.value);
    }
});

patientSelectEl.addEventListener('change', function () {
    const val = this.value;
    const n = Number(val);

    if (!val || !Number.isInteger(n) || n <= 0) {
        selectedPatientId = null;
        selectedPatientCache = null;
        this.classList.remove('has-value');
        updatePatientHint();
        return;
    }

    selectedPatientId = n;

    const opt = this.selectedOptions[0];
    const label = opt ? opt.textContent.replace(/^✓\s*/, '').trim() : `#${n}`;
    selectedPatientCache = { id: n, label };

    this.classList.add('has-value');
    updatePatientHint();
});

function updatePatientHint() {
    if (!patientHintEl) return;

    if (!selectedPatientId) {
        patientHintEl.innerHTML =
            `<i class="fas fa-info-circle"></i>
             <span>اكتب للبحث بالاسم/الهاتف/الرقم القومي</span>`;
        patientHintEl.classList.remove('success');
        return;
    }

    const label = selectedPatientCache?.label || `#${selectedPatientId}`;
    patientHintEl.innerHTML =
        `<i class="fas fa-check-circle"></i>
         <span>تم اختيار: <b>${escapeHtml(label)}</b></span>`;
    patientHintEl.classList.add('success');
}

function initPatientPicker() {
    clearTimeout(patientSearchTimer);
    if (patientSearchAbort) {
        try { patientSearchAbort.abort(); } catch (_) {}
    }
    selectedPatientId = null;
    selectedPatientCache = null;
    if (patientFilterInput) patientFilterInput.value = '';
    if (patientSelectEl) {
        patientSelectEl.innerHTML =
            `<option value="">— ابدأ الكتابة للبحث —</option>`;
        patientSelectEl.classList.remove('has-value');
    }
    if (patientCountEl) {
        patientCountEl.textContent = '0';
        patientCountEl.classList.remove('empty');
    }
    updatePatientHint();
}

function setSelectedPatient(pk, label) {
    selectedPatientId = pk;
    selectedPatientCache = { id: pk, label };
    patientSelectEl.innerHTML =
        `<option value="${pk}" selected>✓ ${escapeHtml(label)}</option>`;
    patientSelectEl.value = String(pk);
    patientSelectEl.classList.add('has-value');
    patientFilterInput.value = '';
    if (patientCountEl) {
        patientCountEl.textContent = '1';
        patientCountEl.classList.remove('empty');
    }
    updatePatientHint();
}

const newPatientModalOverlay = document.getElementById('newPatientModalOverlay');

let newPatientAllergies = [];
let newPatientChronic = [];

function renderNewPatientAllergies() {
    const container = document.getElementById('newPatientAllergiesContainer');
    container.innerHTML = newPatientAllergies.map((a, i) =>
        `<span class="list-item allergy">
            <i class="fas fa-exclamation-triangle"></i>
            ${escapeHtml(a)}
            <button type="button" onclick="removeNewPatientAllergy(${i})"><i class="fas fa-times"></i></button>
        </span>`
    ).join('');
}
window.removeNewPatientAllergy = (i) => {
    newPatientAllergies.splice(i, 1);
    renderNewPatientAllergies();
};
document.getElementById('newPatientAddAllergyBtn').addEventListener('click', () => {
    const input = document.getElementById('newPatientAllergyInput');
    const v = input.value.trim();
    if (!v) return;
    if (newPatientAllergies.includes(v)) { App.warning('هذه الحساسية مضافة بالفعل'); return; }
    newPatientAllergies.push(v);
    input.value = '';
    renderNewPatientAllergies();
});
document.getElementById('newPatientAllergyInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('newPatientAddAllergyBtn').click(); }
});

function renderNewPatientChronic() {
    const container = document.getElementById('newPatientChronicContainer');
    container.innerHTML = newPatientChronic.map((d, i) =>
        `<span class="list-item disease">
            <i class="fas fa-notes-medical"></i>
            ${escapeHtml(d)}
            <button type="button" onclick="removeNewPatientChronic(${i})"><i class="fas fa-times"></i></button>
        </span>`
    ).join('');
}
window.removeNewPatientChronic = (i) => {
    newPatientChronic.splice(i, 1);
    renderNewPatientChronic();
};
document.getElementById('newPatientAddChronicBtn').addEventListener('click', () => {
    const input = document.getElementById('newPatientChronicInput');
    const v = input.value.trim();
    if (!v) return;
    if (newPatientChronic.includes(v)) { App.warning('هذا المرض مضاف بالفعل'); return; }
    newPatientChronic.push(v);
    input.value = '';
    renderNewPatientChronic();
});
document.getElementById('newPatientChronicInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('newPatientAddChronicBtn').click(); }
});

function addEmergencyContactField(contact = null) {
    const container = document.getElementById('emergencyContactsContainer');
    const div = document.createElement('div');
    div.className = 'emergency-row';
    div.innerHTML = `
        <input type="text" placeholder="الاسم" class="emergency-name" value="${contact?.fullName || ''}">
        <input type="text" placeholder="الهاتف" maxlength="11" class="emergency-phone" value="${contact?.phone || ''}">
        <input type="text" placeholder="العنوان" class="emergency-address" value="${contact?.address || ''}">
        <button type="button" class="btn-remove-emergency" title="حذف"><i class="fas fa-times"></i></button>
    `;
    div.querySelector('.btn-remove-emergency').addEventListener('click', () => div.remove());
    container.appendChild(div);
}

function openNewPatientModal() {
    document.getElementById('newPatientForm').reset();
    document.getElementById('emergencyContactsContainer').innerHTML = '';
    newPatientAllergies = [];
    newPatientChronic = [];
    renderNewPatientAllergies();
    renderNewPatientChronic();
    document.getElementById('newPatientBloodType').value = '';
    document.getElementById('newPatientMaritalStatus').value = '';
    addEmergencyContactField();
    newPatientModalOverlay.classList.add('active');
}
document.getElementById('newPatientModalClose').addEventListener('click', () => newPatientModalOverlay.classList.remove('active'));
newPatientModalOverlay.addEventListener('click', e => { if (e.target === newPatientModalOverlay) newPatientModalOverlay.classList.remove('active'); });

document.getElementById('newPatientForm').addEventListener('submit', async e => {
    e.preventDefault();

    const patientGender = document.getElementById('newPatientGender').value;
    if (!patientGender) { App.error('يرجى اختيار النوع'); return; }

    const emergencyContacts = [];
    let hasError = false;
    document.querySelectorAll('#emergencyContactsContainer .emergency-row').forEach(row => {
        const fullName = row.querySelector('.emergency-name').value.trim();
        const phone = row.querySelector('.emergency-phone').value.trim();
        const address = row.querySelector('.emergency-address').value.trim();
        if (fullName || phone) {
            if (!fullName || !phone) { hasError = true; return; }
            emergencyContacts.push({ fullName, phone, address });
        }
    });
    if (hasError) { App.error('كل جهة اتصال يجب أن تحتوي على الاسم والهاتف'); return; }

    const guardianPhone = document.getElementById('newPatientGuardianPhone').value.trim();
    if (guardianPhone && !guardianPhone.match(/^01\d{9}$/)) {
        App.error('رقم ولي الأمر يجب أن يبدأ بـ 01 ويتكون من 11 رقمًا');
        return;
    }

    const patientData = {
        patientFullName: document.getElementById('newPatientName').value.trim(),
        patientPhone: document.getElementById('newPatientPhone').value.trim(),
        patientNationalID: document.getElementById('newPatientNationalId').value.trim(),
        patientAddress: document.getElementById('newPatientAddress').value.trim(),
        patientDateOfBirth: document.getElementById('newPatientDob').value,
        patientGender,
        isActive: true,
        bloodType: document.getElementById('newPatientBloodType').value || null,
        maritalStatus: document.getElementById('newPatientMaritalStatus').value || null,
        occupation: document.getElementById('newPatientOccupation').value.trim() || null,
        guardianName: document.getElementById('newPatientGuardianName').value.trim() || null,
        guardianPhone: guardianPhone || null,
        guardianRelation: document.getElementById('newPatientGuardianRelation').value.trim() || null,
        notes: document.getElementById('newPatientNotes').value.trim() || null,
        allergies: newPatientAllergies,
        chronicDiseases: newPatientChronic,
        emergencyContacts
    };

    const submitBtn = e.target.querySelector('.btn-save');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        const saved = await App.fetch('/api/admin/patients/save', { method: 'POST', body: JSON.stringify(patientData) });
        newPatientModalOverlay.classList.remove('active');
        document.getElementById('newPatientForm').reset();
        App.success(`<strong>✅ تم إضافة المريض</strong><br><span style="font-size:0.85rem;">${escapeHtml(saved.patientFullName)}</span>`);

        const newPk = getPatientPk(saved);
        if (newPk) {
            const label = formatPatientLabel(saved);
            setSelectedPatient(newPk, label);
        }
    } catch (err) {
        App.error(err.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

document.getElementById('newSurgeryBtn').addEventListener('click', async () => {
    try {
        initPatientPicker();

        const allDoctors = unwrap(await App.fetch('/api/admin/doctors/active'));
        const surgeons = allDoctors.filter(d => d.doctorRole === 'SURGEON');
        const rooms = unwrap(await App.fetch('/api/admin/rooms/available'));

        const surgeonsById = new Map();
        surgeons.forEach(d => surgeonsById.set(Number(d.doctorId), d));

        document.getElementById('doctorSelect').innerHTML =
            '<option value="">— اختر الطبيب الجراح —</option>' +
            surgeons.map(d => {
                const pk = getDoctorPk(d);
                return pk !== null ? `<option value="${pk}">${escapeHtml(d.doctorFullName)}</option>` : '';
            }).join('');

        document.getElementById('operationRoomSelect').innerHTML =
            '<option value="">— اختر غرفة العمليات —</option>' +
            rooms.filter(r => r.roomClass === 'OPERATION').map(r => `<option value="${r.roomId}">${escapeHtml(r.roomNumber)}</option>`).join('');

        const surgeryTypeSelect = document.getElementById('surgeryTypeSelect');
        surgeryTypeSelect.innerHTML = '<option value="">— اختر الطبيب أولاً —</option>';
        surgeryTypeSelect.disabled = true;

        document.getElementById('doctorSelect').onchange = async function () {
            const doctorId = Number(this.value);

            if (!doctorId) {
                surgeryTypeSelect.innerHTML = '<option value="">— اختر الطبيب أولاً —</option>';
                surgeryTypeSelect.disabled = true;
                return;
            }

            const doctor = surgeonsById.get(doctorId);
            const specId = doctor?.specialization?.id;

            if (!specId) {
                surgeryTypeSelect.innerHTML = '<option value="">— ⚠️ الطبيب بدون تخصص مسجّل —</option>';
                surgeryTypeSelect.disabled = true;
                return;
            }

            surgeryTypeSelect.innerHTML = '<option value="">— جاري التحميل... —</option>';
            surgeryTypeSelect.disabled = true;

            try {
                const types = unwrap(await App.fetch(
                    `/api/admin/surgery-types/by-specialization?specializationId=${specId}`
                ));

                const surgicalTypes = types.filter(t => t.specializationName !== 'تخدير');

                if (surgicalTypes.length === 0) {
                    surgeryTypeSelect.innerHTML =
                        `<option value="">— ⚠️ لا توجد أنواع عمليات لتخصص "${escapeHtml(doctor.specialization.name)}" —</option>`;
                    surgeryTypeSelect.disabled = true;
                } else {
                    surgeryTypeSelect.innerHTML =
                        '<option value="">— اختر نوع العملية —</option>' +
                        surgicalTypes.map(st =>
                            `<option value="${st.surgeryTypeId}">${escapeHtml(st.surgeryTypeName)}</option>`
                        ).join('');
                    surgeryTypeSelect.disabled = false;
                }
            } catch (e) {
                surgeryTypeSelect.innerHTML =
                    `<option value="">— فشل تحميل الأنواع: ${escapeHtml(e.message)} —</option>`;
                surgeryTypeSelect.disabled = true;
            }
        };

        document.getElementById('surgeryDateInput').value = toLocalISO(new Date());
        document.getElementById('notesInput').value = '';
        document.getElementById('surgeryModalOverlay').classList.add('active');

        setTimeout(() => document.getElementById('patientFilter')?.focus(), 150);
    } catch (e) { App.error('فشل تحميل البيانات: ' + e.message); }
});

document.getElementById('surgeryModalClose').addEventListener('click', () => document.getElementById('surgeryModalOverlay').classList.remove('active'));
document.getElementById('surgeryModalOverlay').addEventListener('click', e => { if (e.target.id === 'surgeryModalOverlay') e.target.classList.remove('active'); });

/* ═══════════════════════════════════════════════════════════
   ✨ فحص التعارض قبل حفظ العملية الجديدة
   ═══════════════════════════════════════════════════════════ */

async function findSurgeryConflicts({ doctorId, patientId, operationRoomId, surgeryDate }) {
    try {
        const params = new URLSearchParams();
        params.append('surgeryDateFrom', surgeryDate);
        params.append('surgeryDateTo', surgeryDate);
        params.append('showDeleted', 'false');
        params.append('page', '0');
        params.append('size', '200');
        params.append('sortBy', 'surgeryDate');
        params.append('sortDir', 'DESC');

        const result = await App.fetch(`/api/reception/surgeries/search?${params}`);
        const content = result.content || [];

        const active = content.filter(s =>
            s.phase === 'PHASE_ONE' || s.phase === 'PHASE_TWO'
        );

        const conflicts = {
            exact: [],
            samePatient: [],
            sameDoctor: [],
            sameRoom: []
        };

        active.forEach(s => {
            const isSamePatient = Number(s.patientId) === Number(patientId);
            const isSameDoctor = Number(s.doctorId) === Number(doctorId);
            const isSameRoom = Number(s.operationRoomId) === Number(operationRoomId);

            if (isSamePatient && isSameDoctor) conflicts.exact.push(s);
            if (isSamePatient) conflicts.samePatient.push(s);
            if (isSameDoctor) conflicts.sameDoctor.push(s);
            if (isSameRoom) conflicts.sameRoom.push(s);
        });

        return conflicts;
    } catch (e) {
        console.warn('[findSurgeryConflicts] فشل الفحص:', e);
        return null;
    }
}

function hasAnyConflict(c) {
    if (!c) return false;
    return c.exact.length > 0
        || c.samePatient.length > 0
        || c.sameDoctor.length > 0
        || c.sameRoom.length > 0;
}

async function showConflictWarning(conflicts) {
    const details = [];
    const hasExact = conflicts.exact.length > 0;

    if (hasExact) {
        details.push('<div style="margin-bottom:0.7rem;padding:0.6rem;background:rgba(191,97,106,0.1);border-right:3px solid #bf616a;border-radius:0.4rem;">');
        details.push('<strong style="color:#bf616a;">🔴 تطابق كامل — احتمال خطأ إدخال</strong><br>');
        details.push('<span style="font-size:0.85rem;">المريض <b>' + escapeHtml(conflicts.exact[0].patientFullName) + '</b> عنده بالفعل عملية مع نفس الدكتور <b>' + escapeHtml(conflicts.exact[0].doctorFullName) + '</b> في نفس اليوم:</span>');
        conflicts.exact.forEach(s => {
            details.push(`<div style="font-size:0.8rem;margin-top:0.3rem;">• العملية #${s.surgeryId} — ${s.surgeryStatus === 'SCHEDULED' ? 'مجدولة' : 'جارية'}</div>`);
        });
        details.push('</div>');
    }

    const samePatientOnly = conflicts.samePatient.filter(s => !conflicts.exact.includes(s));
    if (samePatientOnly.length > 0) {
        details.push('<div style="margin-bottom:0.7rem;padding:0.6rem;background:rgba(217,119,6,0.1);border-right:3px solid #d97706;border-radius:0.4rem;">');
        details.push('<strong style="color:#d97706;">⚠️ نفس المريض عنده عملية تانية</strong><br>');
        samePatientOnly.forEach(s => {
            details.push(`<div style="font-size:0.8rem;">• العملية #${s.surgeryId} — دكتور ${escapeHtml(s.doctorFullName)} — ${s.surgeryStatus === 'SCHEDULED' ? 'مجدولة' : 'جارية'}</div>`);
        });
        details.push('</div>');
    }

    const sameDoctorOnly = conflicts.sameDoctor.filter(s => !conflicts.exact.includes(s));
    if (sameDoctorOnly.length > 0) {
        details.push('<div style="margin-bottom:0.7rem;padding:0.6rem;background:rgba(59,130,246,0.1);border-right:3px solid #3b82f6;border-radius:0.4rem;">');
        details.push('<strong style="color:#3b82f6;">📅 الدكتور عنده عملية تانية</strong><br>');
        sameDoctorOnly.forEach(s => {
            details.push(`<div style="font-size:0.8rem;">• العملية #${s.surgeryId} — مريض ${escapeHtml(s.patientFullName)} — ${s.surgeryStatus === 'SCHEDULED' ? 'مجدولة' : 'جارية'}</div>`);
        });
        details.push('</div>');
    }

    const sameRoomOnly = conflicts.sameRoom.filter(s =>
        !conflicts.exact.includes(s) && !conflicts.sameDoctor.includes(s)
    );
    if (sameRoomOnly.length > 0) {
        details.push('<div style="margin-bottom:0.7rem;padding:0.6rem;background:rgba(139,92,246,0.1);border-right:3px solid #8b5cf6;border-radius:0.4rem;">');
        details.push('<strong style="color:#8b5cf6;">🚪 الغرفة محجوزة</strong><br>');
        sameRoomOnly.forEach(s => {
            details.push(`<div style="font-size:0.8rem;">• العملية #${s.surgeryId} — مريض ${escapeHtml(s.patientFullName)} — دكتور ${escapeHtml(s.doctorFullName)}</div>`);
        });
        details.push('</div>');
    }

    const title = hasExact
        ? '🔴 تطابق كامل — هل أنت متأكد؟'
        : '⚠️ تعارض محتمل';

    const result = await Swal.fire({
        icon: 'warning',
        title: title,
        html: `
            <div style="text-align:right;direction:rtl;">
                <div style="max-height:300px;overflow-y:auto;">${details.join('')}</div>
                <p style="margin-top:0.8rem;font-size:0.85rem;color:#666;line-height:1.6;">
                    هل تريد المتابعة على أي حال؟<br>
                    <small>ملاحظة: العمليتين مش هيشتغلوا في نفس الوقت — لازم تبدأ واحدة وتنهيها قبل التانية.</small>
                </p>
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: hasExact ? 'نعم، احفظ رغم التطابق' : 'نعم، احفظ',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: hasExact ? '#bf616a' : '#d97706',
        cancelButtonColor: '#6c757d',
        width: 600
    });

    return result.isConfirmed;
}

document.getElementById('surgeryForm').addEventListener('submit', async e => {
    e.preventDefault();

    const patientId = selectedPatientId || Number(patientSelectEl?.value) || 0;
    if (!Number.isInteger(patientId) || patientId <= 0) {
        App.error('يرجى اختيار المريض من القائمة');
        patientFilterInput?.focus();
        return;
    }

    const doctorId = Number(document.getElementById('doctorSelect').value);
    if (!Number.isInteger(doctorId) || doctorId <= 0) { App.error('يرجى اختيار الطبيب الجراح'); return; }

    const operationRoomId = Number(document.getElementById('operationRoomSelect').value);
    if (!Number.isInteger(operationRoomId) || operationRoomId <= 0) { App.error('يرجى اختيار غرفة العمليات'); return; }

    const surgeryTypeSelect = document.getElementById('surgeryTypeSelect');
    const surgeryTypeId = Number(surgeryTypeSelect.value);
    if (!Number.isInteger(surgeryTypeId) || surgeryTypeId <= 0) {
        App.error('يرجى اختيار نوع العملية (بعد اختيار الطبيب)');
        surgeryTypeSelect?.focus();
        return;
    }

    const surgeryDate = document.getElementById('surgeryDateInput').value;
    if (!surgeryDate) { App.error('يرجى اختيار التاريخ'); return; }

    const conflicts = await findSurgeryConflicts({
        doctorId,
        patientId,
        operationRoomId,
        surgeryDate
    });

    if (hasAnyConflict(conflicts)) {
        const proceed = await showConflictWarning(conflicts);
        if (!proceed) {
            return;
        }
    }

    const data = {
        patientId,
        doctorId,
        operationRoomId,
        surgeryTypeId,
        surgeryDate,
        notes: document.getElementById('notesInput').value
    };

    const submitBtn = e.target.querySelector('.btn-save');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        const created = await App.fetch('/api/reception/surgeries', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        document.getElementById('surgeryModalOverlay').classList.remove('active');
        App.success(`<div style="display:flex;flex-direction:column;gap:5px;"><strong style="color:var(--success);">✅ تم إنشاء العملية #${created.surgeryId}</strong><span style="font-size:0.8rem;">👤 ${escapeHtml(created.patientFullName)}</span><span style="font-size:0.8rem;">👨‍⚕️ ${escapeHtml(created.doctorFullName)}</span></div>`);
        loadSurgeriesByPhase('phase1');
    } catch (e) {
        App.error(e.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

async function startSurgery(id) {
    try {
        await App.fetch(`/api/reception/surgeries/${id}/start`, { method: 'POST' });
        App.success(`▶️ بدأت العملية #${id}`);
        loadSurgeriesByPhase('phase1');
        loadSurgeriesByPhase('phase2');
    } catch (e) { App.error(e.message); }
}

let currentSurgeryIdForFinish = null;
let operationsStaffList = [];
let anesthesiaDoctorsList = [];
let anesthesiaTypesList = [];

async function loadAnesthesiaTypes() {
    try {
        anesthesiaTypesList = unwrap(await App.fetch('/api/admin/surgery-types/anesthesia-types'));
    } catch (e) {
        console.warn('فشل تحميل أنواع التخدير:', e);
        anesthesiaTypesList = [];
    }
    populateAnesthesiaTypeSelect();
}

function populateAnesthesiaTypeSelect() {
    const select = document.getElementById('anesthesiaTypeSelect');
    if (!select) return;
    select.innerHTML = '<option value="">— اختر نوع التخدير —</option>' +
        anesthesiaTypesList.map(t =>
            `<option value="${t.surgeryTypeId}">${escapeHtml(t.surgeryTypeName)}</option>`
        ).join('');
}

function handleAnesthesiaDoctorChange() {
    const doctorId = document.getElementById('anesthesiaDoctorSelect').value;
    const typeField = document.getElementById('anesthesiaTypeField');
    const typeSelect = document.getElementById('anesthesiaTypeSelect');

    if (!typeField || !typeSelect) return;

    if (doctorId && Number(doctorId) > 0) {
        typeField.style.display = 'block';
        if (anesthesiaTypesList.length > 0 && !typeSelect.value) {
            typeSelect.value = anesthesiaTypesList[0].surgeryTypeId;
        }
    } else {
        typeField.style.display = 'none';
        typeSelect.value = '';
    }
}

async function openFinishSurgeryModal(surgeryId) {
    currentSurgeryIdForFinish = surgeryId;
    try {
        const rawStaff = unwrap(await App.fetch('/api/reception/staff/medical'));
        const allStaff = rawStaff.map(normalizeStaff);

        operationsStaffList = allStaff.filter(s =>
            ['OPERATIONS_NURSE','OPERATIONS_CLEANER','ANESTHESIA_TECH'].includes(s.staffType));

        const staffInfoEl = document.getElementById('operationsStaffInfo');
        if (operationsStaffList.length === 0) {
            staffInfoEl.className = 'info-box warning'; staffInfoEl.style.display = 'block';
            staffInfoEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i> لا يوجد طاقم عمليات مسجل.';
        } else staffInfoEl.style.display = 'none';
        document.getElementById('operationsStaffContainer').innerHTML = '';
        if (operationsStaffList.length > 0) addOperationsStaffRow();

        try {
            anesthesiaDoctorsList = unwrap(await App.fetch('/api/admin/doctors/available-anesthesiologists'));
        } catch (e) { anesthesiaDoctorsList = []; }

        const anesthesiaSelect = document.getElementById('anesthesiaDoctorSelect');
        if (anesthesiaDoctorsList.length === 0) {
            anesthesiaSelect.innerHTML = '<option value="">— لا يوجد أطباء تخدير متاحين حالياً —</option>';
            anesthesiaSelect.disabled = true;
        } else {
            anesthesiaSelect.innerHTML = '<option value="">— بدون طبيب تخدير —</option>' +
                anesthesiaDoctorsList.map(d => {
                    const pk = getDoctorPk(d);
                    return pk !== null ? `<option value="${pk}">${escapeHtml(d.doctorFullName)}</option>` : '';
                }).join('');
            anesthesiaSelect.disabled = false;
        }

        await loadAnesthesiaTypes();
        const typeField = document.getElementById('anesthesiaTypeField');
        const typeSelect = document.getElementById('anesthesiaTypeSelect');
        if (typeField) typeField.style.display = 'none';
        if (typeSelect) typeSelect.value = '';

        const rooms = unwrap(await App.fetch('/api/admin/rooms/available'));
        const recoveryRooms = rooms.filter(r => r.roomClass === 'INTERNAL_STANDARD' || r.roomClass === 'INTERNAL_VIP');
        const select = document.getElementById('recoveryRoomSelect');
        const roomsInfoEl = document.getElementById('recoveryRoomsInfo');
        if (recoveryRooms.length === 0) {
            select.innerHTML = '<option value="">-- لا توجد غرف إفاقة متاحة --</option>';
            roomsInfoEl.className = 'info-box warning'; roomsInfoEl.style.display = 'block';
            roomsInfoEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i> لا توجد غرف إفاقة متاحة.';
        } else {
            select.innerHTML = '<option value="">— اختر غرفة الإفاقة —</option>' +
                recoveryRooms.map(r => `<option value="${r.roomId}">${escapeHtml(r.roomNumber)} (${r.roomClass === 'INTERNAL_VIP' ? 'VIP' : 'عادية'})</option>`).join('');
            roomsInfoEl.style.display = 'none';
        }
        document.getElementById('finishSurgeryModalOverlay').classList.add('active');
    } catch (e) { App.error('فشل تحميل البيانات: ' + e.message); }
}

function updateStaffDropdowns(containerId, selectClass) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const selects = container.querySelectorAll('.' + selectClass);
    const selectedIds = Array.from(selects).map(s => s.value).filter(v => v !== '');

    selects.forEach(sel => {
        const currentValue = sel.value;
        const options = sel.querySelectorAll('option');
        options.forEach(opt => {
            if (!opt.value) return;
            if (selectedIds.includes(opt.value) && opt.value !== currentValue) {
                opt.disabled = true;
                opt.style.display = 'none';
            } else {
                opt.disabled = false;
                opt.style.display = '';
            }
        });
    });
}

function addOperationsStaffRow() {
    const container = document.getElementById('operationsStaffContainer');
    const div = document.createElement('div');
    div.className = 'staff-row';
    div.innerHTML = `
        <select class="operations-staff-select" onchange="updateStaffDropdowns('operationsStaffContainer', 'operations-staff-select')">
            <option value="">-- اختر فرد من طاقم العمليات --</option>
            ${operationsStaffList.map(s => {
                const label = s.staffType === 'OPERATIONS_NURSE' ? 'ممرض عمليات'
                    : s.staffType === 'OPERATIONS_CLEANER' ? 'عامل عمليات'
                    : s.staffType === 'ANESTHESIA_TECH' ? 'فني تخدير' : s.staffType;
                return `<option value="${s.staffId}" data-type="${s.staffType}">${escapeHtml(s.staffFullName)} -${label}</option>`;
            }).join('')}
        </select>
        <button type="button" class="btn-remove" onclick="this.parentElement.remove(); updateStaffDropdowns('operationsStaffContainer', 'operations-staff-select');"><i class="fas fa-times"></i></button>
    `;
    container.appendChild(div);
    updateStaffDropdowns('operationsStaffContainer', 'operations-staff-select');
}

document.getElementById('finishSurgeryModalClose').addEventListener('click', () => document.getElementById('finishSurgeryModalOverlay').classList.remove('active'));
document.getElementById('finishSurgeryModalOverlay').addEventListener('click', e => { if (e.target.id === 'finishSurgeryModalOverlay') e.target.classList.remove('active'); });

document.getElementById('finishSurgeryForm').addEventListener('submit', async e => {
    e.preventDefault();
    const recoveryRoomId = parseInt(document.getElementById('recoveryRoomSelect').value);
    if (!recoveryRoomId) { App.error('يرجى اختيار غرفة الإفاقة'); return; }
    const staffList = [];
    document.querySelectorAll('#operationsStaffContainer .operations-staff-select').forEach(select => {
        const staffId = parseInt(select.value);
        if (staffId) {
            const staffType = select.querySelector(`option[value="${staffId}"]`).dataset.type;
            staffList.push({ staffId, role: staffType });
        }
    });
    if (staffList.length === 0) { App.error('يجب تسجيل فرد واحد على الأقل'); return; }

    const anesthesiaDoctorId = parseInt(document.getElementById('anesthesiaDoctorSelect').value);
    let anesthesiaTypeId = null;

    if (anesthesiaDoctorId) {
        anesthesiaTypeId = parseInt(document.getElementById('anesthesiaTypeSelect').value);
        if (!anesthesiaTypeId) {
            App.error('يجب تحديد نوع التخدير عند تعيين طبيب تخدير');
            document.getElementById('anesthesiaTypeSelect')?.focus();
            return;
        }
        staffList.push({ doctorId: anesthesiaDoctorId, role: 'ANESTHESIA_DOCTOR' });
    }

    const payload = {
        staffList,
        anesthesiaTypeId: anesthesiaTypeId || null
    };

    try {
        await App.fetch(`/api/reception/surgeries/${currentSurgeryIdForFinish}/finish?recoveryRoomId=${recoveryRoomId}`, {
            method: 'POST', body: JSON.stringify(payload)
        });
        document.getElementById('finishSurgeryModalOverlay').classList.remove('active');
        App.success(`⏹️ انتهت الجراحة #${currentSurgeryIdForFinish}`);
        loadSurgeriesByPhase('phase2');
        loadSurgeriesByPhase('phase3');
    } catch (e) { App.error(e.message); }
});

let currentSurgeryIdForComplete = null;
let wardStaffList = [];

async function openCompleteSurgeryModal(surgeryId) {
    currentSurgeryIdForComplete = surgeryId;
    try {
        const rawStaff = unwrap(await App.fetch('/api/reception/staff/medical'));
        const allStaff = rawStaff.map(normalizeStaff);

        wardStaffList = allStaff.filter(s =>
            ['WARD_NURSE','WARD_CLEANER'].includes(s.staffType));

        const infoEl = document.getElementById('wardStaffInfo');
        if (wardStaffList.length === 0) {
            infoEl.className = 'info-box warning'; infoEl.style.display = 'block';
            infoEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i> لا يوجد طاقم إفاقة مسجل.';
        } else infoEl.style.display = 'none';
        document.getElementById('wardStaffContainer').innerHTML = '';
        if (wardStaffList.length > 0) addWardStaffRow();
        document.getElementById('completeSurgeryModalOverlay').classList.add('active');
    } catch (e) { App.error('فشل تحميل البيانات: ' + e.message); }
}

function addWardStaffRow() {
    const container = document.getElementById('wardStaffContainer');
    const div = document.createElement('div');
    div.className = 'staff-row';
    div.innerHTML = `
        <select class="ward-staff-select" onchange="updateStaffDropdowns('wardStaffContainer', 'ward-staff-select')">
            <option value="">-- اختر فرد من طاقم الإفاقة --</option>
            ${wardStaffList.map(s => `<option value="${s.staffId}" data-type="${s.staffType}">${escapeHtml(s.staffFullName)} -${s.staffType === 'WARD_NURSE' ? 'ممرض داخلي' : 'عامل داخلي'}</option>`).join('')}
        </select>
        <button type="button" class="btn-remove" onclick="this.parentElement.remove(); updateStaffDropdowns('wardStaffContainer', 'ward-staff-select');"><i class="fas fa-times"></i></button>
    `;
    container.appendChild(div);
    updateStaffDropdowns('wardStaffContainer', 'ward-staff-select');
}

document.getElementById('completeSurgeryModalClose').addEventListener('click', () => document.getElementById('completeSurgeryModalOverlay').classList.remove('active'));
document.getElementById('completeSurgeryModalOverlay').addEventListener('click', e => { if (e.target.id === 'completeSurgeryModalOverlay') e.target.classList.remove('active'); });

document.getElementById('completeSurgeryForm').addEventListener('submit', async e => {
    e.preventDefault();
    const staffList = [];
    document.querySelectorAll('#wardStaffContainer .ward-staff-select').forEach(select => {
        const staffId = parseInt(select.value);
        if (staffId) {
            const role = select.querySelector(`option[value="${staffId}"]`).dataset.type;
            staffList.push({ staffId, role });
        }
    });
    if (staffList.length === 0) { App.error('يجب تسجيل فرد واحد على الأقل'); return; }
    try {
        await App.fetch(`/api/reception/surgeries/${currentSurgeryIdForComplete}/complete`, {
            method: 'POST', body: JSON.stringify({ staffList })
        });
        document.getElementById('completeSurgeryModalOverlay').classList.remove('active');
        App.success(`✅ تم إغلاق العملية #${currentSurgeryIdForComplete}`);
        loadSurgeriesByPhase('phase3');
        loadSurgeriesByPhase('completed');
    } catch (e) { App.error(e.message); }
});

async function cancelSurgery(id) {
    const ok = await App.confirm({ title: 'إلغاء العملية', text: 'هل أنت متأكد من إلغاء هذه العملية؟', confirmText: 'نعم، إلغاء', danger: true });
    if (ok) {
        try {
            await App.fetch(`/api/reception/surgeries/${id}/cancel?reason=إلغاء يدوي`, { method: 'POST' });
            App.warning(`⚠️ تم إلغاء العملية #${id}`);
            loadSurgeriesByPhase(currentTab);
        } catch (e) { App.error(e.message); }
    }
}

/* ═══════════════════════════════════════════════════════════════
   ✨ جديد: بدء إفاقة مباشرة (بدون إجراء عملية)
   ═══════════════════════════════════════════════════════════════ */
let currentSurgeryIdForRecovery = null;

async function openStartRecoveryModal(surgeryId) {
    currentSurgeryIdForRecovery = surgeryId;
    try {
        const rooms = unwrap(await App.fetch('/api/admin/rooms/available'));
        const recoveryRooms = rooms.filter(r =>
            r.roomClass === 'INTERNAL_STANDARD' || r.roomClass === 'INTERNAL_VIP');

        const select = document.getElementById('directRecoveryRoomSelect');
        const info = document.getElementById('directRecoveryRoomsInfo');

        if (recoveryRooms.length === 0) {
            select.innerHTML = '<option value="">— لا توجد غرف إفاقة متاحة —</option>';
            info.className = 'info-box warning';
            info.style.display = 'block';
            info.innerHTML = '<i class="fas fa-exclamation-triangle"></i> لازم تكون فيه غرفة إفاقة متاحة';
        } else {
            select.innerHTML = '<option value="">— اختر غرفة الإفاقة —</option>' +
                recoveryRooms.map(r =>
                    `<option value="${r.roomId}">${escapeHtml(r.roomNumber)} (${r.roomClass === 'INTERNAL_VIP' ? 'VIP' : 'عادية'})</option>`
                ).join('');
            info.style.display = 'none';
        }

        document.getElementById('startRecoveryModalOverlay').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل غرف الإفاقة: ' + e.message);
    }
}

document.getElementById('startRecoveryModalClose').addEventListener('click', () => {
    document.getElementById('startRecoveryModalOverlay').classList.remove('active');
});

document.getElementById('startRecoveryModalOverlay').addEventListener('click', e => {
    if (e.target.id === 'startRecoveryModalOverlay') e.target.classList.remove('active');
});

document.getElementById('startRecoveryForm').addEventListener('submit', async e => {
    e.preventDefault();
    const recoveryRoomId = parseInt(document.getElementById('directRecoveryRoomSelect').value);
    if (!recoveryRoomId) { App.error('يرجى اختيار غرفة الإفاقة'); return; }

    const submitBtn = e.target.querySelector('.btn-save');
    const original = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري التنفيذ...';

    try {
        await App.fetch(
            `/api/reception/surgeries/${currentSurgeryIdForRecovery}/start-recovery?recoveryRoomId=${recoveryRoomId}`,
            { method: 'POST', body: JSON.stringify({ staffList: [] }) }
        );
        document.getElementById('startRecoveryModalOverlay').classList.remove('active');
        App.success(`🛏️ تم نقل المريض لغرفة الإفاقة — العملية #${currentSurgeryIdForRecovery}`);
        loadSurgeriesByPhase('phase1');
        loadSurgeriesByPhase('phase3');
    } catch (e) {
        App.error(e.message);
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = original;
    }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        detailsModalOverlay.classList.remove('active');
        invoiceModalOverlay.classList.remove('active');
        document.getElementById('startRecoveryModalOverlay')?.classList.remove('active');
    }
});

loadSurgeriesByPhase('phase1');