const escapeHtml = App.escapeHtml;
const fmtMoney = (v) => {
    if (v === null || v === undefined) return '0.00';
    return Number(v).toLocaleString('en-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

/* ✨ إصلاح: تاريخ محلي بدل UTC (يمنع مشكلة "أمس") */
function todayLocal() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function getBatchStatusBadge(status, qty) {
    switch (status) {
        case 'ACTIVE':
            return Number(qty) > 0
                ? ''
                : '<span class="badge" style="background:#a0a8a0;color:white;font-size:0.6rem;padding:0.1rem 0.4rem;margin-right:0.3rem;">فارغة</span>';
        case 'DEPLETED':
            return '<span class="badge" style="background:#7b88a1;color:white;font-size:0.6rem;padding:0.1rem 0.4rem;margin-right:0.3rem;">مستنفدة</span>';
        case 'EXPIRED':
            return '<span class="badge" style="background:#bf616a;color:white;font-size:0.6rem;padding:0.1rem 0.4rem;margin-right:0.3rem;">منتهية</span>';
        case 'WRITTEN_OFF':
            return '<span class="badge" style="background:#4c566a;color:white;font-size:0.6rem;padding:0.1rem 0.4rem;margin-right:0.3rem;">تم التخلص</span>';
        case 'CANCELLED':
            return '<span class="badge" style="background:#d4a94b;color:white;font-size:0.6rem;padding:0.1rem 0.4rem;margin-right:0.3rem;">ملغاة</span>';
        default:
            return '';
    }
}

/* ═══ TABS ═══ */
let freeSaleLoaded = false;
document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.tab;
        document.getElementById('tab-' + tab).classList.add('active');
        if (tab === 'freesale' && !freeSaleLoaded) {
            freeSaleLoaded = true;
            searchFreeSales(0);
        }
    });
});

/* ═══ STATE ═══ */
let availableSurgeries = [];
let cartItems = [];
let cartEquipment = [];
let currentPage = 0;
const pageSize = 15;
let currentSurgery = null;
let editingInvoiceId = null;
let editingFreeSaleId = null;

let currentCartIdx = 0;
let fsCurrentCartIdx = 0;

let itemSearchAbort = null;
let itemSearchTimer = null;
let equipSearchAbort = null;
let equipSearchTimer = null;
let customerSearchAbort = null;
let customerSearchTimer = null;

let latestItemQueryToken = 0;
let latestEquipQueryToken = 0;
let latestFsItemQueryToken = 0;
let latestFsEquipQueryToken = 0;
let latestCustomerQueryToken = 0;

let isAddingItem = false;
let isAddingFsItem = false;
let isAddingEquip = false;
let isAddingFsEquip = false;

/* ✨ جديد: حالة عرض العمليات المخفية */
let showHiddenSurgeries = false;

/* ═══ BADGES ═══ */
function phaseBadge(phase) {
    const map = {
        'PHASE_ONE':   { cls: 'badge-phase-one',   txt: 'المرحلة 1' },
        'PHASE_TWO':   { cls: 'badge-phase-two',   txt: 'المرحلة 2 (جاري)' },
        'PHASE_THREE': { cls: 'badge-phase-three', txt: 'المرحلة 3 (إفاقة)' },
        'COMPLETED':   { cls: 'badge-active',      txt: 'مكتملة' },
        'CANCELLED':   { cls: 'badge-deleted',     txt: 'ملغاة' }
    };
    const m = map[phase] || { cls: '', txt: phase || '-' };
    return `<span class="badge ${m.cls}">${m.txt}</span>`;
}

/* ═══ SEARCH-LITE HELPERS ═══ */
async function searchItemsLite(query) {
    if (itemSearchAbort) try { itemSearchAbort.abort(); } catch(_) {}
    itemSearchAbort = new AbortController();
    try {
        return await App.fetch(
            `/api/items/search-lite?query=${encodeURIComponent(query)}&limit=20`,
            { signal: itemSearchAbort.signal }
        ) || [];
    } catch (e) {
        if (e.name === 'AbortError') return [];
        console.error('[searchItemsLite]', e);
        return [];
    }
}

async function searchEquipmentLite(query) {
    if (equipSearchAbort) try { equipSearchAbort.abort(); } catch(_) {}
    equipSearchAbort = new AbortController();
    try {
        return await App.fetch(
            `/api/equipments/search-lite?query=${encodeURIComponent(query)}&limit=20`,
            { signal: equipSearchAbort.signal }
        ) || [];
    } catch (e) {
        if (e.name === 'AbortError') return [];
        console.error('[searchEquipmentLite]', e);
        return [];
    }
}

async function searchCustomersLite(query) {
    if (customerSearchAbort) try { customerSearchAbort.abort(); } catch(_) {}
    customerSearchAbort = new AbortController();
    try {
        return await App.fetch(
            `/api/customers/search-lite?query=${encodeURIComponent(query)}&limit=20`,
            { signal: customerSearchAbort.signal }
        ) || [];
    } catch (e) {
        if (e.name === 'AbortError') return [];
        console.error('[searchCustomersLite]', e);
        return [];
    }
}

/* ═══════════════════════════════════════════════════════════
   ✨ العمليات المتاحة للصرف — معدّل لدعم الإخفاء/الإظهار
   ═══════════════════════════════════════════════════════════ */
async function loadAvailableSurgeries() {
    const tbody = document.getElementById('availableBody');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-row">جاري التحميل...</td></tr>';

    try {
        // ✨ دايماً نجيب الكل (مع المخفية) عشان نقدر نعدهم
        const data = await App.fetch('/api/export-invoices/available-surgeries?includeHidden=true');
        const allSurgeries = data || [];

        // ✨ نعد المخفية من الـ ALL
        const hiddenCount = allSurgeries.filter(s => s.hidden === true).length;

        // ✨ نفلتر حسب حالة الـ toggle
        availableSurgeries = showHiddenSurgeries
            ? allSurgeries
            : allSurgeries.filter(s => !s.hidden);

        document.getElementById('availableCount').textContent = availableSurgeries.length;
        renderAvailableSurgeries();
        updateHiddenToggle(hiddenCount);
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row" style="color:var(--danger);">فشل التحميل: ${escapeHtml(e.message)}</td></tr>`;
        document.getElementById('availableCount').textContent = '0';
    }
}

/* ✨ جديد: تحديث زرار "عرض المخفية" (يظهر فقط لو فيه مخفية) */
function updateHiddenToggle(hiddenCount) {
    const btn = document.getElementById('toggleHiddenBtn');
    if (!btn) return;

    if (hiddenCount === 0 && !showHiddenSurgeries) {
        btn.style.display = 'none';
    } else {
        btn.style.display = 'inline-flex';
        btn.innerHTML = showHiddenSurgeries
            ? `<i class="fas fa-eye-slash"></i> إخفاء المخفية (${hiddenCount})`
            : `<i class="fas fa-eye"></i> عرض المخفية (${hiddenCount})`;
    }
}
/* ✨ جديد: toggle عرض/إخفاء المخفية */
function toggleHiddenSurgeries() {
    showHiddenSurgeries = !showHiddenSurgeries;
    loadAvailableSurgeries();
}

/* ✨ جديد: إخفاء عملية */
async function hideSurgery(surgeryId) {
    try {
        await App.fetch(`/api/export-invoices/available-surgeries/${surgeryId}/hide`, { method: 'PATCH' });
        App.success('✅ تم إخفاء العملية من الشاشة');
        await loadAvailableSurgeries();
    } catch (e) {
        App.error('فشل الإخفاء: ' + e.message);
    }
}

/* ✨ جديد: إظهار عملية مخفية */
async function showSurgery(surgeryId) {
    try {
        await App.fetch(`/api/export-invoices/available-surgeries/${surgeryId}/show`, { method: 'PATCH' });
        App.success('✅ تم إظهار العملية');
        await loadAvailableSurgeries();
    } catch (e) {
        App.error('فشل الإظهار: ' + e.message);
    }
}

/* ✨ معدّل: renderAvailableSurgeries — إخفاء متاح لكل الحالات */
function renderAvailableSurgeries() {
    const tbody = document.getElementById('availableBody');
    if (!availableSurgeries.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row">
            <i class="fas fa-inbox" style="font-size:2rem;color:var(--text-muted);display:block;margin-bottom:0.5rem;"></i>
            لا توجد عمليات
        </td></tr>`;
        return;
    }

    tbody.innerHTML = availableSurgeries.map((s, idx) => {
        const date = s.surgeryDate ? new Date(s.surgeryDate).toLocaleDateString('ar-EG') : '-';
        const hasInvoice = s.hasInvoice === true;
        const isHidden = s.hidden === true;

        let actions;

        if (isHidden) {
            /* مخفية → "إظهار" فقط */
            actions = `
                <span class="badge" style="background:var(--text-muted);color:white;margin-inline-end:0.3rem;font-size:0.7rem;">
                    <i class="fas fa-eye-slash"></i> مخفية
                </span>
                <button class="btn-outline-sm"
                        style="padding:0.2rem 0.6rem;font-size:0.7rem;color:var(--success);border-color:var(--success);"
                        onclick="showSurgery(${s.surgeryId})"
                        title="إظهار العملية مرة أخرى">
                    <i class="fas fa-eye"></i> إظهار
                </button>
            `;
        } else if (hasInvoice) {
            /* ليها فاتورة → عرض/تعديل/إلغاء + إخفاء */
            actions = `
                <span class="badge badge-active" style="margin-inline-end:0.3rem;font-size:0.7rem;">
                    <i class="fas fa-file-invoice"></i> فاتورة #${s.invoiceId}
                </span>
                <button class="btn-outline-sm"
                        style="padding:0.2rem 0.5rem;font-size:0.7rem;"
                        onclick="viewInvoice(${s.invoiceId})"
                        title="عرض الفاتورة">
                    <i class="fas fa-eye"></i>
                </button>
                <button class="btn-edit-sm"
                        onclick="editInvoice(${s.invoiceId})">
                    <i class="fas fa-edit"></i> تعديل
                </button>
                <button class="btn-danger-sm"
                        onclick="cancelInvoice(${s.invoiceId})">
                    <i class="fas fa-times"></i> إلغاء
                </button>
                <button class="btn-outline-sm"
                        style="padding:0.2rem 0.6rem;font-size:0.7rem;color:var(--text-muted);"
                        onclick="hideSurgery(${s.surgeryId})"
                        title="إخفاء العملية من الشاشة">
                    <i class="fas fa-eye-slash"></i> إخفاء
                </button>
            `;
        } else {
            /* ✨ ملهاش فاتورة → إنشاء + إخفاء */
            actions = `
                <button class="btn-dispense-sm" onclick="openCreateModal(${s.surgeryId})">
                    <i class="fas fa-plus-circle"></i> إنشاء فاتورة
                </button>
                <button class="btn-outline-sm"
                        style="padding:0.2rem 0.6rem;font-size:0.7rem;color:var(--text-muted);margin-inline-start:0.3rem;"
                        onclick="hideSurgery(${s.surgeryId})"
                        title="إخفاء العملية من الشاشة">
                    <i class="fas fa-eye-slash"></i> إخفاء
                </button>
            `;
        }

        return `<tr style="${isHidden ? 'opacity:0.55;background:rgba(0,0,0,0.03);' : ''}">
            <td>${idx + 1}</td>
            <td>${date}</td>
            <td><strong>${escapeHtml(s.patientName) || '-'}</strong></td>
            <td>${escapeHtml(s.doctorName) || '-'}</td>
            <td>${escapeHtml(s.surgeryTypeName) || '-'}</td>
            <td>${escapeHtml(s.operationRoomNumber) || '-'}</td>
            <td>${phaseBadge(s.phase)}</td>
            <td style="white-space:nowrap;">${actions}</td>
        </tr>`;
    }).join('');
}

/* ═══ SEARCH INVOICES (SUMMARY) ═══ */
async function searchInvoices(page = 0) {
    currentPage = page;
    const invoiceId = document.getElementById('searchInvoiceId').value.trim();
    const surgeryId = document.getElementById('searchSurgeryId').value.trim();
    const patient = document.getElementById('searchPatient').value.trim();
    const doctor = document.getElementById('searchDoctor').value.trim();
    const fromDate = document.getElementById('searchFromDate').value;
    const toDate = document.getElementById('searchToDate').value;
    const deleted = document.getElementById('searchDeleted').value;

    let url = `/api/export-invoices/search/summary?page=${page}&size=${pageSize}`;
    if (invoiceId) url += `&invoiceId=${invoiceId}`;
    if (surgeryId) url += `&surgeryId=${surgeryId}`;
    if (patient) url += `&patientFullName=${encodeURIComponent(patient)}`;
    if (doctor) url += `&doctorFullName=${encodeURIComponent(doctor)}`;
    if (fromDate) url += `&exportDateFrom=${fromDate}`;
    if (toDate) url += `&exportDateTo=${toDate}`;
    url += `&showDeleted=${deleted === '' ? 'true' : deleted}`;

    try {
        const data = await App.fetch(url);
        renderInvoices(data);
        renderPagination('invoicesPagination', data.number, data.totalPages, p => searchInvoices(p));
    } catch (e) {
        document.getElementById('invoicesBody').innerHTML =
            `<tr><td colspan="9" class="empty-row" style="color:var(--danger);">فشل التحميل: ${escapeHtml(e.message)}</td></tr>`;
        document.getElementById('invoicesPagination').innerHTML = '';
    }
}

function renderInvoices(data) {
    const tbody = document.getElementById('invoicesBody');
    if (!data?.content?.length) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-row">لا توجد فواتير</td></tr>`;
        return;
    }
    tbody.innerHTML = data.content.map((inv, idx) => {
        const date = inv.exportDate ? new Date(inv.exportDate).toLocaleDateString('ar-EG') : '-';
        const status = inv.deleted
            ? `<span class="badge badge-deleted">ملغاة</span>`
            : `<span class="badge badge-active">نشطة</span>`;

        const viewBtn = `<button class="btn-outline-sm" style="padding:0.2rem 0.5rem;font-size:0.7rem;" onclick="viewInvoice(${inv.invoiceId})">
            <i class="fas fa-eye"></i>
        </button>`;

        const actions = !inv.deleted
            ? `${viewBtn}
               <button class="btn-edit-sm" onclick="editInvoice(${inv.invoiceId})">
                   <i class="fas fa-edit"></i> تعديل
               </button>
               <button class="btn-danger-sm" onclick="cancelInvoice(${inv.invoiceId})">
                   <i class="fas fa-times"></i> إلغاء
               </button>`
            : `${viewBtn}
               <button class="btn-outline-sm" style="padding:0.2rem 0.5rem;font-size:0.7rem;color:var(--success);border-color:var(--success);" onclick="restoreDispenseInvoice(${inv.invoiceId})">
                   <i class="fas fa-undo"></i> استعادة
               </button>
               <button class="btn-permanent-delete" onclick="permanentDeleteDispense(${inv.invoiceId})">
                   <i class="fas fa-trash-alt"></i> حذف نهائي
               </button>`;

        return `<tr>
            <td>${idx + 1 + (currentPage * pageSize)}</td>
            <td>#${inv.invoiceId}</td>
            <td>${date}</td>
            <td><strong>${escapeHtml(inv.patientFullName) || '-'}</strong></td>
            <td>${escapeHtml(inv.doctorFullName) || '-'}</td>
            <td>${escapeHtml(inv.surgeryType) || '-'}</td>
            <td>${inv.totalAmount || 0}</td>
            <td>${status}</td>
            <td>${actions}</td>
        </tr>`;
    }).join('');
}
function resetSearch() {
    ['searchInvoiceId','searchSurgeryId','searchPatient','searchDoctor','searchFromDate','searchToDate']
        .forEach(id => document.getElementById(id).value = '');
    document.getElementById('searchDeleted').value = '';
    searchInvoices(0);
}

