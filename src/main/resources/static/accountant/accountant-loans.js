/* ═══════════════════════════════════════════════════════════════
   ACCOUNTANT-LOANS.JS v2
   — Tooltips + Empty States + Smart Numbers
   ═══════════════════════════════════════════════════════════════ */

/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;
function fmtMoney(v) {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtAcctMoney(v) {
    return (App.accountantUI && App.accountantUI.isEnabled('smartNumbers'))
        ? App.accountantUI.fmtSmart(v)
        : fmtMoney(v);
}
function fmtInt(v) { return v === null || v === undefined ? 0 : Number(v).toLocaleString('en-EG'); }
function addLabelTip(elementId, text) {
    if (!App.accountantUI || !App.accountantUI.isEnabled('tooltips')) return;
    const el = document.getElementById(elementId);
    if (!el) return;
    const label = el.closest('.stat-card')?.querySelector('.stat-label')
              || el.closest('.stat-info')?.querySelector('.stat-label');
    if (!label || label.querySelector('.tip-icon')) return;
    label.insertAdjacentHTML('beforeend', App.accountantUI.tipIcon(text));
}
function toLocalISO(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}
function fmtDate(str) {
    if (!str) return '—';
    const d = new Date(str);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

/* ═══ State ═══ */
const API = '/api/accountant/loans';
let currentPage = 0;
let loansCache = [];
let staffCache = [];
let currentLoan = null;
let quickRepayLoan = null;

/* ═══ Load Staff List ═══ */
async function loadStaff() {
    try {
        staffCache = await App.fetch(API + '/staff-list') || [];
        const filterSel = document.getElementById('filterStaff');
        const formSel = document.getElementById('fStaff');

        const opts = staffCache.map(s =>
            `<option value="${s.staffId}">${escapeHtml(s.staffFullName)}</option>`
        ).join('');

        filterSel.innerHTML = '<option value="">كل الموظفين</option>' + opts;
        formSel.innerHTML = '<option value="">اختر الموظف...</option>' + opts;
    } catch (e) {
        App.error('فشل تحميل الموظفين: ' + e.message);
    }
}

/* ═══ Load List ═══ */
async function loadList(page = 0) {
    currentPage = page;
    const staffId = document.getElementById('filterStaff').value;
    const status = document.getElementById('filterStatus').value;
    const from = document.getElementById('dateFrom').value;
    const to = document.getElementById('dateTo').value;

    const tbody = document.getElementById('tableBody');
    tbody.innerHTML = '<tr><td colspan="9" class="empty-state"><i class="fas fa-spinner fa-spin"></i> جاري التحميل...</td></tr>';

    try {
        const summary = await App.fetch(API + '/summary');
        document.getElementById('statTotalLoans').innerHTML = fmtAcctMoney(summary.totalLoans);
        document.getElementById('statTotalPaid').innerHTML = fmtAcctMoney(summary.totalPaid);
        document.getElementById('statRemaining').innerHTML = fmtAcctMoney(summary.totalRemaining);
        document.getElementById('statActive').textContent = fmtInt(summary.activeCount);

        addLabelTip('statTotalLoans', 'إجمالي كل السلف الممنوحة (حتى المسددة)');
        addLabelTip('statTotalPaid', 'إجمالي ما تم استرداده من الموظفين');
        addLabelTip('statRemaining', 'إجمالي المتبقي على الموظفين حالياً');
        addLabelTip('statActive', 'عدد السلف النشطة اللي لسه عليها رصيد');

        const params = new URLSearchParams();
        if (staffId) params.append('staffId', staffId);
        if (status) params.append('status', status);
        if (from) params.append('from', from);
        if (to) params.append('to', to);
        params.append('page', page);
        params.append('size', 20);

        const data = await App.fetch(API + '?' + params.toString());
        loansCache = data?.content || [];
        renderTable(data);
        renderPagination(data);
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="9" style="color:var(--danger);">
            <i class="fas fa-exclamation-circle"></i> ${escapeHtml(err.message)}
        </td></tr>`;
        document.getElementById('pagination').innerHTML = '';
    }
}

function renderTable(data) {
    const tbody = document.getElementById('tableBody');
    const content = data?.content || [];

    if (content.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9">${
            App.accountantUI.emptyState({
                icon: 'fa-hand-holding-usd',
                title: 'لا توجد سلف',
                subtitle: 'لم يتم تسجيل أي سلفة في الفترة',
                tips: [
                    'جرّب توسيع نطاق التاريخ',
                    'غيّر فلتر الحالة (نشطة / مكتملة)',
                    'السلف المسددة بالكامل تظهر أيضاً'
                ]
            })
        }</td></tr>`;
        return;
    }

    const startIdx = (data.number || 0) * (data.size || 20);

    tbody.innerHTML = content.map((l, idx) => {
        const statusBadge = l.status === 'Completed'
            ? '<span class="badge badge-success"><i class="fas fa-check-circle"></i> مكتملة</span>'
            : '<span class="badge badge-warning"><i class="fas fa-clock"></i> نشطة</span>';

        const dateStr = l.loanDate ? fmtDate(l.loanDate) : '—';
        const isActive = l.status !== 'Completed';

        const quickRepayBtn = isActive
            ? `<button class="btn-icon repay" data-repay-id="${l.loanId}" title="سداد سريع">
                   <i class="fas fa-money-bill-wave"></i>
               </button>`
            : '';

        return `
            <tr>
                <td>${startIdx + idx + 1}</td>
                <td><strong>${escapeHtml(l.staffName) || '—'}</strong></td>
                <td><span class="badge badge-info">${escapeHtml(l.staffTypeLabel) || '—'}</span></td>
                <td>${dateStr}</td>
                <td><span class="money">${fmtMoney(l.loanAmount)}</span></td>
                <td><span class="money positive">${fmtMoney(l.paidAmount)}</span></td>
                <td><span class="money negative">${fmtMoney(l.remainingAmount)}</span></td>
                <td>${statusBadge}</td>
                <td>
                    <div class="actions-cell">
                        ${quickRepayBtn}
                        <button class="btn-icon view" data-action="details" data-id="${l.loanId}" title="التفاصيل والسداد">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn-icon edit" data-id="${l.loanId}" title="تعديل">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon delete" data-id="${l.loanId}" title="حذف">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>`;
    }).join('');

    tbody.querySelectorAll('[data-repay-id]').forEach(b =>
        b.addEventListener('click', () => openQuickRepay(parseInt(b.dataset.repayId))));
    tbody.querySelectorAll('[data-action="details"]').forEach(b =>
        b.addEventListener('click', () => openDetails(parseInt(b.dataset.id))));
    tbody.querySelectorAll('.btn-icon.edit').forEach(b =>
        b.addEventListener('click', () => openEdit(parseInt(b.dataset.id))));
    tbody.querySelectorAll('.btn-icon.delete').forEach(b =>
        b.addEventListener('click', () => confirmDelete(parseInt(b.dataset.id))));
}

function renderPagination(data) {
    const bar = document.getElementById('pagination');
    const totalPages = data?.totalPages || 0;
    const currentPg = data?.number || 0;
    const totalElements = data?.totalElements || 0;

    if (totalPages <= 1) {
        bar.innerHTML = totalElements > 0
            ? `<span class="page-info">إجمالي ${fmtInt(totalElements)} سلفة</span>` : '';
        return;
    }

    bar.innerHTML = `
        <button ${currentPg === 0 ? 'disabled' : ''} onclick="loadList(${currentPg - 1})">
            <i class="fas fa-angle-right"></i> السابق
        </button>
        <span class="page-info">صفحة ${currentPg + 1} من ${totalPages} (${fmtInt(totalElements)} سلفة)</span>
        <button ${currentPg >= totalPages - 1 ? 'disabled' : ''} onclick="loadList(${currentPg + 1})">
            التالي <i class="fas fa-angle-left"></i>
        </button>
    `;
}

/* ═══ Quick Repay Modal ═══ */
const quickRepayOverlay = document.getElementById('quickRepayModalOverlay');
const quickRepayForm = document.getElementById('quickRepayForm');

function openQuickRepay(loanId) {
    const loan = loansCache.find(l => l.loanId === loanId);
    if (!loan) { App.error('السلفة غير موجودة'); return; }
    if (loan.status === 'Completed') { App.warning('السلفة مكتملة بالفعل'); return; }

    quickRepayLoan = loan;

    document.getElementById('quickRepayInfo').innerHTML = `
        <strong>${escapeHtml(loan.staffName)}</strong> —
        المتبقي: <strong style="color:var(--danger);">${fmtMoney(loan.remainingAmount)} ج.م</strong>
    `;

    document.getElementById('qrAmount').value = '';
    document.getElementById('qrAmount').max = loan.remainingAmount;
    document.getElementById('qrDate').value = toLocalISO(new Date());
    document.getElementById('qrNotes').value = '';

    quickRepayOverlay.classList.add('active');
    setTimeout(() => document.getElementById('qrAmount').focus(), 150);
}

document.getElementById('quickRepayModalClose').addEventListener('click', () => {
    quickRepayOverlay.classList.remove('active');
    quickRepayLoan = null;
});

quickRepayOverlay.addEventListener('click', (e) => {
    if (e.target === quickRepayOverlay) {
        quickRepayOverlay.classList.remove('active');
        quickRepayLoan = null;
    }
});

quickRepayForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!quickRepayLoan) return;

    const amount = parseFloat(document.getElementById('qrAmount').value);
    const date = document.getElementById('qrDate').value;
    const notes = document.getElementById('qrNotes').value.trim() || null;

    if (isNaN(amount) || amount <= 0) { App.warning('أدخل مبلغاً صحيحاً'); return; }
    if (!date) { App.warning('اختر التاريخ'); return; }
    if (amount > Number(quickRepayLoan.remainingAmount)) {
        App.warning(`المبلغ أكبر من المتبقي (${fmtMoney(quickRepayLoan.remainingAmount)} ج.م)`);
        return;
    }

    const btn = document.getElementById('quickRepaySubmitBtn');
    const original = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch(`${API}/${quickRepayLoan.loanId}/repay`, {
            method: 'POST',
            body: JSON.stringify({
                repaymentAmount: amount,
                repaymentDate: date,
                notes: notes
            })
        });

        quickRepayOverlay.classList.remove('active');
        App.success(`✅ تم تسجيل سداد ${fmtMoney(amount)} ج.م`);
        quickRepayLoan = null;
        loadList(currentPage);
    } catch (err) {
        App.error(err.message || 'فشل الحفظ');
    } finally {
        btn.disabled = false;
        btn.innerHTML = original;
    }
});

