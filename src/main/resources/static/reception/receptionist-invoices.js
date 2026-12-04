/* ═══ Helpers ═══ */
    const escapeHtml = App.escapeHtml;

    function fmtMoney(v) {
        if (v === null || v === undefined) return '—';
        return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    /* ═══ State ═══ */
    let surgeriesList = [];
    let invoicesMap = {};
    let currentPage = 0;
    let pageSize = 20;
    let totalPages = 0;
    let totalElements = 0;

    /* ═══ Build URL ═══ */
    function buildSearchUrl() {
        const params = new URLSearchParams();
        const sid = document.getElementById('filterSurgeryId').value.trim();
        const name = document.getElementById('filterPatientName').value.trim();
        const from = document.getElementById('filterDateFrom').value;
        const to = document.getElementById('filterDateTo').value;

        if (sid) params.append('surgeryId', sid);
        if (name) params.append('patientName', name);
        if (from) params.append('surgeryDateFrom', from);
        if (to) params.append('surgeryDateTo', to);

        params.append('status', 'COMPLETED');
        params.append('page', currentPage);
        params.append('size', pageSize);
        params.append('sortBy', 'surgeryDate');
        params.append('sortDir', 'DESC');

        return `/api/reception/surgeries/search?${params.toString()}`;
    }

    /* ═══ Load Data ═══ */
    async function loadData() {
        const body = document.getElementById('tableBody');
        body.innerHTML = Array(5).fill(0).map(() =>
            `<tr>${'<td><div class="skeleton"></div></td>'.repeat(7)}</tr>`
        ).join('');
        document.getElementById('paginationBar').innerHTML = '';

        try {
            const page = await App.fetch(buildSearchUrl());
            surgeriesList = page.content || [];
            totalPages = page.totalPages || 0;
            totalElements = page.totalElements || 0;
            currentPage = page.number || 0;

            document.getElementById('totalCount').textContent = totalElements;

            invoicesMap = {};
            if (surgeriesList.length > 0) {
                // ✅ إصلاح: App.fetch بدل fetch العادي (يشتغل مع JWT + معالجة أخطاء موحدة)
                const results = await Promise.all(
                    surgeriesList.map(s =>
                        App.fetch(`/api/reception/patient-invoices/${s.surgeryId}`)
                            .catch(() => null)
                    )
                );
                surgeriesList.forEach((s, i) => {
                    if (results[i]) invoicesMap[s.surgeryId] = results[i];
                });
            }

            renderTable();
            renderPagination();
        } catch (err) {
            body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--danger);">${escapeHtml(err.message)}</td></tr>`;
        }
    }

    /* ═══ Render Table ═══ */
    function renderTable() {
        const body = document.getElementById('tableBody');
        const filterStatus = document.getElementById('filterInvoiceStatus').value;

        let filtered = surgeriesList;

        if (filterStatus === 'HAS') {
            filtered = surgeriesList.filter(s => invoicesMap[s.surgeryId]);
        } else if (filterStatus === 'MISSING') {
            filtered = surgeriesList.filter(s => !invoicesMap[s.surgeryId]);
        }

        if (filtered.length === 0) {
            body.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:3rem;">
                <i class="fas fa-inbox" style="font-size:3rem;color:var(--text-muted);display:block;margin-bottom:1rem;"></i>
                لا توجد فواتير مطابقة
            </td></tr>`;
            return;
        }

        body.innerHTML = filtered.map(s => {
            const inv = invoicesMap[s.surgeryId];

            if (!inv) {
                return `
                <tr>
                    <td>#${s.surgeryId}</td>
                    <td>${escapeHtml(s.patientFullName) || '—'}</td>
                    <td>${s.surgeryDate || '—'}</td>
                    <td colspan="3" style="text-align:center;" class="no-invoice">
                        <i class="fas fa-info-circle"></i> لم تُنشأ فاتورة بعد
                    </td>
                    <td>
                        <div class="action-btns">
                            <button class="btn-action btn-view" data-id="${s.surgeryId}" title="عرض"><i class="fas fa-eye"></i></button>
                        </div>
                    </td>
                </tr>`;
            }

            return `
                <tr>
                    <td>#${s.surgeryId}</td>
                    <td>${escapeHtml(s.patientFullName) || '—'}</td>
                    <td>${s.surgeryDate || '—'}</td>
                    <td><span class="money">${fmtMoney(inv.operationRoomFee)}</span></td>
                    <td><span class="money">${fmtMoney(inv.recoveryRoomFee)}</span></td>
                    <td><span class="money total">${fmtMoney(inv.totalAmount)}</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="btn-action btn-view" data-id="${s.surgeryId}" title="عرض الفاتورة"><i class="fas fa-eye"></i></button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        body.querySelectorAll('.btn-view').forEach(btn => {
            btn.addEventListener('click', () => openInvoiceModal(parseInt(btn.dataset.id)));
        });
    }

    /* ═══ Pagination ═══ */
    function renderPagination() {
        const bar = document.getElementById('paginationBar');
        if (totalPages <= 1) { bar.innerHTML = ''; return; }

        bar.innerHTML = `
            <button ${currentPage === 0 ? 'disabled' : ''} onclick="goToPage(0)">
                <i class="fas fa-angle-double-right"></i> الأولى
            </button>
            <button ${currentPage === 0 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})">
                <i class="fas fa-angle-right"></i> السابق
            </button>
            <span class="page-info">صفحة ${currentPage + 1} من ${totalPages} (${totalElements} عملية)</span>
            <button ${currentPage >= totalPages - 1 ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})">
                التالي <i class="fas fa-angle-left"></i>
            </button>
            <button ${currentPage >= totalPages - 1 ? 'disabled' : ''} onclick="goToPage(${totalPages - 1})">
                الأخيرة <i class="fas fa-angle-double-left"></i>
            </button>
        `;
    }

    function goToPage(page) {
        currentPage = page;
        loadData();
    }

    /* ═══ Invoice Modal ═══ */
    const invoiceModalOverlay = document.getElementById('invoiceModalOverlay');
    const invoiceModalContent = document.getElementById('invoiceModalContent');

    function openInvoiceModal(surgeryId) {
        const surgery = surgeriesList.find(s => s.surgeryId === surgeryId);
        const inv = invoicesMap[surgeryId];

        if (!surgery) { App.error('العملية غير موجودة'); return; }

        if (!inv) {
            invoiceModalContent.innerHTML = `
                <div class="invoice-header">
                    <div class="logo-circle"><i class="fas fa-stethoscope"></i></div>
                    <h2>مركز الجراحة العامة</h2>
                    <p>لا توجد فاتورة لهذه العملية</p>
                </div>
                <div class="invoice-info-grid">
                    <div class="info-item"><span class="label">رقم العملية</span><span class="value">#${surgeryId}</span></div>
                    <div class="info-item"><span class="label">المريض</span><span class="value">${escapeHtml(surgery.patientFullName) || '—'}</span></div>
                </div>
                <div class="empty-state">
                    <i class="fas fa-file-invoice"></i>
                    لم يتم إنشاء فاتورة لهذه العملية بعد
                </div>
                <button onclick="closeInvoiceModal()" style="width:100%; padding:0.85rem; border:2px solid var(--border); border-radius:0.8rem; background: var(--bg-hover); color: var(--text-secondary); font-weight:700; cursor:pointer; margin-top:1rem;">
                    <i class="fas fa-times"></i> إغلاق
                </button>
            `;
        } else {
            invoiceModalContent.innerHTML = `
                <div class="invoice-header">
                    <div class="logo-circle"><i class="fas fa-stethoscope"></i></div>
                    <h2>مركز الجراحة العامة</h2>
                    <p>فاتورة مجمعة — رقم #${inv.invoiceId || surgeryId}</p>
                </div>

                <div class="invoice-info-grid">
                    <div class="info-item"><span class="label">رقم العملية</span><span class="value">#${surgeryId}</span></div>
                    <div class="info-item"><span class="label">المريض</span><span class="value">${escapeHtml(surgery.patientFullName) || '—'}</span></div>
                    <div class="info-item"><span class="label">تاريخ العملية</span><span class="value">${surgery.surgeryDate || '—'}</span></div>
                    <div class="info-item"><span class="label">نوع العملية</span><span class="value">${escapeHtml(surgery.surgeryTypeName) || '—'}</span></div>
                    <div class="info-item"><span class="label">الطبيب الجراح</span><span class="value">${escapeHtml(surgery.doctorFullName) || '—'}</span></div>
                </div>

                <div class="invoice-breakdown">
                    <div class="breakdown-title"><i class="fas fa-list-ul"></i> تفاصيل الفاتورة</div>
                    <div class="breakdown-row">
                        <div class="row-label"><i class="fas fa-door-closed"></i> غرفة العمليات</div>
                        <div class="row-value">${fmtMoney(inv.operationRoomFee)}</div>
                    </div>
                    <div class="breakdown-row">
                        <div class="row-label"><i class="fas fa-bed"></i> غرفة الإفاقة</div>
                        <div class="row-value">${fmtMoney(inv.recoveryRoomFee)}</div>
                    </div>
                </div>

                <div class="invoice-total">
                    <span class="label"><i class="fas fa-coins"></i> الإجمالي</span>
                    <span class="value">${fmtMoney(inv.totalAmount)}</span>
                </div>

                <div style="display:flex; gap:0.5rem; margin-top:1.2rem; flex-wrap:wrap;">
                    <button onclick="closeInvoiceModal()" style="flex:1; min-width:120px; padding:0.85rem; border:2px solid var(--border); border-radius:0.8rem; background: var(--bg-hover); color: var(--text-secondary); font-family: inherit; font-size: 0.95rem; font-weight:700; cursor:pointer;">
                        <i class="fas fa-times"></i> إغلاق
                    </button>
                </div>
            `;
        }

        invoiceModalOverlay.classList.add('active');
    }

    function closeInvoiceModal() {
        invoiceModalOverlay.classList.remove('active');
    }

    document.getElementById('invoiceModalClose').addEventListener('click', closeInvoiceModal);
    invoiceModalOverlay.addEventListener('click', e => { if (e.target === invoiceModalOverlay) closeInvoiceModal(); });

    /* ═══ Filters ═══ */
    document.getElementById('searchBtn').addEventListener('click', () => {
        currentPage = 0;
        loadData();
    });

    document.getElementById('resetBtn').addEventListener('click', () => {
        document.querySelectorAll('.filter-panel input, .filter-panel select').forEach(el => el.value = '');
        currentPage = 0;
        loadData();
    });

    document.getElementById('filterInvoiceStatus').addEventListener('change', renderTable);

    document.querySelectorAll('.filter-panel input').forEach(inp => {
        inp.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                currentPage = 0;
                loadData();
            }
        });
    });

    /* ═══ Logout ═══ */
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') closeInvoiceModal();
    });

    /* ═══ Init ═══ */
    loadData();