/* ═══ التنقّل بين أصناف فاتورة العملية ═══ */
function updateCartNav() {
    const navBar = document.getElementById('cartNavBar');
    const label = document.getElementById('cartNavLabel');
    const prevBtn = document.getElementById('cartPrevBtn');
    const nextBtn = document.getElementById('cartNextBtn');
    if (!navBar) return;

    if (!cartItems.length) {
        navBar.classList.remove('show');
        return;
    }
    navBar.classList.add('show');

    if (currentCartIdx >= cartItems.length) currentCartIdx = cartItems.length - 1;
    if (currentCartIdx < 0) currentCartIdx = 0;

    const item = cartItems[currentCartIdx];
    label.textContent = `الصنف ${currentCartIdx + 1} من ${cartItems.length}: ${item.itemName}`;
    prevBtn.disabled = currentCartIdx === 0;
    nextBtn.disabled = currentCartIdx === cartItems.length - 1;

    const rows = document.querySelectorAll('#cartBody tr');
    rows.forEach((tr, i) => {
        tr.classList.toggle('cart-row-active', i === currentCartIdx);
    });
}

function navigateCartItem(delta) {
    const newIdx = currentCartIdx + delta;
    if (newIdx < 0 || newIdx >= cartItems.length) return;
    currentCartIdx = newIdx;
    updateCartNav();
    const row = document.querySelector(`#cartBody tr:nth-child(${currentCartIdx + 1})`);
    if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ═══ Bulk Add Items (Surgery) ═══ */
async function addAllItemsToCart() {
    if (!itemsCacheLoaded) {
        try {
            const data = await App.fetch('/api/items/search?size=1000&isActive=true');
            itemsCache = data?.content || [];
            itemsCacheLoaded = true;
        } catch (e) {
            App.error('فشل تحميل الأصناف');
            return;
        }
    }

    if (!itemsCache || itemsCache.length === 0) {
        App.error('لا توجد أصناف متاحة للإضافة');
        return;
    }

    const itemsToAdd = itemsCache.filter(it => !isItemInCart(it.itemId));
    if (itemsToAdd.length === 0) {
        App.warning('كل الأصناف موجودة بالفعل في الفاتورة');
        return;
    }

    if (itemsToAdd.length > 20) {
        const ok = await App.confirm({
            title: 'تأكيد إضافة جميع الأصناف',
            html: `سيتم محاولة إضافة <b>${itemsToAdd.length}</b> صنف إلى الفاتورة.<br>الأصناف اللي مفيش لها دفعات متاحة سيتم تجاهلها.`,
            confirmText: 'نعم، أضف',
            cancelText: 'إلغاء'
        });
        if (!ok) return;
    }

    const btn = document.getElementById('addAllBtn');
    const originalHTML = btn.innerHTML;
    btn.disabled = true;

    /* ✨ الإصلاح: تقسيم لدفعات 100 (حد الـ backend) */
    const CHUNK_SIZE = 100;
    const chunks = [];
    for (let i = 0; i < itemsToAdd.length; i += CHUNK_SIZE) {
        chunks.push(itemsToAdd.slice(i, i + CHUNK_SIZE));
    }

    const added = [];
    const skipped = [];

    try {
        for (let ci = 0; ci < chunks.length; ci++) {
            const chunk = chunks[ci];

            btn.innerHTML = chunks.length > 1
                ? `<i class="fas fa-spinner fa-spin"></i> جاري الإضافة... (${ci + 1}/${chunks.length})`
                : '<i class="fas fa-spinner fa-spin"></i> جاري الإضافة...';

            const itemIds = chunk.map(it => it.itemId);

            let response;
            try {
                response = await App.fetch('/api/item-batches/bulk-fefo', {
                    method: 'POST',
                    body: JSON.stringify({ itemIds })  // ← كل chunk فيه ≤ 100
                });
            } catch (chunkErr) {
                console.error(`[addAllItemsToCart] فشل chunk ${ci + 1}`, chunkErr);
                chunk.forEach(it => skipped.push(it.itemName));
                continue;
            }

            if (!Array.isArray(response)) {
                chunk.forEach(it => skipped.push(it.itemName));
                continue;
            }

            for (const itemResult of response) {
                const item = chunk.find(it => it.itemId === itemResult.itemId);
                if (!item) continue;

                if (!itemResult.batches || itemResult.batches.length === 0) {
                    skipped.push(item.itemName);
                    continue;
                }
                if (isItemInCart(item.itemId)) continue;

                cartItems.push({
                    itemId: item.itemId,
                    itemName: item.itemName,
                    unitPrice: '',
                    expanded: false,
                    batches: itemResult.batches.map(b => ({
                        batchId: b.batchId,
                        batchNumber: b.batchNumber,
                        expiryDate: b.expiryDate,
                        purchasePrice: b.purchasePrice,
                        minSalePrice: b.minSalePrice,
                        availableQty: b.quantity,
                        status: b.status || 'ACTIVE',
                        quantityFromBatch: ''
                    }))
                });
                added.push(item.itemName);
            }

            renderCart();  // تحديث بعد كل chunk
        }

        if (added.length === 0 && skipped.length === 0) App.warning('لم يتم إضافة أي صنف');
        else if (added.length === 0) App.warning(`تم تجاهل ${skipped.length} صنف — لا توجد دفعات متاحة`);
        else if (skipped.length === 0) App.success(`✅ تم إضافة ${added.length} صنف بنجاح`);
        else App.info(`تم إضافة ${added.length} صنف • تم تجاهل ${skipped.length} صنف (لا توجد دفعات متاحة)`, { duration: 6000 });

        if (skipped.length > 0 && skipped.length <= 15) {
            const skippedList = skipped.map(n => `• ${escapeHtml(n)}`).join('<br>');
            setTimeout(() => {
                Swal.fire({
                    icon: 'info',
                    title: `تم تجاهل ${skipped.length} صنف`,
                    html: `<div style="text-align:right;direction:rtl;font-size:0.9rem;max-height:300px;overflow-y:auto;">${skippedList}</div>`,
                    confirmButtonText: 'حسناً'
                });
            }, 500);
        }
    } catch (err) {
        console.error(err);
        App.error('فشل الإضافة الجماعية: ' + err.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
    }
}
/* ═══ Pagination ═══ */
function renderPagination(containerId, currentPage, totalPages, onPageClick) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    if (totalPages <= 1) return;

    const prevBtn = document.createElement('button');
    prevBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
    prevBtn.disabled = currentPage === 0;
    prevBtn.onclick = () => onPageClick(currentPage - 1);
    container.appendChild(prevBtn);

    const start = Math.max(0, currentPage - 2);
    const end = Math.min(totalPages - 1, currentPage + 2);

    if (start > 0) {
        const first = document.createElement('button');
        first.textContent = '1';
        first.onclick = () => onPageClick(0);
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
        btn.onclick = () => onPageClick(i);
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
        last.onclick = () => onPageClick(totalPages - 1);
        container.appendChild(last);
    }

    const nextBtn = document.createElement('button');
    nextBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
    nextBtn.disabled = currentPage >= totalPages - 1;
    nextBtn.onclick = () => onPageClick(currentPage + 1);
    container.appendChild(nextBtn);

    const info = document.createElement('span');
    info.className = 'pagination-info';
    info.textContent = `صفحة ${currentPage + 1} من ${totalPages}`;
    container.appendChild(info);
}

/* ═══ CREATE/EDIT DISPENSE MODAL ═══ */
async function openCreateModal(surgeryId) {
    const surgery = availableSurgeries.find(s => s.surgeryId === surgeryId);
    if (!surgery) { App.error('العملية غير موجودة'); return; }

    editingInvoiceId = null;
    currentSurgery = surgery;
    cartItems = [];
    cartEquipment = [];
    currentCartIdx = 0;

    const dateStr = surgery.surgeryDate ? new Date(surgery.surgeryDate).toLocaleDateString('ar-EG') : '-';
    document.getElementById('surgeryInfoBox').innerHTML = `
        <div class="info-item"><span class="label">المريض</span><span class="value">${escapeHtml(surgery.patientName) || '-'}</span></div>
        <div class="info-item"><span class="label">الدكتور</span><span class="value">${escapeHtml(surgery.doctorName) || '-'}</span></div>
        <div class="info-item"><span class="label">نوع العملية</span><span class="value">${escapeHtml(surgery.surgeryTypeName) || '-'}</span></div>
        <div class="info-item"><span class="label">التاريخ</span><span class="value">${dateStr}</span></div>
        <div class="info-item"><span class="label">الغرفة</span><span class="value">${escapeHtml(surgery.operationRoomNumber) || '-'}</span></div>
        <div class="info-item"><span class="label">المرحلة</span><span class="value">${phaseBadge(surgery.phase)}</span></div>
    `;

    document.getElementById('createModalTitle').textContent = 'إنشاء فاتورة صرف جديدة';
    document.getElementById('exportDate').value = todayLocal();
    renderCart();
    renderEquipment();
    document.getElementById('createModal').classList.add('active');
    document.getElementById('itemSearchInput').value = '';
    document.getElementById('equipmentSearchInput').value = '';
    clearItemDropdown();
    clearEquipDropdown();
    document.getElementById('itemSearchInput').focus();
}

async function editInvoice(invoiceId) {
    try {
        const data = await App.fetch(`/api/export-invoices/get-by-id/${invoiceId}`);
        if (data.deleted) { App.error('لا يمكن تعديل فاتورة ملغاة'); return; }

        let surgery = availableSurgeries.find(s => s.surgeryId === data.surgeryId);

        if (!surgery) {
            surgery = {
                surgeryId: data.surgeryId,
                surgeryDate: data.exportDate,
                patientName: data.patientFullName,
                doctorName: data.doctorFullName,
                surgeryTypeName: data.surgeryType,
                operationRoomNumber: data.roomNumber,
                phase: 'COMPLETED'
            };
        }

        editingInvoiceId = invoiceId;
        currentSurgery = surgery;
        cartItems = [];
        cartEquipment = [];
        currentCartIdx = 0;

        const dateStr = surgery.surgeryDate ? new Date(surgery.surgeryDate).toLocaleDateString('ar-EG') : '-';
        document.getElementById('surgeryInfoBox').innerHTML = `
            <div class="info-item"><span class="label">المريض</span><span class="value">${escapeHtml(surgery.patientName) || '-'}</span></div>
            <div class="info-item"><span class="label">الدكتور</span><span class="value">${escapeHtml(surgery.doctorName) || '-'}</span></div>
            <div class="info-item"><span class="label">نوع العملية</span><span class="value">${escapeHtml(surgery.surgeryTypeName) || '-'}</span></div>
            <div class="info-item"><span class="label">التاريخ</span><span class="value">${dateStr}</span></div>
            <div class="info-item"><span class="label">الغرفة</span><span class="value">${escapeHtml(surgery.operationRoomNumber) || '-'}</span></div>
            <div class="info-item"><span class="label">المرحلة</span><span class="value">${phaseBadge(surgery.phase)}</span></div>
        `;
        document.getElementById('createModalTitle').textContent = `تعديل فاتورة صرف رقم #${invoiceId}`;
        document.getElementById('exportDate').value = data.exportDate || todayLocal();

        for (const invItem of (data.items || [])) {
            let allBatches = [];
            try {
                allBatches = await App.fetch(`/api/item-batches/for-item/${invItem.itemId}`) || [];
            } catch (e) { console.warn('فشل جلب دفعات الصنف', e); }

            const allMap = new Map(allBatches.map(b => [b.batchId, b]));

            const cartBatches = (invItem.deductions || []).map(d => {
                const live = allMap.get(d.batchId);
                const availableQty = live
                    ? (parseFloat(live.quantity) || 0) + (parseFloat(d.quantityDeducted) || 0)
                    : (parseFloat(d.quantityDeducted) || 0);

                return {
                    batchId: d.batchId,
                    batchNumber: d.batchNumber,
                    expiryDate: live?.expiryDate || null,
                    purchasePrice: live?.purchasePrice ?? d.unitCostSnapshot,
                    minSalePrice: live?.minSalePrice ?? d.unitCostSnapshot,
                    availableQty: availableQty,
                    status: live?.status || 'ACTIVE',
                    quantityFromBatch: parseFloat(d.quantityDeducted) || 0
                };
            });

            allBatches.forEach(b => {
                if (!cartBatches.find(cb => cb.batchId === b.batchId)) {
                    cartBatches.push({
                        batchId: b.batchId,
                        batchNumber: b.batchNumber,
                        expiryDate: b.expiryDate,
                        purchasePrice: b.purchasePrice,
                        minSalePrice: b.minSalePrice,
                        availableQty: parseFloat(b.quantity) || 0,
                        status: b.status || 'ACTIVE',
                        quantityFromBatch: ''
                    });
                }
            });

            cartItems.push({
                itemId: invItem.itemId,
                itemName: invItem.itemName,
                unitPrice: invItem.unitPrice,
                expanded: false,
                batches: cartBatches
            });
        }

        (data.equipmentUsages || []).forEach(eq => {
            cartEquipment.push({
                equipmentId: eq.equipmentId,
                equipmentName: eq.equipmentName,
                pricePerMinute: eq.feeSnapshot,
                minutesUsed: eq.minutesUsed
            });
        });

        renderCart();
        renderEquipment();
        document.getElementById('createModal').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل الفاتورة: ' + e.message);
    }
}

function closeCreateModal() {
    document.getElementById('createModal').classList.remove('active');
    cartItems = [];
    cartEquipment = [];
    currentSurgery = null;
    editingInvoiceId = null;
    currentCartIdx = 0;
    document.getElementById('createModalTitle').textContent = 'إنشاء فاتورة صرف جديدة';
    document.getElementById('itemSearchInput').value = '';
    document.getElementById('equipmentSearchInput').value = '';
    clearItemDropdown();
    clearEquipDropdown();
}

let itemsCache = [];
let itemsCacheLoaded = false;

function isItemInCart(itemId) {
    return cartItems.find(ci => ci.itemId === itemId);
}

/* ═══ Dropdown Helpers ═══ */
function clearItemDropdown() {
    const dd = document.getElementById('autocompleteDropdown');
    dd.classList.remove('show');
    dd.innerHTML = '';
    delete dd.dataset.query;
}
function clearEquipDropdown() {
    const dd = document.getElementById('equipmentAutocompleteDropdown');
    dd.classList.remove('show');
    dd.innerHTML = '';
    delete dd.dataset.query;
}
function clearFsItemDropdown() {
    const dd = document.getElementById('fsItemAutocompleteDropdown');
    dd.classList.remove('show');
    dd.innerHTML = '';
    delete dd.dataset.query;
}
function clearFsEquipDropdown() {
    const dd = document.getElementById('fsEquipmentAutocompleteDropdown');
    dd.classList.remove('show');
    dd.innerHTML = '';
    delete dd.dataset.query;
}
function clearCustomerDropdown() {
    const dd = document.getElementById('fsCustomerDropdown');
    dd.classList.remove('show');
    dd.innerHTML = '';
    delete dd.dataset.query;
}

/* ═══ Item Autocomplete ═══ */
const searchInput = document.getElementById('itemSearchInput');
const dropdown = document.getElementById('autocompleteDropdown');

searchInput.addEventListener('input', function() {
    const query = this.value.trim();
    const myToken = ++latestItemQueryToken;

    clearItemDropdown();

    if (query.length < 1) return;

    clearTimeout(itemSearchTimer);
    itemSearchTimer = setTimeout(async () => {
        const suggestions = await searchItemsLite(query);

        if (myToken !== latestItemQueryToken) return;
        if (searchInput.value.trim() !== query) return;

        if (suggestions.length === 0) {
            clearItemDropdown();
            return;
        }

        dropdown.innerHTML = '';
        suggestions.forEach(item => {
            const div = document.createElement('div');
            div.className = 'item-option';
            div.textContent = item.itemName;
            div.dataset.itemId = item.itemId;
            div.dataset.itemName = item.itemName;
            div.addEventListener('click', function() {
                const itemId = parseInt(this.dataset.itemId);
                const itemName = this.dataset.itemName;

                clearItemDropdown();
                searchInput.value = '';

                if (isItemInCart(itemId)) {
                    App.warning('هذا الصنف موجود بالفعل في الفاتورة!');
                    return;
                }
                addItemToCart(itemId, itemName);
                searchInput.focus();
            });
            dropdown.appendChild(div);
        });

        dropdown.dataset.query = query;
        dropdown.classList.add('show');
    }, 300);
});

searchInput.addEventListener('blur', function() {
    setTimeout(() => clearItemDropdown(), 200);
});

searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { clearItemDropdown(); return; }
    if (e.key !== 'Enter') return;

    e.preventDefault();
    if (e.repeat || e.isComposing) return;

    const inputQuery = searchInput.value.trim();
    if (!inputQuery) return;

    const matches =
        dropdown.classList.contains('show') &&
        dropdown.dataset.query === inputQuery;

    if (matches) {
        const firstOption = dropdown.querySelector('.item-option');
        if (firstOption) { firstOption.click(); return; }
    }

    addItemFromSearch();
});