/* ═══ Loan Modal ═══ */
const loanModal = document.getElementById('loanModalOverlay');
const loanForm = document.getElementById('loanForm');

document.getElementById('addBtn').addEventListener('click', () => {
    document.getElementById('loanId').value = '';
    document.getElementById('loanModalTitle').textContent = 'إضافة سلفة';
    loanForm.reset();
    document.getElementById('fDate').value = toLocalISO(new Date());
    loanModal.classList.add('active');
    setTimeout(() => document.getElementById('fStaff').focus(), 200);
});

document.getElementById('loanModalClose').addEventListener('click', () => loanModal.classList.remove('active'));
loanModal.addEventListener('click', e => { if (e.target === loanModal) loanModal.classList.remove('active'); });

function openEdit(loanId) {
    const loan = loansCache.find(l => l.loanId === loanId);
    if (!loan) { App.error('السلفة غير موجودة'); return; }
    document.getElementById('loanId').value = loan.loanId;
    document.getElementById('loanModalTitle').textContent = 'تعديل سلفة';
    document.getElementById('fStaff').value = loan.staffId || '';
    document.getElementById('fAmount').value = loan.loanAmount || '';
    document.getElementById('fDate').value = loan.loanDate
        ? loan.loanDate.substring(0, 10)
        : toLocalISO(new Date());
    document.getElementById('fNotes').value = loan.notes || '';
    loanModal.classList.add('active');
}

loanForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const id = document.getElementById('loanId').value;
    const staffId = document.getElementById('fStaff').value ? parseInt(document.getElementById('fStaff').value) : null;
    const amount = parseFloat(document.getElementById('fAmount').value);
    const date = document.getElementById('fDate').value || null;
    const notes = document.getElementById('fNotes').value.trim() || null;

    if (!staffId) { App.warning('اختر الموظف'); return; }
    if (isNaN(amount) || amount <= 0) { App.warning('أدخل مبلغاً صحيحاً'); return; }

    const payload = { staffId, loanAmount: amount, loanDate: date, notes };

    const isEdit = !!id;
    const submitBtn = document.getElementById('loanSubmitBtn');
    const originalHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch(isEdit ? `${API}/${id}` : API, {
            method: isEdit ? 'PUT' : 'POST',
            body: JSON.stringify(payload)
        });
        loanModal.classList.remove('active');
        App.success(isEdit ? 'تم التحديث بنجاح' : 'تمت إضافة السلفة');
        loadList(currentPage);
    } catch (err) {
        App.error(err.message || 'فشل الحفظ');
    } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalHTML;
    }
});

/* ═══ Details Modal ═══ */
const detailsModal = document.getElementById('detailsModalOverlay');

document.getElementById('detailsModalClose').addEventListener('click', () => detailsModal.classList.remove('active'));
detailsModal.addEventListener('click', e => { if (e.target === detailsModal) detailsModal.classList.remove('active'); });
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        loanModal.classList.remove('active');
        detailsModal.classList.remove('active');
        quickRepayOverlay.classList.remove('active');
        quickRepayLoan = null;
    }
});