async function addItemFromSearch() {
    if (isAddingItem) return;
    isAddingItem = true;
    try {
        const query = searchInput.value.trim();
        if (!query) { App.error('الرجاء كتابة اسم الصنف'); return; }

        const suggestions = await searchItemsLite(query);

        if (searchInput.value.trim() !== query) return;

        if (suggestions.length === 0) { App.error('لم يتم العثور على صنف بهذا الاسم'); return; }

        const item = suggestions[0];
        if (isItemInCart(item.itemId)) {
            App.warning('هذا الصنف موجود بالفعل في الفاتورة!');
            searchInput.value = '';
            clearItemDropdown();
            return;
        }
        addItemToCart(item.itemId, item.itemName);
        searchInput.value = '';
        clearItemDropdown();
        searchInput.focus();
    } finally {
        isAddingItem = false;
    }
}

async function addItemToCart(itemId, itemName) {
    try {
        const batches = await App.fetch(`/api/item-batches/for-item/${itemId}`);
        if (!batches || batches.length === 0) {
            App.error(`لا توجد دفعات للصنف: ${itemName}`);
            return;
        }
        if (isItemInCart(itemId)) return;
        cartItems.push({
            itemId: itemId,
            itemName: itemName,
            unitPrice: '',
            expanded: false,
            batches: batches.map(b => ({
                batchId: b.batchId,
                batchNumber: b.batchNumber,
                expiryDate: b.expiryDate,
                purchasePrice: b.purchasePrice,
                minSalePrice: b.minSalePrice,
                availableQty: b.quantity,
                status: b.status || 'ACTIVE',
                quantityFromBatch: ''
            }))
        });
        currentCartIdx = cartItems.length - 1;
        renderCart();
    } catch (e) {
        App.error('فشل جلب الدفعات: ' + e.message);
    }
}

/* ═══ renderCart ═══ */
function renderCart() {
    const tbody = document.getElementById('cartBody');
    if (!cartItems.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-row">لا توجد أصناف. ابحث عن صنف وأضفه.</td></tr>`;
        document.getElementById('cartCount').textContent = '0';
        updateCartTotal();
        updateCartNav();
        return;
    }

    tbody.innerHTML = cartItems.map((ci, idx) => {
        const hasMultipleBatches = ci.batches.length > 1;

        const hiddenHasQty = ci.batches.slice(1).some(b => parseFloat(b.quantityFromBatch) > 0);
        const isExpanded = !!ci.expanded || hiddenHasQty;
        const displayBatches = isExpanded ? ci.batches : [ci.batches[0]];

        const usedBatches = ci.batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
        const hasPriceError = ci.unitPrice && usedBatches.some(b => parseFloat(ci.unitPrice) < parseFloat(b.minSalePrice));
        const priceClass = hasPriceError ? 'invalid' : '';

        const batchesHtml = displayBatches.map((b) => {
            const bIdx = ci.batches.indexOf(b);
            const exp = b.expiryDate ? new Date(b.expiryDate).toLocaleDateString('ar-EG') : '-';

            const isAvailable = b.status === 'ACTIVE' && Number(b.availableQty) > 0;
            const statusBadge = getBatchStatusBadge(b.status, b.availableQty);

            const hasQtyError = parseFloat(b.quantityFromBatch) > b.availableQty;
            const qtyClass = hasQtyError ? 'invalid' : '';

            return `<div class="batch-row" style="${!isAvailable ? 'opacity:0.55;background:rgba(191,97,106,0.08);' : ''}">
                <span class="batch-info">
                    <strong>${escapeHtml(b.batchNumber)}</strong> ${statusBadge}
                    <span class="remaining">
                        | صلاحية: ${exp}
                        | متاح: ${b.availableQty}
                        | <span class="min-sale-price" title="أقل سعر بيع مسموح للدفعة">أقل سعر: ${(Number(b.minSalePrice) || 0).toFixed(2)}</span>
                    </span>
                </span>
                <input type="number" min="0" step="0.01" max="${b.availableQty}" class="batch-qty-input ${qtyClass}"
                       value="${b.quantityFromBatch === '' ? '' : b.quantityFromBatch}"
                       placeholder="0"
                       ${!isAvailable ? 'disabled title="الدفعة غير متاحة للصرف"' : ''}
                       onchange="updateBatchQty(${idx}, ${bIdx}, this.value)">
            </div>`;
        }).join('');

        let toggleBtn = '';
        if (hasMultipleBatches) {
            if (isExpanded) {
                toggleBtn = `<button type="button" class="batch-toggle-btn" onclick="toggleItemBatches(${idx})">
                                <i class="fas fa-chevron-up"></i> طي الدفعات
                             </button>`;
            } else {
                toggleBtn = `<button type="button" class="batch-toggle-btn" onclick="toggleItemBatches(${idx})">
                                <i class="fas fa-chevron-down"></i> عرض باقي الدفعات (${ci.batches.length - 1})
                             </button>`;
            }
        }

        return `<tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(ci.itemName)}</strong></td>
            <td>
                <input type="number" min="0" step="0.01" class="unit-price-input ${priceClass}"
                       value="${ci.unitPrice === '' ? '' : ci.unitPrice}"
                       placeholder="0.00"
                       onchange="updateUnitPrice(${idx}, this.value)">
            </td>
            <td>
                <div class="batches-list">
                    ${batchesHtml}
                    <div style="margin-top:0.2rem;">${toggleBtn}</div>
                </div>
            </td>
            <td class="subtotal-cell">${calculateItemSubtotal(ci).toFixed(2)}</td>
            <td><button class="btn-remove-row" onclick="removeFromCart(${idx})"><i class="fas fa-times"></i></button></td>
        </tr>`;
    }).join('');

    document.getElementById('cartCount').textContent = cartItems.length;
    updateCartTotal();
    updateCartNav();
}

function calculateItemSubtotal(cartItem) {
    const qty = cartItem.batches.reduce((sum, b) => sum + (parseFloat(b.quantityFromBatch) || 0), 0);
    return qty * (parseFloat(cartItem.unitPrice) || 0);
}

function updateBatchQty(itemIdx, batchIdx, val) {
    const cartItem = cartItems[itemIdx];
    const batch = cartItem.batches[batchIdx];

    if (batch.status !== 'ACTIVE' || Number(batch.availableQty) <= 0) {
        App.warning('هذه الدفعة غير متاحة للصرف');
        renderCart();
        return;
    }

    const qty = parseFloat(val) || 0;

    if (batchIdx === 0 && qty > batch.availableQty) {
        const otherBatchesAreEmpty = cartItem.batches.slice(1).every(b => !b.quantityFromBatch);
        if (otherBatchesAreEmpty) {
            let remaining = qty;
            for (const b of cartItem.batches) {
                if (b.status !== 'ACTIVE' || Number(b.availableQty) <= 0) continue;
                const canTake = Math.min(remaining, b.availableQty);
                b.quantityFromBatch = canTake;
                remaining -= canTake;
                if (remaining <= 0) break;
            }
            cartItem.expanded = true;
            if (remaining > 0) {
                const totalAvailable = cartItem.batches
                    .filter(b => b.status === 'ACTIVE')
                    .reduce((s, b) => s + Number(b.availableQty), 0);
                App.warning(`الكمية المتاحة من "${cartItem.itemName}" هي ${totalAvailable} فقط`);
            }
            renderCart();
            return;
        }
    }

    if (qty < 0) batch.quantityFromBatch = '';
    else if (qty > batch.availableQty) {
        App.warning(`الكمية المتاحة من الدفعة ${batch.batchNumber} هي ${batch.availableQty} فقط`);
        batch.quantityFromBatch = batch.availableQty;
    } else {
        batch.quantityFromBatch = qty;
    }

    const row = document.querySelector(`#cartBody tr:nth-child(${itemIdx + 1})`);
    if (row) {
        const batchRows = row.querySelectorAll('.batch-row');
        const targetBatchRow = batchRows[batchIdx];
        if (targetBatchRow) {
            const input = targetBatchRow.querySelector('.batch-qty-input');
            if (input) {
                const newVal = batch.quantityFromBatch === '' ? '' : batch.quantityFromBatch;
                if (String(input.value) !== String(newVal)) input.value = newVal;
                const hasQtyError = parseFloat(batch.quantityFromBatch) > batch.availableQty;
                input.classList.toggle('invalid', hasQtyError);
            }
        }

        const sub = row.querySelector('.subtotal-cell');
        if (sub) sub.textContent = calculateItemSubtotal(cartItem).toFixed(2);

        const priceInput = row.querySelector('.unit-price-input');
        if (priceInput && cartItem.unitPrice) {
            const usedBatches = cartItem.batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
            const hasPriceError = usedBatches.some(b => parseFloat(cartItem.unitPrice) < parseFloat(b.minSalePrice));
            priceInput.classList.toggle('invalid', hasPriceError);
        }
    }
    updateCartTotal();
}

function toggleItemBatches(itemIdx) {
    const cartItem = cartItems[itemIdx];
    if (!cartItem) return;
    if (cartItem.expanded) {
        const hiddenHasQty = cartItem.batches.slice(1).some(b => parseFloat(b.quantityFromBatch) > 0);
        if (hiddenHasQty) { App.warning('لا يمكن الطي — فيه كميات مسجّلة في دفعات أخرى'); return; }
        cartItem.expanded = false;
    } else {
        cartItem.expanded = true;
    }
    renderCart();
}

function updateUnitPrice(itemIdx, val) {
    const price = parseFloat(val) || 0;
    cartItems[itemIdx].unitPrice = val === '' ? '' : price;

    const row = document.querySelector(`#cartBody tr:nth-child(${itemIdx + 1})`);
    if (row) {
        const sub = row.querySelector('.subtotal-cell');
        if (sub) sub.textContent = calculateItemSubtotal(cartItems[itemIdx]).toFixed(2);

        const priceInput = row.querySelector('.unit-price-input');
        if (priceInput) {
            if (!cartItems[itemIdx].unitPrice) {
                priceInput.classList.remove('invalid');
            } else {
                const usedBatches = cartItems[itemIdx].batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
                const hasError = usedBatches.some(b => price < parseFloat(b.minSalePrice));
                priceInput.classList.toggle('invalid', hasError);
            }
        }
    }
    updateCartTotal();
}

function removeFromCart(idx) {
    cartItems.splice(idx, 1);
    if (currentCartIdx >= cartItems.length) currentCartIdx = Math.max(0, cartItems.length - 1);
    renderCart();
}

document.getElementById('cartBody').addEventListener('click', function(e) {
    const tr = e.target.closest('tr');
    if (!tr) return;
    const rows = Array.from(this.querySelectorAll('tr'));
    const idx = rows.indexOf(tr);
    if (idx >= 0 && idx < cartItems.length && idx !== currentCartIdx) {
        currentCartIdx = idx;
        updateCartNav();
    }
});

/* ═══ Equipment Cart ═══ */
function isEquipmentInCart(equipmentId) {
    return cartEquipment.find(e => e.equipmentId === equipmentId);
}

const equipmentSearchInput = document.getElementById('equipmentSearchInput');
const equipmentDropdown = document.getElementById('equipmentAutocompleteDropdown');

equipmentSearchInput.addEventListener('input', function() {
    const query = this.value.trim();
    const myToken = ++latestEquipQueryToken;

    clearEquipDropdown();

    if (query.length < 1) return;

    clearTimeout(equipSearchTimer);
    equipSearchTimer = setTimeout(async () => {
        const suggestions = await searchEquipmentLite(query);

        if (myToken !== latestEquipQueryToken) return;
        if (equipmentSearchInput.value.trim() !== query) return;

        if (suggestions.length === 0) {
            clearEquipDropdown();
            return;
        }

        equipmentDropdown.innerHTML = '';
        suggestions.forEach(eq => {
            const div = document.createElement('div');
            div.className = 'item-option';
            div.textContent = `${eq.equipmentName} — ${eq.pricePerMinute || 0} ج/د`;
            div.dataset.equipId = eq.equipmentId;
            div.dataset.equipName = eq.equipmentName;
            div.dataset.equipPrice = eq.pricePerMinute || 0;
            div.addEventListener('click', function() {
                const eqId = parseInt(this.dataset.equipId);
                const eqName = this.dataset.equipName;
                const eqPrice = parseFloat(this.dataset.equipPrice) || 0;

                clearEquipDropdown();
                equipmentSearchInput.value = '';

                if (isEquipmentInCart(eqId)) {
                    App.warning('هذه المعدة موجودة بالفعل!');
                    return;
                }
                addEquipmentToCart({ equipmentId: eqId, equipmentName: eqName, pricePerMinute: eqPrice });
                equipmentSearchInput.focus();
            });
            equipmentDropdown.appendChild(div);
        });

        equipmentDropdown.dataset.query = query;
        equipmentDropdown.classList.add('show');
    }, 300);
});

equipmentSearchInput.addEventListener('blur', function() {
    setTimeout(() => clearEquipDropdown(), 200);
});

equipmentSearchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { clearEquipDropdown(); return; }
    if (e.key !== 'Enter') return;

    e.preventDefault();
    if (e.repeat || e.isComposing) return;

    const inputQuery = equipmentSearchInput.value.trim();
    if (!inputQuery) return;

    const matches =
        equipmentDropdown.classList.contains('show') &&
        equipmentDropdown.dataset.query === inputQuery;

    if (matches) {
        const first = equipmentDropdown.querySelector('.item-option');
        if (first) { first.click(); return; }
    }

    addEquipmentFromSearch();
});

async function addEquipmentFromSearch() {
    if (isAddingEquip) return;
    isAddingEquip = true;
    try {
        const query = equipmentSearchInput.value.trim();
        if (!query) { App.error('اكتب اسم المعدة'); return; }

        const suggestions = await searchEquipmentLite(query);
        if (equipmentSearchInput.value.trim() !== query) return;

        if (suggestions.length === 0) { App.error('لم يتم العثور على معدة'); return; }
        const eq = suggestions[0];
        if (isEquipmentInCart(eq.equipmentId)) { App.warning('هذه المعدة موجودة بالفعل!'); return; }
        addEquipmentToCart(eq);
        equipmentSearchInput.value = '';
        clearEquipDropdown();
        equipmentSearchInput.focus();
    } finally {
        isAddingEquip = false;
    }
}

function addEquipmentToCart(eq) {
    if (isEquipmentInCart(eq.equipmentId)) return;
    cartEquipment.push({
        equipmentId: eq.equipmentId,
        equipmentName: eq.equipmentName,
        pricePerMinute: eq.pricePerMinute || 0,
        minutesUsed: ''
    });
    renderEquipment();
}

function renderEquipment() {
    const tbody = document.getElementById('equipmentBody');
    if (!cartEquipment.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-row">لا توجد معدات مستخدمة</td></tr>`;
        document.getElementById('equipmentCount').textContent = '0';
        updateCartTotal();
        return;
    }

    tbody.innerHTML = cartEquipment.map((eq, idx) => {
        const minutes = parseFloat(eq.minutesUsed) || 0;
        const total = (eq.pricePerMinute || 0) * minutes;
        return `<tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(eq.equipmentName)}</strong></td>
            <td>${(eq.pricePerMinute || 0).toFixed(2)}</td>
            <td><input type="number" min="1" step="1" class="eq-minutes-input"
                       value="${eq.minutesUsed === '' ? '' : eq.minutesUsed}"
                       placeholder="0"
                       onchange="updateEquipmentMinutes(${idx}, this.value)"></td>
            <td class="subtotal-cell">${total.toFixed(2)}</td>
            <td><button class="btn-remove-row" onclick="removeEquipment(${idx})"><i class="fas fa-times"></i></button></td>
        </tr>`;
    }).join('');

    document.getElementById('equipmentCount').textContent = cartEquipment.length;
    updateCartTotal();
}

function updateEquipmentMinutes(idx, val) {
    if (val === '' || val === null) {
        cartEquipment[idx].minutesUsed = '';
        const row = document.querySelector(`#equipmentBody tr:nth-child(${idx + 1})`);
        if (row) {
            const sub = row.querySelector('.subtotal-cell');
            if (sub) sub.textContent = '0.00';
        }
        updateCartTotal();
        return;
    }
    let m = parseInt(val) || 0;
    if (m < 1) m = 1;
    cartEquipment[idx].minutesUsed = m;

    const row = document.querySelector(`#equipmentBody tr:nth-child(${idx + 1})`);
    if (row) {
        const input = row.querySelector('.eq-minutes-input');
        if (input && String(input.value) !== String(m)) input.value = m;
        const sub = row.querySelector('.subtotal-cell');
        if (sub) sub.textContent = ((cartEquipment[idx].pricePerMinute || 0) * m).toFixed(2);
    }
    updateCartTotal();
}

function removeEquipment(idx) {
    cartEquipment.splice(idx, 1);
    renderEquipment();
}

function updateCartTotal() {
    let itemsTotal = 0;
    cartItems.forEach(ci => { itemsTotal += calculateItemSubtotal(ci); });

    let equipmentTotal = 0;
    cartEquipment.forEach(eq => {
        equipmentTotal += (eq.pricePerMinute || 0) * (parseFloat(eq.minutesUsed) || 0);
    });

    document.getElementById('cartTotal').textContent = (itemsTotal + equipmentTotal).toFixed(2);
    document.getElementById('itemsTotalLabel').textContent = itemsTotal.toFixed(2);
    document.getElementById('equipmentTotalLabel').textContent = equipmentTotal.toFixed(2);
}