async function openDetails(loanId) {
    try {
        const loan = await App.fetch(`${API}/${loanId}`);
        currentLoan = loan;

        const paid = Number(loan.paidAmount || 0);
        const total = Number(loan.loanAmount || 0);
        const pct = total > 0 ? Math.min(100, (paid / total) * 100) : 0;

        const statusBadge = loan.status === 'Completed'
            ? '<span class="badge badge-success">مكتملة</span>'
            : '<span class="badge badge-warning">نشطة</span>';

        document.getElementById('detailsContent').innerHTML = `
            <div class="details-grid">
                <div class="item">
                    <span class="lbl">الموظف</span>
                    <span class="val">${escapeHtml(loan.staffName) || '—'}</span>
                </div>
                <div class="item">
                    <span class="lbl">النوع</span>
                    <span class="val">${escapeHtml(loan.staffTypeLabel) || '—'}</span>
                </div>
                <div class="item">
                    <span class="lbl">المبلغ الكلي</span>
                    <span class="val">${fmtMoney(loan.loanAmount)} ج.م</span>
                </div>
                <div class="item">
                    <span class="lbl">المسدد</span>
                    <span class="val" style="color: var(--success);">${fmtMoney(loan.paidAmount)} ج.م</span>
                </div>
                <div class="item">
                    <span class="lbl">المتبقي</span>
                    <span class="val" style="color: var(--danger);">${fmtMoney(loan.remainingAmount)} ج.م</span>
                </div>
                <div class="item">
                    <span class="lbl">الحالة</span>
                    <span class="val">${statusBadge}</span>
                </div>
            </div>

            <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--text-muted); font-weight:600;">
                <span>التقدم</span>
                <span>${pct.toFixed(1)}%</span>
            </div>
            <div class="progress-bar"><div class="fill" style="width:${pct}%;"></div></div>
        `;

        const repaySection = document.getElementById('repaySection');
        if (loan.status === 'Completed') {
            repaySection.style.display = 'none';
        } else {
            repaySection.style.display = 'block';
            document.getElementById('rAmount').value = '';
            document.getElementById('rAmount').max = loan.remainingAmount;
            document.getElementById('rDate').value = toLocalISO(new Date());
            document.getElementById('rNotes').value = '';
        }

        renderRepayments(loan.repayments || []);
        detailsModal.classList.add('active');
    } catch (err) {
        App.error(err.message);
    }
}