/* ═══ SAVE INVOICE ═══ */
async function saveInvoice() {
    if (!currentSurgery) { App.error('لا توجد عملية محددة'); return; }
    if (!cartItems.length && !cartEquipment.length) {
        App.error('أضف صنف واحد على الأقل أو معدات');
        return;
    }

    const exportDate = document.getElementById('exportDate').value;
    if (!exportDate) { App.error('تاريخ الصرف مطلوب'); return; }

    const itemsPayload = [];
    const errors = [];
    let firstErrorRow = null;

    cartItems.forEach((ci, idx) => {
        const rowNum = idx + 1;
        const rowEl = document.querySelector(`#cartBody tr:nth-child(${rowNum})`);
        let rowHasError = false;

        if (!ci.unitPrice || ci.unitPrice <= 0) {
            errors.push(`السطر ${rowNum} (${ci.itemName}): سعر البيع مطلوب`);
            rowHasError = true;
        }
        const usedBatches = ci.batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
        if (usedBatches.length === 0) {
            errors.push(`السطر ${rowNum} (${ci.itemName}): اختر كمية من دفعة واحدة على الأقل`);
            rowHasError = true;
        }
        for (const b of usedBatches) {
            if (ci.unitPrice < b.minSalePrice) {
                errors.push(`السطر ${rowNum} (${ci.itemName}): سعر البيع أقل من أدنى سعر الدفعة ${b.batchNumber} (${b.minSalePrice})`);
                rowHasError = true;
            }
            if (parseFloat(b.quantityFromBatch) > b.availableQty) {
                errors.push(`السطر ${rowNum}: كمية الدفعة ${b.batchNumber} تتجاوز المتاح`);
                rowHasError = true;
            }
        }

        if (rowHasError && !firstErrorRow) {
            firstErrorRow = rowEl;
        }

        if (!rowHasError) {
            itemsPayload.push({
                itemId: ci.itemId,
                unitPrice: ci.unitPrice,
                batchDeductions: usedBatches.map(b => ({
                    batchId: b.batchId,
                    quantityFromBatch: parseFloat(b.quantityFromBatch)
                }))
            });
        }
    });

    const equipmentPayload = [];
    for (let i = 0; i < cartEquipment.length; i++) {
        const eq = cartEquipment[i];
        const minutes = parseInt(eq.minutesUsed) || 0;
        if (minutes < 1) {
            errors.push(`المعدة "${eq.equipmentName}": عدد الدقائق مطلوب`);
            continue;
        }
        equipmentPayload.push({
            equipmentId: eq.equipmentId,
            minutesUsed: minutes
        });
    }

    if (errors.length) {
        await Swal.fire({
            icon: 'error',
            title: 'توجد أخطاء',
            html: `<div style="text-align:right;direction:rtl;font-size:0.9rem;max-height:300px;overflow-y:auto;">${errors.map(e => '• ' + escapeHtml(e)).join('<br>')}</div>`,
            confirmButtonText: 'حسناً'
        });

        if (firstErrorRow) {
            firstErrorRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
            firstErrorRow.classList.add('row-error-highlight');
            setTimeout(() => firstErrorRow.classList.remove('row-error-highlight'), 2600);
            const firstInput = firstErrorRow.querySelector('input:not([disabled])');
            if (firstInput) setTimeout(() => firstInput.focus(), 400);
        } else {
            const equipBody = document.getElementById('equipmentBody');
            if (equipBody && equipBody.querySelectorAll('tr').length > 0 &&
                !equipBody.querySelector('.empty-row')) {
                let hasEquipError = false;
                equipBody.querySelectorAll('tr').forEach(tr => {
                    const input = tr.querySelector('.eq-minutes-input');
                    if (input && (!input.value || parseInt(input.value) < 1)) {
                        hasEquipError = true;
                        tr.classList.add('row-error-highlight');
                        setTimeout(() => tr.classList.remove('row-error-highlight'), 2600);
                    }
                });
                if (hasEquipError) {
                    equipBody.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
        }
        return;
    }

    const payload = {
        surgeryId: currentSurgery.surgeryId,
        exportDate: exportDate,
        items: itemsPayload,
        equipmentUsages: equipmentPayload
    };

    const wasEditing = !!editingInvoiceId;
    const savedId = editingInvoiceId;
    const targetPage = wasEditing ? currentPage : 0;

    try {
        const url = wasEditing
            ? `/api/export-invoices/update/${savedId}`
            : '/api/export-invoices/create';
        const method = wasEditing ? 'PUT' : 'POST';

        const response = await App.fetch(url, { method, body: JSON.stringify(payload) });
        App.success(wasEditing
            ? `✅ تم تعديل الفاتورة رقم ${response.invoiceId}`
            : `✅ تم إنشاء فاتورة الصرف رقم ${response.invoiceId}`);
        closeCreateModal();
        await loadAvailableSurgeries();
        await searchInvoices(targetPage);
    } catch (e) {
        App.error('فشل الحفظ: ' + e.message);
    }
}

/* ═══ VIEW INVOICE ═══ */
async function viewInvoice(id) {
    try {
        const data = await App.fetch(`/api/export-invoices/get-by-id/${id}`);
        document.getElementById('viewId').textContent = '#' + data.invoiceId;
        document.getElementById('viewDate').textContent = data.exportDate ? new Date(data.exportDate).toLocaleDateString('ar-EG') : '-';
        document.getElementById('viewPatient').textContent = data.patientFullName || '-';
        document.getElementById('viewDoctor').textContent = data.doctorFullName || '-';
        document.getElementById('viewSurgeryType').textContent = data.surgeryType || '-';
        document.getElementById('viewRoom').textContent = data.roomNumber || '-';
        document.getElementById('viewStatus').textContent = data.deleted ? 'ملغاة' : 'نشطة';
        document.getElementById('viewCreatedBy').textContent = data.createdByUsername || '-';

        let itemsHtml = '';
        if (data.items && data.items.length > 0) {
            itemsHtml = `
                <hr style="border-color:var(--border);margin:1rem 0;">
                <h4 style="color:var(--text-secondary);margin-bottom:0.5rem;">
                    <i class="fas fa-boxes"></i> الأصناف (${data.items.length})
                </h4>
                <div style="overflow-x:auto;">
                    <table class="items-table">
                        <thead><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th><th>الدفعات</th></tr></thead>
                        <tbody>
                            ${data.items.map((item, idx) => {
                                const batchesStr = (item.deductions || []).map(d =>
                                    `<div class="batch-details">📦 ${escapeHtml(d.batchNumber) || '-'} (${d.quantityDeducted}) — تكلفة: ${d.unitCostSnapshot} | ربح: ${d.profit}</div>`
                                ).join('') || '-';
                                return `<tr>
                                    <td>${idx + 1}</td>
                                    <td>${escapeHtml(item.itemName) || '-'}</td>
                                    <td>${item.quantity || 0}</td>
                                    <td>${item.unitPrice || 0}</td>
                                    <td>${item.subtotal || 0}</td>
                                    <td>${batchesStr}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="text-align:right;margin-top:0.5rem;font-size:0.9rem;color:var(--text-secondary);">
                    <strong>إجمالي الأصناف: ${(data.itemsSubtotal || 0).toFixed(2)} ج.م</strong>
                </div>
            `;
        }

        let equipmentHtml = '';
        if (data.equipmentUsages && data.equipmentUsages.length > 0) {
            equipmentHtml = `
                <hr style="border-color:var(--border);margin:1rem 0;">
                <h4 style="color:var(--text-secondary);margin-bottom:0.5rem;">
                    <i class="fas fa-tools"></i> المعدات المستخدمة (${data.equipmentUsages.length})
                </h4>
                <div style="overflow-x:auto;">
                    <table class="items-table">
                        <thead><tr><th>#</th><th>المعدة</th><th>سعر الدقيقة</th><th>الدقائق</th><th>الإجمالي</th></tr></thead>
                        <tbody>
                            ${data.equipmentUsages.map((eq, i) => `
                                <tr>
                                    <td>${i + 1}</td>
                                    <td>${escapeHtml(eq.equipmentName) || '-'}</td>
                                    <td>${eq.feeSnapshot || 0}</td>
                                    <td>${eq.minutesUsed || 0}</td>
                                    <td>${eq.totalFee || 0}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="text-align:right;margin-top:0.5rem;font-size:0.9rem;color:var(--text-secondary);">
                    <strong>إجمالي المعدات: ${(data.equipmentSubtotal || 0).toFixed(2)} ج.م</strong>
                </div>
            `;
        }

        document.getElementById('viewExtraContent').innerHTML = `
            ${itemsHtml}
            ${equipmentHtml}
            <div class="total-amount" style="text-align:center;padding:0.8rem;background:var(--bg-hover);border-radius:0.7rem;margin-top:1rem;">
                💰 الإجمالي: ${data.totalAmount || 0} ج.م
            </div>
        `;
        document.getElementById('viewModal').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل الفاتورة: ' + e.message);
    }
}

function closeViewModal() {
    document.getElementById('viewModal').classList.remove('active');
}

/* ═══ CANCEL INVOICE ═══ */
async function cancelInvoice(id) {
    const ok = await App.confirm({
        title: 'تأكيد الإلغاء',
        html: 'هل أنت متأكد من إلغاء هذه الفاتورة؟<br><br><span style="color:#bf616a;font-weight:700;">سيتم إرجاع الكميات للمخزون.</span>',
        confirmText: 'نعم، ألغِ',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/export-invoices/reverse/${id}`, { method: 'POST' });
        App.success('✅ تم إلغاء الفاتورة وإرجاع الكميات');
        await loadAvailableSurgeries();
        await searchInvoices(currentPage);
    } catch (e) {
        App.error('فشل الإلغاء: ' + e.message);
    }
}

async function restoreDispenseInvoice(id) {
    const ok = await App.confirm({
        title: 'تأكيد الاستعادة',
        html: `هل أنت متأكد من استعادة فاتورة الصرف رقم <b>#${id}</b>؟<br><br>
               <span style="color:var(--accent);font-weight:700;">سيتم خصم الكميات من المخزون مرة أخرى.</span>`,
        confirmText: 'نعم، استعد'
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/export-invoices/restore/${id}`, { method: 'PATCH' });
        App.success('✅ تم استعادة فاتورة الصرف');
        await loadAvailableSurgeries();
        await searchInvoices(currentPage);
    } catch (e) {
        App.error('فشل الاستعادة: ' + (e?.message || 'خطأ غير معروف'));
    }
}

async function permanentDeleteDispense(id) {
    const ok1 = await App.confirm({
        title: '⚠️ تحذير: حذف نهائي',
        html: `هل أنت متأكد من <b>حذف فاتورة الصرف رقم #${id} نهائياً</b>؟<br><br>
               <span style="color:#bf616a;font-weight:700;">هذا الإجراء لا يمكن التراجع عنه!</span>`,
        confirmText: 'متابعة',
        danger: true
    });
    if (!ok1) return;

    const { value: confirmText } = await Swal.fire({
        title: 'تأكيد نهائي',
        text: 'اكتب "حذف" في الخانة أدناه للتأكيد النهائي.',
        input: 'text',
        inputPlaceholder: 'اكتب حذف',
        showCancelButton: true,
        confirmButtonColor: '#c0392b',
        confirmButtonText: 'تأكيد الحذف',
        cancelButtonText: 'إلغاء',
        preConfirm: (value) => {
            if (value !== 'حذف') {
                Swal.showValidationMessage('الرجاء كتابة "حذف" بالضبط');
                return false;
            }
            return value;
        }
    });
    if (!confirmText) return;

    try {
        await App.fetch(`/api/export-invoices/permanent/${id}`, { method: 'DELETE' });
        App.success('🗑️ تم حذف فاتورة الصرف نهائياً');
        await loadAvailableSurgeries();
        await searchInvoices(currentPage);
    } catch (e) {
        const msg = (e?.message || '').toLowerCase();
        if (msg.includes('forbidden') || msg.includes('403') || msg.includes('access denied')) {
            Swal.fire({
                icon: 'warning',
                title: '🔒 صلاحيات غير كافية',
                html: 'هذا الإجراء متاح لأمين المخزن (STOREKEEPER) فقط.',
                confirmButtonText: 'فهمت'
            });
        } else {
            App.error('فشل الحذف النهائي: ' + (e?.message || 'خطأ غير معروف'));
        }
    }
}

/* ═══════════════════════════════════════════════════════════
   TAB 2: FREE SALE
   ═══════════════════════════════════════════════════════════ */
let freeSalePage = 0;
const freeSaleSize = 15;
let fsCartItems = [];
let fsCartEquipment = [];
let selectedCustomer = null;

async function searchFreeSales(page = 0) {
    freeSalePage = page;
    const invoiceId = document.getElementById('fsSearchInvoiceId').value.trim();
    const customer = document.getElementById('fsSearchCustomer').value.trim();
    const fromDate = document.getElementById('fsSearchFromDate').value;
    const toDate = document.getElementById('fsSearchToDate').value;
    const deleted = document.getElementById('fsSearchDeleted').value;

    let url = `/api/free-sales/search/summary?page=${page}&size=${freeSaleSize}`;
    if (invoiceId) url += `&invoiceId=${invoiceId}`;
    if (customer) url += `&customerName=${encodeURIComponent(customer)}`;
    if (fromDate) url += `&exportDateFrom=${fromDate}`;
    if (toDate) url += `&exportDateTo=${toDate}`;
    url += `&showDeleted=${deleted === '' ? 'true' : deleted}`;

    const tbody = document.getElementById('freeSalesBody');
    tbody.innerHTML = '<tr><td colspan="8" class="empty-row">جاري التحميل...</td></tr>';

    try {
        const data = await App.fetch(url);
        renderFreeSales(data);
        renderPagination('freeSalesPagination', data.number, data.totalPages, p => searchFreeSales(p));
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row" style="color:var(--danger);">فشل التحميل: ${escapeHtml(e.message)}</td></tr>`;
        document.getElementById('freeSalesPagination').innerHTML = '';
    }
}

function renderFreeSales(data) {
    const tbody = document.getElementById('freeSalesBody');
    if (!data?.content?.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد فواتير بيع حر</td></tr>`;
        return;
    }
    tbody.innerHTML = data.content.map((inv, idx) => {
        const date = inv.exportDate ? new Date(inv.exportDate).toLocaleDateString('ar-EG') : '-';
        const status = inv.deleted
            ? `<span class="badge badge-deleted">ملغاة</span>`
            : `<span class="badge badge-active">نشطة</span>`;

        const viewBtn = `<button class="btn-outline-sm" style="padding:0.2rem 0.5rem;font-size:0.7rem;" onclick="viewFreeSale(${inv.invoiceId})">
            <i class="fas fa-eye"></i>
        </button>`;

        const actions = !inv.deleted
            ? `${viewBtn}
               <button class="btn-edit-sm" onclick="editFreeSale(${inv.invoiceId})">
                   <i class="fas fa-edit"></i> تعديل
               </button>
               <button class="btn-danger-sm" onclick="cancelFreeSale(${inv.invoiceId})">
                   <i class="fas fa-times"></i> إلغاء
               </button>`
            : `${viewBtn}
               <button class="btn-outline-sm" style="padding:0.2rem 0.5rem;font-size:0.7rem;color:var(--success);border-color:var(--success);" onclick="restoreFreeSale(${inv.invoiceId})">
                   <i class="fas fa-undo"></i> استعادة
               </button>
               <button class="btn-permanent-delete" onclick="permanentDeleteFreeSale(${inv.invoiceId})">
                   <i class="fas fa-trash-alt"></i> حذف نهائي
               </button>`;

        return `<tr>
            <td>${idx + 1 + (freeSalePage * freeSaleSize)}</td>
            <td>#${inv.invoiceId}</td>
            <td>${date}</td>
            <td><strong>${escapeHtml(inv.customerName) || '-'}</strong></td>
            <td>${escapeHtml(inv.customerPhone) || '-'}</td>
            <td>${inv.totalAmount || 0}</td>
            <td>${status}</td>
            <td>${actions}</td>
        </tr>`;
    }).join('');
}
function resetFreeSaleSearch() {
    ['fsSearchInvoiceId','fsSearchCustomer','fsSearchFromDate','fsSearchToDate']
        .forEach(id => document.getElementById(id).value = '');
    document.getElementById('fsSearchDeleted').value = '';
    searchFreeSales(0);
}

/* ═══ Customer Picker ═══ */
const fsCustomerNameInput = document.getElementById('fsCustomerName');
const fsCustomerDropdown = document.getElementById('fsCustomerDropdown');
const fsCustomerPhoneInput = document.getElementById('fsCustomerPhone');
const fsCustomerNationalIdInput = document.getElementById('fsCustomerNationalId');
const fsCustomerIdInput = document.getElementById('fsCustomerId');
const fsCustomerPhoneErr = document.getElementById('fsCustomerPhoneErr');
const fsCustomerNationalIdErr = document.getElementById('fsCustomerNationalIdErr');

const FS_PHONE_RE = /^01[0-9]{9}$/;
const FS_NATIONAL_ID_RE = /^[0-9]{14}$/;

function fsValidatePhoneLive() {
    const v = fsCustomerPhoneInput.value.trim();
    if (v === '') {
        fsCustomerPhoneInput.classList.remove('invalid');
        fsCustomerPhoneErr.textContent = '';
        return true;
    }
    if (!FS_PHONE_RE.test(v)) {
        fsCustomerPhoneInput.classList.add('invalid');
        fsCustomerPhoneErr.textContent = 'لازم يبدأ بـ 01 ويكون 11 رقم بالظبط';
        return false;
    }
    fsCustomerPhoneInput.classList.remove('invalid');
    fsCustomerPhoneErr.textContent = '';
    return true;
}

function fsValidateNationalIdLive() {
    const v = fsCustomerNationalIdInput.value.trim();
    if (v === '') {
        fsCustomerNationalIdInput.classList.remove('invalid');
        fsCustomerNationalIdErr.textContent = '';
        return true;
    }
    if (!FS_NATIONAL_ID_RE.test(v)) {
        fsCustomerNationalIdInput.classList.add('invalid');
        fsCustomerNationalIdErr.textContent = 'لازم يكون 14 رقم بالظبط';
        return false;
    }
    fsCustomerNationalIdInput.classList.remove('invalid');
    fsCustomerNationalIdErr.textContent = '';
    return true;
}

fsCustomerPhoneInput.addEventListener('input', () => {
    fsCustomerPhoneInput.value = fsCustomerPhoneInput.value.replace(/\D/g, '').slice(0, 11);
    fsValidatePhoneLive();
});

fsCustomerNationalIdInput.addEventListener('input', () => {
    fsCustomerNationalIdInput.value = fsCustomerNationalIdInput.value.replace(/\D/g, '').slice(0, 14);
    fsValidateNationalIdLive();
});

fsCustomerNameInput.addEventListener('input', function() {
    const query = this.value.trim();
    const myToken = ++latestCustomerQueryToken;

    if (selectedCustomer && query !== selectedCustomer.name) {
        selectedCustomer = null;
        fsCustomerIdInput.value = '';
    }

    clearCustomerDropdown();

    if (query.length < 1) return;

    clearTimeout(customerSearchTimer);
    customerSearchTimer = setTimeout(async () => {
        const matches = await searchCustomersLite(query);

        if (myToken !== latestCustomerQueryToken) return;
        if (fsCustomerNameInput.value.trim() !== query) return;

        fsCustomerDropdown.innerHTML = '';
        matches.forEach(c => {
            const div = document.createElement('div');
            div.className = 'cust-option';
            const phoneLine = c.phone ? `<div class="cust-phone">📞 ${escapeHtml(c.phone)}</div>` : '';
            const natIdLine = c.nationalId ? `<div class="cust-phone">🆔 ${escapeHtml(c.nationalId)}</div>` : '';
            div.innerHTML = `<strong>${escapeHtml(c.name)}</strong>${phoneLine}${natIdLine}`;
            div.addEventListener('click', () => {
                selectedCustomer = {
                    customerId: c.customerId,
                    name: c.name,
                    phone: c.phone,
                    nationalId: c.nationalId
                };
                fsCustomerIdInput.value = c.customerId;
                fsCustomerNameInput.value = c.name;
                fsCustomerPhoneInput.value = c.phone || '';
                fsCustomerNationalIdInput.value = c.nationalId || '';
                fsCustomerPhoneErr.textContent = '';
                fsCustomerNationalIdErr.textContent = '';
                fsCustomerPhoneInput.classList.remove('invalid');
                fsCustomerNationalIdInput.classList.remove('invalid');
                clearCustomerDropdown();
            });
            fsCustomerDropdown.appendChild(div);
        });

        const q = query.toLowerCase();
        if (matches.length === 0 || !matches.some(m => m.name.toLowerCase() === q)) {
            const newDiv = document.createElement('div');
            newDiv.className = 'cust-new';
            newDiv.innerHTML = `<i class="fas fa-plus"></i> إنشاء عميل جديد: "${escapeHtml(query)}"`;
            newDiv.addEventListener('click', () => {
                selectedCustomer = null;
                fsCustomerIdInput.value = '';
                fsCustomerNameInput.value = query;
                clearCustomerDropdown();
            });
            fsCustomerDropdown.appendChild(newDiv);
        }

        fsCustomerDropdown.dataset.query = query;
        fsCustomerDropdown.classList.add('show');
    }, 300);
});

fsCustomerNameInput.addEventListener('blur', function() {
    setTimeout(() => clearCustomerDropdown(), 200);
});

fsCustomerNameInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { clearCustomerDropdown(); return; }
});

/* ═══ OPEN FREE SALE MODAL ═══ */
async function openFreeSaleCreateModal() {
    editingFreeSaleId = null;
    fsCartItems = [];
    fsCartEquipment = [];
    fsCurrentCartIdx = 0;
    selectedCustomer = null;

    fsCustomerNameInput.value = '';
    fsCustomerPhoneInput.value = '';
    fsCustomerNationalIdInput.value = '';
    fsCustomerIdInput.value = '';
    fsCustomerPhoneErr.textContent = '';
    fsCustomerNationalIdErr.textContent = '';
    fsCustomerPhoneInput.classList.remove('invalid');
    fsCustomerNationalIdInput.classList.remove('invalid');
    clearCustomerDropdown();
    document.getElementById('fsCreateModalTitle').textContent = 'فاتورة بيع حر جديدة';
    document.getElementById('fsExportDate').value = todayLocal();
    document.getElementById('fsItemSearchInput').value = '';
    document.getElementById('fsEquipmentSearchInput').value = '';
    clearFsItemDropdown();
    clearFsEquipDropdown();

    renderFsCart();
    renderFsEquipment();
    document.getElementById('freeSaleCreateModal').classList.add('active');

    setTimeout(() => fsCustomerNameInput.focus(), 150);
}

/* ═══ EDIT FREE SALE ═══ */
async function editFreeSale(invoiceId) {
    try {
        const data = await App.fetch(`/api/free-sales/get-by-id/${invoiceId}`);
        if (data.deleted) { App.error('لا يمكن تعديل فاتورة ملغاة'); return; }

        editingFreeSaleId = invoiceId;
        fsCartItems = [];
        fsCartEquipment = [];
        fsCurrentCartIdx = 0;
        selectedCustomer = null;

        document.getElementById('fsCreateModalTitle').textContent = `تعديل فاتورة بيع رقم #${invoiceId}`;
        document.getElementById('fsExportDate').value = data.exportDate || todayLocal();

        fsCustomerNameInput.value = data.customerName || '';
        fsCustomerPhoneInput.value = data.customerPhone || '';
        fsCustomerNationalIdInput.value = data.customerNationalId || '';
        fsCustomerIdInput.value = data.customerId || '';
        fsCustomerPhoneErr.textContent = '';
        fsCustomerNationalIdErr.textContent = '';
        if (data.customerId) {
            selectedCustomer = {
                customerId: data.customerId,
                name: data.customerName,
                phone: data.customerPhone,
                nationalId: data.customerNationalId
            };
        }

        for (const invItem of (data.items || [])) {
            let allBatches = [];
            try {
                allBatches = await App.fetch(`/api/item-batches/for-item/${invItem.itemId}`) || [];
            } catch (e) { console.warn('فشل جلب دفعات الصنف', e); }

            const allMap = new Map(allBatches.map(b => [b.batchId, b]));

            const cartBatches = (invItem.deductions || []).map(d => {
                const live = allMap.get(d.batchId);
                const availableQty = live
                    ? (parseFloat(live.quantity) || 0) + (parseFloat(d.quantityDeducted) || 0)
                    : (parseFloat(d.quantityDeducted) || 0);
                return {
                    batchId: d.batchId,
                    batchNumber: d.batchNumber,
                    expiryDate: live?.expiryDate || null,
                    purchasePrice: live?.purchasePrice ?? d.unitCostSnapshot,
                    minSalePrice: live?.minSalePrice ?? d.unitCostSnapshot,
                    availableQty: availableQty,
                    status: live?.status || 'ACTIVE',
                    quantityFromBatch: parseFloat(d.quantityDeducted) || 0
                };
            });

            allBatches.forEach(b => {
                if (!cartBatches.find(cb => cb.batchId === b.batchId)) {
                    cartBatches.push({
                        batchId: b.batchId,
                        batchNumber: b.batchNumber,
                        expiryDate: b.expiryDate,
                        purchasePrice: b.purchasePrice,
                        minSalePrice: b.minSalePrice,
                        availableQty: parseFloat(b.quantity) || 0,
                        status: b.status || 'ACTIVE',
                        quantityFromBatch: ''
                    });
                }
            });

            fsCartItems.push({
                itemId: invItem.itemId,
                itemName: invItem.itemName,
                unitPrice: invItem.unitPrice,
                expanded: false,
                batches: cartBatches
            });
        }

        (data.equipmentUsages || []).forEach(eq => {
            fsCartEquipment.push({
                equipmentId: eq.equipmentId,
                equipmentName: eq.equipmentName,
                pricePerMinute: eq.feeSnapshot,
                minutesUsed: eq.minutesUsed
            });
        });

        renderFsCart();
        renderFsEquipment();
        document.getElementById('freeSaleCreateModal').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل الفاتورة: ' + e.message);
    }
}

function closeFreeSaleCreateModal() {
    document.getElementById('freeSaleCreateModal').classList.remove('active');
    fsCartItems = [];
    fsCartEquipment = [];
    fsCurrentCartIdx = 0;
    selectedCustomer = null;
    editingFreeSaleId = null;
    fsCustomerNameInput.value = '';
    fsCustomerPhoneInput.value = '';
    fsCustomerNationalIdInput.value = '';
    fsCustomerIdInput.value = '';
    fsCustomerPhoneErr.textContent = '';
    fsCustomerNationalIdErr.textContent = '';
    fsCustomerPhoneInput.classList.remove('invalid');
    fsCustomerNationalIdInput.classList.remove('invalid');
    document.getElementById('fsItemSearchInput').value = '';
    document.getElementById('fsEquipmentSearchInput').value = '';
    clearCustomerDropdown();
    clearFsItemDropdown();
    clearFsEquipDropdown();
}

function updateFsCartNav() {
    const navBar = document.getElementById('fsCartNavBar');
    const label = document.getElementById('fsCartNavLabel');
    const prevBtn = document.getElementById('fsCartPrevBtn');
    const nextBtn = document.getElementById('fsCartNextBtn');
    if (!navBar) return;

    if (!fsCartItems.length) {
        navBar.classList.remove('show');
        return;
    }
    navBar.classList.add('show');

    if (fsCurrentCartIdx >= fsCartItems.length) fsCurrentCartIdx = fsCartItems.length - 1;
    if (fsCurrentCartIdx < 0) fsCurrentCartIdx = 0;

    const item = fsCartItems[fsCurrentCartIdx];
    label.textContent = `الصنف ${fsCurrentCartIdx + 1} من ${fsCartItems.length}: ${item.itemName}`;
    prevBtn.disabled = fsCurrentCartIdx === 0;
    nextBtn.disabled = fsCurrentCartIdx === fsCartItems.length - 1;

    const rows = document.querySelectorAll('#fsCartBody tr');
    rows.forEach((tr, i) => {
        tr.classList.toggle('cart-row-active', i === fsCurrentCartIdx);
    });
}

function navigateFsCartItem(delta) {
    const newIdx = fsCurrentCartIdx + delta;
    if (newIdx < 0 || newIdx >= fsCartItems.length) return;
    fsCurrentCartIdx = newIdx;
    updateFsCartNav();
    const row = document.querySelector(`#fsCartBody tr:nth-child(${fsCurrentCartIdx + 1})`);
    if (row) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ═══ FS Item Autocomplete ═══ */
const fsItemSearchInput = document.getElementById('fsItemSearchInput');
const fsItemDropdown = document.getElementById('fsItemAutocompleteDropdown');
let fsItemTimer = null;
let fsItemAbort = null;

fsItemSearchInput.addEventListener('input', function() {
    const query = this.value.trim();
    const myToken = ++latestFsItemQueryToken;

    clearFsItemDropdown();

    if (query.length < 1) return;

    clearTimeout(fsItemTimer);
    fsItemTimer = setTimeout(async () => {
        if (fsItemAbort) try { fsItemAbort.abort(); } catch(_) {}
        fsItemAbort = new AbortController();
        let suggestions = [];
        try {
            suggestions = await App.fetch(
                `/api/items/search-lite?query=${encodeURIComponent(query)}&limit=20`,
                { signal: fsItemAbort.signal }
            ) || [];
        } catch (e) { suggestions = []; }

        if (myToken !== latestFsItemQueryToken) return;
        if (fsItemSearchInput.value.trim() !== query) return;

        if (suggestions.length === 0) {
            clearFsItemDropdown();
            return;
        }

        fsItemDropdown.innerHTML = '';
        suggestions.forEach(item => {
            const div = document.createElement('div');
            div.className = 'item-option';
            div.textContent = item.itemName;
            div.dataset.itemId = item.itemId;
            div.dataset.itemName = item.itemName;
            div.addEventListener('click', function() {
                const itemId = parseInt(this.dataset.itemId);
                const itemName = this.dataset.itemName;

                clearFsItemDropdown();
                fsItemSearchInput.value = '';

                if (fsCartItems.find(ci => ci.itemId === itemId)) {
                    App.warning('هذا الصنف موجود بالفعل في الفاتورة!');
                    return;
                }
                fsAddItemToCart(itemId, itemName);
                fsItemSearchInput.focus();
            });
            fsItemDropdown.appendChild(div);
        });

        fsItemDropdown.dataset.query = query;
        fsItemDropdown.classList.add('show');
    }, 300);
});

fsItemSearchInput.addEventListener('blur', function() {
    setTimeout(() => clearFsItemDropdown(), 200);
});

fsItemSearchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { clearFsItemDropdown(); return; }
    if (e.key !== 'Enter') return;

    e.preventDefault();
    if (e.repeat || e.isComposing) return;

    const inputQuery = fsItemSearchInput.value.trim();
    if (!inputQuery) return;

    const matches =
        fsItemDropdown.classList.contains('show') &&
        fsItemDropdown.dataset.query === inputQuery;

    if (matches) {
        const first = fsItemDropdown.querySelector('.item-option');
        if (first) { first.click(); return; }
    }

    fsAddItemFromSearch();
});

async function fsAddItemFromSearch() {
    if (isAddingFsItem) return;
    isAddingFsItem = true;
    try {
        const query = fsItemSearchInput.value.trim();
        if (!query) { App.error('الرجاء كتابة اسم الصنف'); return; }

        const suggestions = await searchItemsLite(query);
        if (fsItemSearchInput.value.trim() !== query) return;

        if (suggestions.length === 0) { App.error('لم يتم العثور على صنف'); return; }
        const item = suggestions[0];
        if (fsCartItems.find(ci => ci.itemId === item.itemId)) {
            App.warning('هذا الصنف موجود بالفعل!');
            fsItemSearchInput.value = '';
            clearFsItemDropdown();
            return;
        }
        fsAddItemToCart(item.itemId, item.itemName);
        fsItemSearchInput.value = '';
        clearFsItemDropdown();
        fsItemSearchInput.focus();
    } finally {
        isAddingFsItem = false;
    }
}

async function fsAddItemToCart(itemId, itemName) {
    try {
        const batches = await App.fetch(`/api/item-batches/for-item/${itemId}`);
        if (!batches || batches.length === 0) {
            App.error(`لا توجد دفعات للصنف: ${itemName}`);
            return;
        }
        if (fsCartItems.find(ci => ci.itemId === itemId)) return;
        fsCartItems.push({
            itemId: itemId,
            itemName: itemName,
            unitPrice: '',
            expanded: false,
            batches: batches.map(b => ({
                batchId: b.batchId,
                batchNumber: b.batchNumber,
                expiryDate: b.expiryDate,
                purchasePrice: b.purchasePrice,
                minSalePrice: b.minSalePrice,
                availableQty: b.quantity,
                status: b.status || 'ACTIVE',
                quantityFromBatch: ''
            }))
        });
        fsCurrentCartIdx = fsCartItems.length - 1;
        renderFsCart();
    } catch (e) {
        App.error('فشل جلب الدفعات: ' + e.message);
    }
}

/* ═══ Bulk Add FS ═══ */
/* ═══ Bulk Add FS ═══ */
async function fsAddAllItemsToCart() {
    if (!itemsCacheLoaded) {
        try {
            const data = await App.fetch('/api/items/search?size=1000&isActive=true');
            itemsCache = data?.content || [];
            itemsCacheLoaded = true;
        } catch (e) {
            App.error('فشل تحميل الأصناف');
            return;
        }
    }

    if (!itemsCache || itemsCache.length === 0) {
        App.error('لا توجد أصناف متاحة للإضافة');
        return;
    }

    const itemsToAdd = itemsCache.filter(it => !fsCartItems.find(ci => ci.itemId === it.itemId));
    if (itemsToAdd.length === 0) {
        App.warning('كل الأصناف موجودة بالفعل في الفاتورة');
        return;
    }

    if (itemsToAdd.length > 20) {
        const ok = await App.confirm({
            title: 'تأكيد إضافة جميع الأصناف',
            html: `سيتم محاولة إضافة <b>${itemsToAdd.length}</b> صنف إلى الفاتورة.<br>الأصناف اللي مفيش لها دفعات متاحة سيتم تجاهلها.`,
            confirmText: 'نعم، أضف',
            cancelText: 'إلغاء'
        });
        if (!ok) return;
    }

    const btn = document.getElementById('fsAddAllBtn');
    const originalHTML = btn.innerHTML;
    btn.disabled = true;

    /* ✨ الإصلاح: تقسيم لدفعات 100 */
    const CHUNK_SIZE = 100;
    const chunks = [];
    for (let i = 0; i < itemsToAdd.length; i += CHUNK_SIZE) {
        chunks.push(itemsToAdd.slice(i, i + CHUNK_SIZE));
    }

    const added = [];
    const skipped = [];

    try {
        for (let ci = 0; ci < chunks.length; ci++) {
            const chunk = chunks[ci];

            btn.innerHTML = chunks.length > 1
                ? `<i class="fas fa-spinner fa-spin"></i> جاري الإضافة... (${ci + 1}/${chunks.length})`
                : '<i class="fas fa-spinner fa-spin"></i> جاري الإضافة...';

            const itemIds = chunk.map(it => it.itemId);

            let response;
            try {
                response = await App.fetch('/api/item-batches/bulk-fefo', {
                    method: 'POST',
                    body: JSON.stringify({ itemIds })
                });
            } catch (chunkErr) {
                console.error(`[fsAddAllItemsToCart] فشل chunk ${ci + 1}`, chunkErr);
                chunk.forEach(it => skipped.push(it.itemName));
                continue;
            }

            if (!Array.isArray(response)) {
                chunk.forEach(it => skipped.push(it.itemName));
                continue;
            }

            for (const itemResult of response) {
                const item = chunk.find(it => it.itemId === itemResult.itemId);
                if (!item) continue;

                if (!itemResult.batches || itemResult.batches.length === 0) {
                    skipped.push(item.itemName);
                    continue;
                }
                if (fsCartItems.find(ci => ci.itemId === item.itemId)) continue;

                fsCartItems.push({
                    itemId: item.itemId,
                    itemName: item.itemName,
                    unitPrice: '',
                    expanded: false,
                    batches: itemResult.batches.map(b => ({
                        batchId: b.batchId,
                        batchNumber: b.batchNumber,
                        expiryDate: b.expiryDate,
                        purchasePrice: b.purchasePrice,
                        minSalePrice: b.minSalePrice,
                        availableQty: b.quantity,
                        status: b.status || 'ACTIVE',
                        quantityFromBatch: ''
                    }))
                });
                added.push(item.itemName);
            }

            renderFsCart();  // تحديث بعد كل chunk
        }

        if (added.length === 0 && skipped.length === 0) App.warning('لم يتم إضافة أي صنف');
        else if (added.length === 0) App.warning(`تم تجاهل ${skipped.length} صنف — لا توجد دفعات متاحة`);
        else if (skipped.length === 0) App.success(`✅ تم إضافة ${added.length} صنف بنجاح`);
        else App.info(`تم إضافة ${added.length} صنف • تم تجاهل ${skipped.length} صنف (لا توجد دفعات متاحة)`, { duration: 6000 });

        if (skipped.length > 0 && skipped.length <= 15) {
            const skippedList = skipped.map(n => `• ${escapeHtml(n)}`).join('<br>');
            setTimeout(() => {
                Swal.fire({
                    icon: 'info',
                    title: `تم تجاهل ${skipped.length} صنف`,
                    html: `<div style="text-align:right;direction:rtl;font-size:0.9rem;max-height:300px;overflow-y:auto;">${skippedList}</div>`,
                    confirmButtonText: 'حسناً'
                });
            }, 500);
        }
    } catch (err) {
        console.error(err);
        App.error('فشل الإضافة الجماعية: ' + err.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
    }
}
/* ═══ Render FS Cart ═══ */
function renderFsCart() {
    const tbody = document.getElementById('fsCartBody');
    if (!fsCartItems.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-row">لا توجد أصناف. ابحث عن صنف وأضفه.</td></tr>`;
        document.getElementById('fsCartCount').textContent = '0';
        updateFsTotal();
        updateFsCartNav();
        return;
    }

    tbody.innerHTML = fsCartItems.map((ci, idx) => {
        const hasMultipleBatches = ci.batches.length > 1;

        const hiddenHasQty = ci.batches.slice(1).some(b => parseFloat(b.quantityFromBatch) > 0);
        const isExpanded = !!ci.expanded || hiddenHasQty;
        const displayBatches = isExpanded ? ci.batches : [ci.batches[0]];

        const usedBatches = ci.batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
        const hasPriceError = ci.unitPrice && usedBatches.some(b => parseFloat(ci.unitPrice) < parseFloat(b.minSalePrice));
        const priceClass = hasPriceError ? 'invalid' : '';

        const batchesHtml = displayBatches.map((b) => {
            const bIdx = ci.batches.indexOf(b);
            const exp = b.expiryDate ? new Date(b.expiryDate).toLocaleDateString('ar-EG') : '-';

            const isAvailable = b.status === 'ACTIVE' && Number(b.availableQty) > 0;
            const statusBadge = getBatchStatusBadge(b.status, b.availableQty);

            const hasQtyError = parseFloat(b.quantityFromBatch) > b.availableQty;
            const qtyClass = hasQtyError ? 'invalid' : '';

            return `<div class="batch-row" style="${!isAvailable ? 'opacity:0.55;background:rgba(191,97,106,0.08);' : ''}">
                <span class="batch-info">
                    <strong>${escapeHtml(b.batchNumber)}</strong> ${statusBadge}
                    <span class="remaining">
                        | صلاحية: ${exp}
                        | متاح: ${b.availableQty}
                        | <span class="min-sale-price" title="أقل سعر بيع مسموح للدفعة">أقل سعر: ${(Number(b.minSalePrice) || 0).toFixed(2)}</span>
                    </span>
                </span>
                <input type="number" min="0" step="0.01" max="${b.availableQty}" class="batch-qty-input ${qtyClass}"
                       value="${b.quantityFromBatch === '' ? '' : b.quantityFromBatch}"
                       placeholder="0"
                       ${!isAvailable ? 'disabled title="الدفعة غير متاحة للصرف"' : ''}
                       onchange="fsUpdateBatchQty(${idx}, ${bIdx}, this.value)">
            </div>`;
        }).join('');

        let toggleBtn = '';
        if (hasMultipleBatches) {
            if (isExpanded) {
                toggleBtn = `<button type="button" class="batch-toggle-btn" onclick="fsToggleItemBatches(${idx})">
                                <i class="fas fa-chevron-up"></i> طي الدفعات
                             </button>`;
            } else {
                toggleBtn = `<button type="button" class="batch-toggle-btn" onclick="fsToggleItemBatches(${idx})">
                                <i class="fas fa-chevron-down"></i> عرض باقي الدفعات (${ci.batches.length - 1})
                             </button>`;
            }
        }

        return `<tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(ci.itemName)}</strong></td>
            <td><input type="number" min="0" step="0.01" class="unit-price-input ${priceClass}"
                       value="${ci.unitPrice === '' ? '' : ci.unitPrice}"
                       placeholder="0.00"
                       onchange="fsUpdateUnitPrice(${idx}, this.value)"></td>
            <td>
                <div class="batches-list">
                    ${batchesHtml}
                    <div style="margin-top:0.2rem;">${toggleBtn}</div>
                </div>
            </td>
            <td class="subtotal-cell">${fsCalculateItemSubtotal(ci).toFixed(2)}</td>
            <td><button class="btn-remove-row" onclick="fsRemoveFromCart(${idx})"><i class="fas fa-times"></i></button></td>
        </tr>`;
    }).join('');

    document.getElementById('fsCartCount').textContent = fsCartItems.length;
    updateFsTotal();
    updateFsCartNav();
}

function fsToggleItemBatches(itemIdx) {
    const cartItem = fsCartItems[itemIdx];
    if (!cartItem) return;

    if (cartItem.expanded) {
        const hiddenHasQty = cartItem.batches
            .slice(1)
            .some(b => parseFloat(b.quantityFromBatch) > 0);
        if (hiddenHasQty) {
            App.warning('لا يمكن الطي — فيه كميات مسجّلة في دفعات أخرى');
            return;
        }
        cartItem.expanded = false;
    } else {
        cartItem.expanded = true;
    }
    renderFsCart();
}

function fsCalculateItemSubtotal(cartItem) {
    const qty = cartItem.batches.reduce((sum, b) => sum + (parseFloat(b.quantityFromBatch) || 0), 0);
    return qty * (parseFloat(cartItem.unitPrice) || 0);
}

function fsUpdateBatchQty(itemIdx, batchIdx, val) {
    const cartItem = fsCartItems[itemIdx];
    const batch = cartItem.batches[batchIdx];

    if (batch.status !== 'ACTIVE' || Number(batch.availableQty) <= 0) {
        App.warning('هذه الدفعة غير متاحة للصرف');
        renderFsCart();
        return;
    }

    const qty = parseFloat(val) || 0;

    if (qty < 0) batch.quantityFromBatch = '';
    else if (qty > batch.availableQty) {
        App.warning(`الكمية المتاحة من الدفعة ${batch.batchNumber} هي ${batch.availableQty} فقط`);
        batch.quantityFromBatch = batch.availableQty;
    } else {
        batch.quantityFromBatch = qty;
    }

    const row = document.querySelector(`#fsCartBody tr:nth-child(${itemIdx + 1})`);
    if (row) {
        const batchRows = row.querySelectorAll('.batch-row');
        const targetBatchRow = batchRows[batchIdx];
        if (targetBatchRow) {
            const input = targetBatchRow.querySelector('.batch-qty-input');
            if (input) {
                const newVal = batch.quantityFromBatch === '' ? '' : batch.quantityFromBatch;
                if (String(input.value) !== String(newVal)) input.value = newVal;
                const hasQtyError = parseFloat(batch.quantityFromBatch) > batch.availableQty;
                input.classList.toggle('invalid', hasQtyError);
            }
        }

        const sub = row.querySelector('.subtotal-cell');
        if (sub) sub.textContent = fsCalculateItemSubtotal(cartItem).toFixed(2);

        const priceInput = row.querySelector('.unit-price-input');
        if (priceInput && cartItem.unitPrice) {
            const usedBatches = cartItem.batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
            const hasPriceError = usedBatches.some(b => parseFloat(cartItem.unitPrice) < parseFloat(b.minSalePrice));
            priceInput.classList.toggle('invalid', hasPriceError);
        }
    }
    updateFsTotal();
}

function fsUpdateUnitPrice(itemIdx, val) {
    const price = parseFloat(val) || 0;
    fsCartItems[itemIdx].unitPrice = val === '' ? '' : price;

    const row = document.querySelector(`#fsCartBody tr:nth-child(${itemIdx + 1})`);
    if (row) {
        const sub = row.querySelector('.subtotal-cell');
        if (sub) sub.textContent = fsCalculateItemSubtotal(fsCartItems[itemIdx]).toFixed(2);

        const priceInput = row.querySelector('.unit-price-input');
        if (priceInput) {
            if (!fsCartItems[itemIdx].unitPrice) {
                priceInput.classList.remove('invalid');
            } else {
                const usedBatches = fsCartItems[itemIdx].batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
                const hasError = usedBatches.some(b => price < parseFloat(b.minSalePrice));
                priceInput.classList.toggle('invalid', hasError);
            }
        }
    }
    updateFsTotal();
}

function fsRemoveFromCart(idx) {
    fsCartItems.splice(idx, 1);
    if (fsCurrentCartIdx >= fsCartItems.length) fsCurrentCartIdx = Math.max(0, fsCartItems.length - 1);
    renderFsCart();
}

document.getElementById('fsCartBody').addEventListener('click', function(e) {
    const tr = e.target.closest('tr');
    if (!tr) return;
    const rows = Array.from(this.querySelectorAll('tr'));
    const idx = rows.indexOf(tr);
    if (idx >= 0 && idx < fsCartItems.length && idx !== fsCurrentCartIdx) {
        fsCurrentCartIdx = idx;
        updateFsCartNav();
    }
});

/* ═══ FS Equipment ═══ */
const fsEquipmentSearchInput = document.getElementById('fsEquipmentSearchInput');
const fsEquipmentDropdown = document.getElementById('fsEquipmentAutocompleteDropdown');
let fsEquipTimer = null;
let fsEquipAbort = null;

fsEquipmentSearchInput.addEventListener('input', function() {
    const query = this.value.trim();
    const myToken = ++latestFsEquipQueryToken;

    clearFsEquipDropdown();

    if (query.length < 1) return;

    clearTimeout(fsEquipTimer);
    fsEquipTimer = setTimeout(async () => {
        if (fsEquipAbort) try { fsEquipAbort.abort(); } catch(_) {}
        fsEquipAbort = new AbortController();
        let suggestions = [];
        try {
            suggestions = await App.fetch(
                `/api/equipments/search-lite?query=${encodeURIComponent(query)}&limit=20`,
                { signal: fsEquipAbort.signal }
            ) || [];
        } catch (e) { suggestions = []; }

        if (myToken !== latestFsEquipQueryToken) return;
        if (fsEquipmentSearchInput.value.trim() !== query) return;

        if (suggestions.length === 0) {
            clearFsEquipDropdown();
            return;
        }

        fsEquipmentDropdown.innerHTML = '';
        suggestions.forEach(eq => {
            const div = document.createElement('div');
            div.className = 'item-option';
            div.textContent = `${eq.equipmentName} — ${eq.pricePerMinute || 0} ج/د`;
            div.dataset.equipId = eq.equipmentId;
            div.dataset.equipName = eq.equipmentName;
            div.dataset.equipPrice = eq.pricePerMinute || 0;
            div.addEventListener('click', function() {
                const eqId = parseInt(this.dataset.equipId);
                const eqName = this.dataset.equipName;
                const eqPrice = parseFloat(this.dataset.equipPrice) || 0;

                clearFsEquipDropdown();
                fsEquipmentSearchInput.value = '';

                if (fsCartEquipment.find(e => e.equipmentId === eqId)) {
                    App.warning('هذه المعدة موجودة بالفعل!');
                    return;
                }
                fsAddEquipmentToCart({ equipmentId: eqId, equipmentName: eqName, pricePerMinute: eqPrice });
                fsEquipmentSearchInput.focus();
            });
            fsEquipmentDropdown.appendChild(div);
        });

        fsEquipmentDropdown.dataset.query = query;
        fsEquipmentDropdown.classList.add('show');
    }, 300);
});

fsEquipmentSearchInput.addEventListener('blur', function() {
    setTimeout(() => clearFsEquipDropdown(), 200);
});

fsEquipmentSearchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') { clearFsEquipDropdown(); return; }
    if (e.key !== 'Enter') return;

    e.preventDefault();
    if (e.repeat || e.isComposing) return;

    const inputQuery = fsEquipmentSearchInput.value.trim();
    if (!inputQuery) return;

    const matches =
        fsEquipmentDropdown.classList.contains('show') &&
        fsEquipmentDropdown.dataset.query === inputQuery;

    if (matches) {
        const first = fsEquipmentDropdown.querySelector('.item-option');
        if (first) { first.click(); return; }
    }

    fsAddEquipmentFromSearch();
});

async function fsAddEquipmentFromSearch() {
    if (isAddingFsEquip) return;
    isAddingFsEquip = true;
    try {
        const query = fsEquipmentSearchInput.value.trim();
        if (!query) { App.error('اكتب اسم المعدة'); return; }

        const suggestions = await searchEquipmentLite(query);
        if (fsEquipmentSearchInput.value.trim() !== query) return;

        if (suggestions.length === 0) { App.error('لم يتم العثور على معدة'); return; }
        const eq = suggestions[0];
        if (fsCartEquipment.find(e => e.equipmentId === eq.equipmentId)) {
            App.warning('هذه المعدة موجودة بالفعل!');
            return;
        }
        fsAddEquipmentToCart(eq);
        fsEquipmentSearchInput.value = '';
        clearFsEquipDropdown();
        fsEquipmentSearchInput.focus();
    } finally {
        isAddingFsEquip = false;
    }
}

function fsAddEquipmentToCart(eq) {
    if (fsCartEquipment.find(e => e.equipmentId === eq.equipmentId)) return;
    fsCartEquipment.push({
        equipmentId: eq.equipmentId,
        equipmentName: eq.equipmentName,
        pricePerMinute: eq.pricePerMinute || 0,
        minutesUsed: ''
    });
    renderFsEquipment();
}

function renderFsEquipment() {
    const tbody = document.getElementById('fsEquipmentBody');
    if (!fsCartEquipment.length) {
        tbody.innerHTML = `<tr><td colspan="6" class="empty-row">لا توجد معدات مستخدمة</td></tr>`;
        document.getElementById('fsEquipmentCount').textContent = '0';
        updateFsTotal();
        return;
    }

    tbody.innerHTML = fsCartEquipment.map((eq, idx) => {
        const minutes = parseFloat(eq.minutesUsed) || 0;
        const total = (eq.pricePerMinute || 0) * minutes;
        return `<tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(eq.equipmentName)}</strong></td>
            <td>${(eq.pricePerMinute || 0).toFixed(2)}</td>
            <td><input type="number" min="1" step="1" class="eq-minutes-input"
                       value="${eq.minutesUsed === '' ? '' : eq.minutesUsed}"
                       placeholder="0"
                       onchange="fsUpdateEquipmentMinutes(${idx}, this.value)"></td>
            <td class="subtotal-cell">${total.toFixed(2)}</td>
            <td><button class="btn-remove-row" onclick="fsRemoveEquipment(${idx})"><i class="fas fa-times"></i></button></td>
        </tr>`;
    }).join('');

    document.getElementById('fsEquipmentCount').textContent = fsCartEquipment.length;
    updateFsTotal();
}

function fsUpdateEquipmentMinutes(idx, val) {
    if (val === '' || val === null) {
        fsCartEquipment[idx].minutesUsed = '';
        const row = document.querySelector(`#fsEquipmentBody tr:nth-child(${idx + 1})`);
        if (row) {
            const sub = row.querySelector('.subtotal-cell');
            if (sub) sub.textContent = '0.00';
        }
        updateFsTotal();
        return;
    }
    let m = parseInt(val) || 0;
    if (m < 1) m = 1;
    fsCartEquipment[idx].minutesUsed = m;

    const row = document.querySelector(`#fsEquipmentBody tr:nth-child(${idx + 1})`);
    if (row) {
        const input = row.querySelector('.eq-minutes-input');
        if (input && String(input.value) !== String(m)) input.value = m;
        const sub = row.querySelector('.subtotal-cell');
        if (sub) sub.textContent = ((fsCartEquipment[idx].pricePerMinute || 0) * m).toFixed(2);
    }
    updateFsTotal();
}

function fsRemoveEquipment(idx) {
    fsCartEquipment.splice(idx, 1);
    renderFsEquipment();
}

function updateFsTotal() {
    let itemsTotal = 0;
    fsCartItems.forEach(ci => { itemsTotal += fsCalculateItemSubtotal(ci); });

    let equipmentTotal = 0;
    fsCartEquipment.forEach(eq => {
        equipmentTotal += (eq.pricePerMinute || 0) * (parseFloat(eq.minutesUsed) || 0);
    });

    document.getElementById('fsCartTotal').textContent = (itemsTotal + equipmentTotal).toFixed(2);
    document.getElementById('fsItemsTotalLabel').textContent = itemsTotal.toFixed(2);
    document.getElementById('fsEquipmentTotalLabel').textContent = equipmentTotal.toFixed(2);
}

async function saveFreeSale() {
    const customerName = fsCustomerNameInput.value.trim();
    if (!customerName) { App.error('اسم العميل مطلوب'); return; }

    const phoneOk = fsValidatePhoneLive();
    const natIdOk = fsValidateNationalIdLive();
    if (!phoneOk || !natIdOk) {
        App.error('يوجد أخطاء في بيانات العميل — راجع الحقول المظللة');
        return;
    }

    if (!fsCartItems.length && !fsCartEquipment.length) {
        App.error('أضف صنف واحد على الأقل أو معدات');
        return;
    }

    const exportDate = document.getElementById('fsExportDate').value;
    if (!exportDate) { App.error('تاريخ البيع مطلوب'); return; }

    const itemsPayload = [];
    const errors = [];
    let firstErrorRow = null;

    fsCartItems.forEach((ci, idx) => {
        const rowNum = idx + 1;
        const rowEl = document.querySelector(`#fsCartBody tr:nth-child(${rowNum})`);
        let rowHasError = false;

        if (!ci.unitPrice || ci.unitPrice <= 0) {
            errors.push(`السطر ${rowNum} (${ci.itemName}): سعر البيع مطلوب`);
            rowHasError = true;
        }
        const usedBatches = ci.batches.filter(b => parseFloat(b.quantityFromBatch) > 0);
        if (usedBatches.length === 0) {
            errors.push(`السطر ${rowNum} (${ci.itemName}): اختر كمية من دفعة واحدة على الأقل`);
            rowHasError = true;
        }
        for (const b of usedBatches) {
            if (ci.unitPrice < b.minSalePrice) {
                errors.push(`السطر ${rowNum} (${ci.itemName}): سعر البيع أقل من أدنى سعر الدفعة ${b.batchNumber} (${b.minSalePrice})`);
                rowHasError = true;
            }
            if (parseFloat(b.quantityFromBatch) > b.availableQty) {
                errors.push(`السطر ${rowNum}: كمية الدفعة ${b.batchNumber} تتجاوز المتاح`);
                rowHasError = true;
            }
        }

        if (rowHasError && !firstErrorRow) {
            firstErrorRow = rowEl;
        }

        if (!rowHasError) {
            itemsPayload.push({
                itemId: ci.itemId,
                unitPrice: ci.unitPrice,
                batchDeductions: usedBatches.map(b => ({
                    batchId: b.batchId,
                    quantityFromBatch: parseFloat(b.quantityFromBatch)
                }))
            });
        }
    });

    const equipmentPayload = [];
    for (let i = 0; i < fsCartEquipment.length; i++) {
        const eq = fsCartEquipment[i];
        const minutes = parseInt(eq.minutesUsed) || 0;
        if (minutes < 1) {
            errors.push(`المعدة "${eq.equipmentName}": عدد الدقائق مطلوب`);
            continue;
        }
        equipmentPayload.push({
            equipmentId: eq.equipmentId,
            minutesUsed: minutes
        });
    }

    if (errors.length) {
        await Swal.fire({
            icon: 'error',
            title: 'توجد أخطاء',
            html: `<div style="text-align:right;direction:rtl;font-size:0.9rem;max-height:300px;overflow-y:auto;">${errors.map(e => '• ' + escapeHtml(e)).join('<br>')}</div>`,
            confirmButtonText: 'حسناً'
        });

        if (firstErrorRow) {
            firstErrorRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
            firstErrorRow.classList.add('row-error-highlight');
            setTimeout(() => firstErrorRow.classList.remove('row-error-highlight'), 2600);
            const firstInput = firstErrorRow.querySelector('input:not([disabled])');
            if (firstInput) setTimeout(() => firstInput.focus(), 400);
        } else {
            const equipBody = document.getElementById('fsEquipmentBody');
            if (equipBody && equipBody.querySelectorAll('tr').length > 0 &&
                !equipBody.querySelector('.empty-row')) {
                let hasEquipError = false;
                equipBody.querySelectorAll('tr').forEach(tr => {
                    const input = tr.querySelector('.eq-minutes-input');
                    if (input && (!input.value || parseInt(input.value) < 1)) {
                        hasEquipError = true;
                        tr.classList.add('row-error-highlight');
                        setTimeout(() => tr.classList.remove('row-error-highlight'), 2600);
                    }
                });
                if (hasEquipError) {
                    equipBody.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
        }
        return;
    }

    const payload = {
        customerId: selectedCustomer ? selectedCustomer.customerId : null,
        customerName: customerName,
        customerPhone: fsCustomerPhoneInput.value.trim() || null,
        customerNationalId: fsCustomerNationalIdInput.value.trim() || null,
        exportDate: exportDate,
        items: itemsPayload,
        equipmentUsages: equipmentPayload
    };

    const wasEditing = !!editingFreeSaleId;
    const savedId = editingFreeSaleId;
    const targetPage = wasEditing ? freeSalePage : 0;

    try {
        const url = wasEditing
            ? `/api/free-sales/update/${savedId}`
            : '/api/free-sales/create';
        const method = wasEditing ? 'PUT' : 'POST';

        const response = await App.fetch(url, { method, body: JSON.stringify(payload) });
        App.success(wasEditing
            ? `✅ تم تعديل فاتورة البيع رقم ${response.invoiceId}`
            : `✅ تم إنشاء فاتورة البيع الحر رقم ${response.invoiceId}`);
        closeFreeSaleCreateModal();
        await searchFreeSales(targetPage);
    } catch (e) {
        App.error('فشل الحفظ: ' + e.message);
    }
}

async function viewFreeSale(id) {
    try {
        const data = await App.fetch(`/api/free-sales/get-by-id/${id}`);
        document.getElementById('fsViewId').textContent = '#' + data.invoiceId;
        document.getElementById('fsViewDate').textContent = data.exportDate ? new Date(data.exportDate).toLocaleDateString('ar-EG') : '-';
        document.getElementById('fsViewCustomer').textContent = data.customerName || '-';
        document.getElementById('fsViewPhone').textContent = data.customerPhone || '-';
        document.getElementById('fsViewStatus').textContent = data.deleted ? 'ملغاة' : 'نشطة';
        document.getElementById('fsViewCreatedBy').textContent = data.createdByUsername || '-';

        let itemsHtml = '';
        if (data.items && data.items.length > 0) {
            itemsHtml = `
                <hr style="border-color:var(--border);margin:1rem 0;">
                <h4 style="color:var(--text-secondary);margin-bottom:0.5rem;">
                    <i class="fas fa-boxes"></i> الأصناف (${data.items.length})
                </h4>
                <div style="overflow-x:auto;">
                    <table class="items-table">
                        <thead><tr><th>#</th><th>الصنف</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th><th>الدفعات</th></tr></thead>
                        <tbody>
                            ${data.items.map((item, idx) => {
                                const batchesStr = (item.deductions || []).map(d =>
                                    `<div class="batch-details">📦 ${escapeHtml(d.batchNumber) || '-'} (${d.quantityDeducted}) — تكلفة: ${d.unitCostSnapshot} | ربح: ${d.profit}</div>`
                                ).join('') || '-';
                                return `<tr>
                                    <td>${idx + 1}</td>
                                    <td>${escapeHtml(item.itemName) || '-'}</td>
                                    <td>${item.quantity || 0}</td>
                                    <td>${item.unitPrice || 0}</td>
                                    <td>${item.subtotal || 0}</td>
                                    <td>${batchesStr}</td>
                                </tr>`;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="text-align:right;margin-top:0.5rem;font-size:0.9rem;color:var(--text-secondary);">
                    <strong>إجمالي الأصناف: ${(data.itemsSubtotal || 0).toFixed(2)} ج.م</strong>
                </div>
            `;
        }

        let equipmentHtml = '';
        if (data.equipmentUsages && data.equipmentUsages.length > 0) {
            equipmentHtml = `
                <hr style="border-color:var(--border);margin:1rem 0;">
                <h4 style="color:var(--text-secondary);margin-bottom:0.5rem;">
                    <i class="fas fa-tools"></i> المعدات المستخدمة (${data.equipmentUsages.length})
                </h4>
                <div style="overflow-x:auto;">
                    <table class="items-table">
                        <thead><tr><th>#</th><th>المعدة</th><th>سعر الدقيقة</th><th>الدقائق</th><th>الإجمالي</th></tr></thead>
                        <tbody>
                            ${data.equipmentUsages.map((eq, i) => `
                                <tr>
                                    <td>${i + 1}</td>
                                    <td>${escapeHtml(eq.equipmentName) || '-'}</td>
                                    <td>${eq.feeSnapshot || 0}</td>
                                    <td>${eq.minutesUsed || 0}</td>
                                    <td>${eq.totalFee || 0}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                <div style="text-align:right;margin-top:0.5rem;font-size:0.9rem;color:var(--text-secondary);">
                    <strong>إجمالي المعدات: ${(data.equipmentSubtotal || 0).toFixed(2)} ج.م</strong>
                </div>
            `;
        }

        document.getElementById('fsViewExtraContent').innerHTML = `
            ${itemsHtml}
            ${equipmentHtml}
            <div class="total-amount" style="text-align:center;padding:0.8rem;background:var(--bg-hover);border-radius:0.7rem;margin-top:1rem;">
                💰 الإجمالي: ${data.totalAmount || 0} ج.م
            </div>
        `;
        document.getElementById('freeSaleViewModal').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل الفاتورة: ' + e.message);
    }
}

function closeFreeSaleViewModal() {
    document.getElementById('freeSaleViewModal').classList.remove('active');
}

async function cancelFreeSale(id) {
    const ok = await App.confirm({
        title: 'تأكيد الإلغاء',
        html: 'هل أنت متأكد من إلغاء فاتورة البيع الحر؟<br><br><span style="color:#bf616a;font-weight:700;">سيتم إرجاع الكميات للمخزون.</span>',
        confirmText: 'نعم، ألغِ',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/free-sales/reverse/${id}`, { method: 'POST' });
        App.success('✅ تم إلغاء فاتورة البيع الحر وإرجاع الكميات');
        await searchFreeSales(freeSalePage);
    } catch (e) {
        App.error('فشل الإلغاء: ' + e.message);
    }
}

async function restoreFreeSale(id) {
    const ok = await App.confirm({
        title: 'تأكيد الاستعادة',
        html: `هل أنت متأكد من استعادة فاتورة البيع الحر رقم <b>#${id}</b>؟<br><br>
               <span style="color:var(--accent);font-weight:700;">سيتم خصم الكميات من المخزون مرة أخرى.</span>`,
        confirmText: 'نعم، استعد'
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/free-sales/restore/${id}`, { method: 'PATCH' });
        App.success('✅ تم استعادة فاتورة البيع الحر');
        await searchFreeSales(freeSalePage);
    } catch (e) {
        App.error('فشل الاستعادة: ' + (e?.message || 'خطأ غير معروف'));
    }
}

async function permanentDeleteFreeSale(id) {
    const ok1 = await App.confirm({
        title: '⚠️ تحذير: حذف نهائي',
        html: `هل أنت متأكد من <b>حذف فاتورة البيع الحر رقم #${id} نهائياً</b>؟<br><br>
               <span style="color:#bf616a;font-weight:700;">هذا الإجراء لا يمكن التراجع عنه!</span>`,
        confirmText: 'متابعة',
        danger: true
    });
    if (!ok1) return;

    const { value: confirmText } = await Swal.fire({
        title: 'تأكيد نهائي',
        text: 'اكتب "حذف" في الخانة أدناه للتأكيد النهائي.',
        input: 'text',
        inputPlaceholder: 'اكتب حذف',
        showCancelButton: true,
        confirmButtonColor: '#c0392b',
        confirmButtonText: 'تأكيد الحذف',
        cancelButtonText: 'إلغاء',
        preConfirm: (value) => {
            if (value !== 'حذف') {
                Swal.showValidationMessage('الرجاء كتابة "حذف" بالضبط');
                return false;
            }
            return value;
        }
    });
    if (!confirmText) return;

    try {
        await App.fetch(`/api/free-sales/permanent/${id}`, { method: 'DELETE' });
        App.success('🗑️ تم حذف فاتورة البيع الحر نهائياً');
        await searchFreeSales(freeSalePage);
    } catch (e) {
        const msg = (e?.message || '').toLowerCase();
        if (msg.includes('forbidden') || msg.includes('403') || msg.includes('access denied')) {
            Swal.fire({
                icon: 'warning',
                title: '🔒 صلاحيات غير كافية',
                html: 'هذا الإجراء متاح لأمين المخزن (STOREKEEPER) فقط.',
                confirmButtonText: 'فهمت'
            });
        } else {
            App.error('فشل الحذف النهائي: ' + (e?.message || 'خطأ غير معروف'));
        }
    }
}

async function refreshAll() {
    const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
    if (activeTab === 'freesale') {
        await searchFreeSales(freeSalePage);
    } else {
        await loadAvailableSurgeries();
        await searchInvoices(currentPage);
    }
    App.success('تم التحديث');
}

/* ═══ Paste (Excel) ═══ */
let pasteMode = 'surgery';

function openPasteModal(mode) {
    pasteMode = mode;
    document.getElementById('pasteTextarea').value = '';
    document.getElementById('pasteModal').classList.add('active');
    setTimeout(() => document.getElementById('pasteTextarea').focus(), 100);
}

function closePasteModal() {
    document.getElementById('pasteModal').classList.remove('active');
}

async function applyPaste() {
    const text = document.getElementById('pasteTextarea').value.trim();
    if (!text) { App.error('الصق البيانات أولاً'); return; }

    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let addedCount = 0;
    let skipped = 0;
    let errors = [];

    const targetCart = pasteMode === 'surgery' ? cartItems : fsCartItems;
    const renderFn = pasteMode === 'surgery' ? renderCart : renderFsCart;

    Swal.fire({ title: 'جاري المعالجة...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    for (const line of lines) {
        const parts = line.split('\t');
        if (parts.length < 3) { skipped++; continue; }

        const itemName = parts[0].trim();
        const qty = parseFloat(parts[1]);
        const price = parseFloat(parts[2]);

        if (!itemName || isNaN(qty) || qty <= 0) {
            skipped++;
            continue;
        }

        let item = null;
        try {
            const suggestions = await App.fetch(`/api/items/search-lite?query=${encodeURIComponent(itemName)}&limit=20`) || [];
            item = suggestions.find(s => s.itemName.trim().toLowerCase() === itemName.toLowerCase()) || suggestions[0];
        } catch(e) {}

        if (!item) {
            errors.push(`الصنف "${itemName}" غير موجود`);
            skipped++;
            continue;
        }

        if (targetCart.find(ci => ci.itemId === item.itemId)) {
            skipped++;
            continue;
        }

        try {
            const batches = await App.fetch(`/api/item-batches/for-item/${item.itemId}`);
            if (!batches || batches.length === 0) {
                errors.push(`لا توجد دفعات للصنف "${item.itemName}"`);
                skipped++;
                continue;
            }

            let remaining = qty;
            const mappedBatches = batches.map(b => ({
                batchId: b.batchId,
                batchNumber: b.batchNumber,
                expiryDate: b.expiryDate,
                purchasePrice: b.purchasePrice,
                minSalePrice: b.minSalePrice,
                availableQty: b.quantity,
                status: b.status || 'ACTIVE',
                quantityFromBatch: ''
            }));

            mappedBatches.sort((a, b) => {
                if (!a.expiryDate) return 1;
                if (!b.expiryDate) return -1;
                return new Date(a.expiryDate) - new Date(b.expiryDate);
            });

            for (const mb of mappedBatches) {
                if (remaining <= 0) break;
                if (mb.status === 'ACTIVE' && mb.availableQty > 0) {
                    const take = Math.min(remaining, mb.availableQty);
                    mb.quantityFromBatch = take;
                    remaining -= take;
                }
            }

            if (remaining > 0) {
                errors.push(`الكمية المتاحة من "${item.itemName}" غير كافية (متاح: ${qty - remaining})`);
                skipped++;
                continue;
            }

            targetCart.push({
                itemId: item.itemId,
                itemName: item.itemName,
                unitPrice: isNaN(price) ? '' : price,
                expanded: mappedBatches.filter(b => b.quantityFromBatch > 0).length > 1,
                batches: mappedBatches
            });
            addedCount++;
        } catch(e) {
            errors.push(`فشل جلب دفعات "${item.itemName}"`);
            skipped++;
        }
    }

    Swal.close();
    renderFn();

    if (addedCount > 0) {
        App.success(`تم إضافة ${addedCount} صنف بنجاح${skipped > 0 ? ` (تم تجاهل ${skipped})` : ''}`);
    } else {
        App.error('لم يتم إضافة أي صنف. تأكد من التنسيق والصق مرة أخرى');
    }

    if (errors.length > 0) {
        Swal.fire({
            icon: 'warning',
            title: 'تنبيه',
            html: `<div style="text-align:right;font-size:0.9rem;max-height:200px;overflow-y:auto;">${errors.map(e => '• ' + escapeHtml(e)).join('<br>')}</div>`,
            confirmButtonText: 'حسناً'
        });
    }
    closePasteModal();
}

/* ═══ LOGOUT ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ MODAL OVERLAY CLICKS ═══ */
document.getElementById('createModal').addEventListener('click', function(e) {
    if (e.target === this) closeCreateModal();
});
document.getElementById('viewModal').addEventListener('click', function(e) {
    if (e.target === this) closeViewModal();
});
document.getElementById('freeSaleCreateModal').addEventListener('click', function(e) {
    if (e.target === this) closeFreeSaleCreateModal();
});
document.getElementById('freeSaleViewModal').addEventListener('click', function(e) {
    if (e.target === this) closeFreeSaleViewModal();
});
document.getElementById('pasteModal').addEventListener('click', function(e) {
    if (e.target === this) closePasteModal();
});

/* ═══ ENTER NAVIGATION ═══ */
document.getElementById('cartBody').addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.repeat || e.isComposing) return;

    const input = e.target;
    const tbody = this;
    const row = input.closest('tr');
    if (!row) return;

    const isPrice = input.classList.contains('unit-price-input');
    const isQty   = input.classList.contains('batch-qty-input');
    if (!isPrice && !isQty) return;

    e.preventDefault();

    const rowIdx = Array.from(tbody.querySelectorAll('tr')).indexOf(row);
    let targetRowIdx, targetSelector;
    if (isPrice) {
        targetRowIdx = rowIdx;
        targetSelector = '.batch-qty-input:not([disabled])';
    } else {
        targetRowIdx = rowIdx + 1;
        targetSelector = '.unit-price-input';
    }

    input.blur();

    const freshRows = tbody.querySelectorAll('tr');
    if (targetRowIdx < freshRows.length) {
        const target = freshRows[targetRowIdx].querySelector(targetSelector);
        if (target) {
            target.focus();
            target.select();
            return;
        }
    } else {
        const searchInp = document.getElementById('itemSearchInput');
        if (searchInp) { searchInp.focus(); searchInp.select(); }
    }
});

document.getElementById('fsCartBody').addEventListener('keydown', function(e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || e.repeat || e.isComposing) return;

    const input = e.target;
    const tbody = this;
    const row = input.closest('tr');
    if (!row) return;

    const isPrice = input.classList.contains('unit-price-input');
    const isQty   = input.classList.contains('batch-qty-input');
    if (!isPrice && !isQty) return;

    e.preventDefault();

    const rowIdx = Array.from(tbody.querySelectorAll('tr')).indexOf(row);
    let targetRowIdx, targetSelector;
    if (isPrice) {
        targetRowIdx = rowIdx;
        targetSelector = '.batch-qty-input:not([disabled])';
    } else {
        targetRowIdx = rowIdx + 1;
        targetSelector = '.unit-price-input';
    }

    input.blur();

    const freshRows = tbody.querySelectorAll('tr');
    if (targetRowIdx < freshRows.length) {
        const target = freshRows[targetRowIdx].querySelector(targetSelector);
        if (target) {
            target.focus();
            target.select();
            return;
        }
    } else {
        const searchInp = document.getElementById('fsItemSearchInput');
        if (searchInp) { searchInp.focus(); searchInp.select(); }
    }
});

/* ═══ Ctrl+V QUICK PASTE ═══ */
document.getElementById('createModal').addEventListener('paste', function(e) {
    const active = document.activeElement;
    if (active && active.id !== 'pasteTextarea') {
        const text = (e.clipboardData || window.clipboardData).getData('text');
        if (text && text.includes('\n') && text.split('\n').length >= 2) {
            e.preventDefault();
            openPasteModal('surgery');
            document.getElementById('pasteTextarea').value = text;
        }
    }
});

document.getElementById('freeSaleCreateModal').addEventListener('paste', function(e) {
    const active = document.activeElement;
    if (active && active.id !== 'pasteTextarea') {
        const text = (e.clipboardData || window.clipboardData).getData('text');
        if (text && text.includes('\n') && text.split('\n').length >= 2) {
            e.preventDefault();
            openPasteModal('freesale');
            document.getElementById('pasteTextarea').value = text;
        }
    }
});

/* ═══ ENTER + LIVE SEARCH ═══ */
document.querySelectorAll('#searchInvoiceId, #searchSurgeryId, #searchPatient, #searchDoctor').forEach(el => {
    el.addEventListener('keypress', e => {
        if (e.key === 'Enter' && !e.repeat) searchInvoices(0);
    });
});
document.querySelectorAll('#fsSearchInvoiceId, #fsSearchCustomer').forEach(el => {
    el.addEventListener('keypress', e => {
        if (e.key === 'Enter' && !e.repeat) searchFreeSales(0);
    });
});

let searchTimeout;
['searchInvoiceId', 'searchSurgeryId', 'searchPatient', 'searchDoctor'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => searchInvoices(0), 400);
    });
});

let fsSearchTimeout;
['fsSearchInvoiceId', 'fsSearchCustomer'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
        clearTimeout(fsSearchTimeout);
        fsSearchTimeout = setTimeout(() => searchFreeSales(0), 400);
    });
});

/* ═══ INIT ═══ */
loadAvailableSurgeries();
searchInvoices(0);