function renderRepayments(repayments) {
    const container = document.getElementById('repaymentsList');
    if (!repayments || repayments.length === 0) {
        container.innerHTML = `<div style="text-align:center;padding:1.5rem;color:var(--text-muted);">
            <i class="fas fa-inbox" style="font-size:1.5rem;opacity:0.4;display:block;margin-bottom:0.3rem;"></i>
            لا توجد سدادات بعد
        </div>`;
        return;
    }

    container.innerHTML = repayments.map(r => `
        <div class="repayment-item">
            <div>
                <div style="font-weight:800;color:var(--text-primary);font-family:monospace;">${fmtMoney(r.repaymentAmount)} ج.م</div>
                <div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.15rem;">
                    <i class="fas fa-calendar"></i> ${fmtDate(r.repaymentDate)}
                    ${r.notes ? ` — <span style="color:var(--text-secondary);">${escapeHtml(r.notes)}</span>` : ''}
                </div>
            </div>
            <button class="btn-icon delete" data-repay-del-id="${r.repaymentId}" title="حذف">
                <i class="fas fa-trash"></i>
            </button>
        </div>
    `).join('');

    container.querySelectorAll('[data-repay-del-id]').forEach(b =>
        b.addEventListener('click', () => deleteRepayment(parseInt(b.dataset.repayDelId))));
}

document.getElementById('repayForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentLoan) return;

    const amount = parseFloat(document.getElementById('rAmount').value);
    const date = document.getElementById('rDate').value;
    const notes = document.getElementById('rNotes').value.trim() || null;

    if (isNaN(amount) || amount <= 0) { App.warning('أدخل مبلغاً صحيحاً'); return; }
    if (!date) { App.warning('اختر التاريخ'); return; }
    if (amount > currentLoan.remainingAmount) {
        App.warning('المبلغ أكبر من المتبقي');
        return;
    }

    const payload = { repaymentAmount: amount, repaymentDate: date, notes };

    const btn = document.getElementById('repaySubmitBtn');
    const originalHTML = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        await App.fetch(`${API}/${currentLoan.loanId}/repay`, {
            method: 'POST',
            body: JSON.stringify(payload)
        });
        App.success('تم إضافة السداد بنجاح');
        await openDetails(currentLoan.loanId);
        loadList(currentPage);
    } catch (err) {
        App.error(err.message || 'فشل الحفظ');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
    }
});

async function deleteRepayment(repaymentId) {
    const ok = await App.confirm({
        title: 'حذف السداد؟',
        text: 'سيتم إرجاع المبلغ للمتبقي.',
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!ok) return;

    try {
        await App.fetch(`${API}/repayments/${repaymentId}`, { method: 'DELETE' });
        App.success('تم حذف السداد');
        if (currentLoan) await openDetails(currentLoan.loanId);
        loadList(currentPage);
    } catch (err) {
        App.error(err.message);
    }
}

/* ═══ Delete Loan ═══ */
async function confirmDelete(loanId) {
    const ok = await App.confirm({
        title: 'حذف السلفة؟',
        text: 'سيتم حذف كل السدادات المرتبطة. لا يمكن التراجع.',
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!ok) return;

    try {
        await App.fetch(`${API}/${loanId}`, { method: 'DELETE' });
        App.success('تم حذف السلفة');
        loadList(currentPage);
    } catch (err) {
        App.error(err.message || 'فشل الحذف');
    }
}

/* ═══ Filters ═══ */
document.getElementById('applyFilterBtn').addEventListener('click', () => loadList(0));
document.getElementById('resetBtn').addEventListener('click', () => {
    document.getElementById('filterStaff').value = '';
    document.getElementById('filterStatus').value = '';
    document.getElementById('dateFrom').value = '';
    document.getElementById('dateTo').value = '';
    loadList(0);
});

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Init ═══ */
(async function init() {
    await loadStaff();
    loadList(0);
})();