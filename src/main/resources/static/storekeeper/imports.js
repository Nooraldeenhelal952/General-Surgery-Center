/* ═══════════════════════════════════════════════════════════════════
   🔧 إعدادات التمييز — كل القيم محفوظة في localStorage
   ═══════════════════════════════════════════════════════════════════ */
const DEFAULT_PRICE_WARN_THRESHOLD  = 1000;
const DEFAULT_PRICE_ALERT_THRESHOLD = 5000;
const DEFAULT_QTY_WARN_THRESHOLD    = 1000;
const DEFAULT_QTY_ALERT_THRESHOLD   = 10000;
const DEFAULT_LAST_PRICE_WARN_PCT   = 50;
const DEFAULT_LAST_PRICE_ALERT_PCT  = 100;

let priceSettings = {
    warn:  parseInt(localStorage.getItem('priceWarnThreshold'))  || DEFAULT_PRICE_WARN_THRESHOLD,
    alert: parseInt(localStorage.getItem('priceAlertThreshold')) || DEFAULT_PRICE_ALERT_THRESHOLD,
    qtyWarn:  parseInt(localStorage.getItem('qtyWarnThreshold'))  || DEFAULT_QTY_WARN_THRESHOLD,
    qtyAlert: parseInt(localStorage.getItem('qtyAlertThreshold')) || DEFAULT_QTY_ALERT_THRESHOLD,
    lastPriceWarnPct:  parseInt(localStorage.getItem('lastPriceWarnPct'))  || DEFAULT_LAST_PRICE_WARN_PCT,
    lastPriceAlertPct: parseInt(localStorage.getItem('lastPriceAlertPct')) || DEFAULT_LAST_PRICE_ALERT_PCT,
    showLastPrice: localStorage.getItem('showLastPrice') !== 'false'
};

/* ✨ إصلاح: تاريخ محلي بدل UTC */
function todayLocal() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

/* ═══ آخر سعر شراء — Cache ═══ */
const lastPriceCache = new Map();

async function getLastPrice(itemId) {
    if (lastPriceCache.has(itemId)) return lastPriceCache.get(itemId);
    lastPriceCache.set(itemId, 'loading');
    try {
        const raw = await App.fetch(`/api/items/${itemId}/last-price`);
        let result = 'none';
        if (raw) {
            const price = raw.lastPrice ?? raw.unitPurchasePrice ?? raw.price ?? null;
            const date  = raw.lastDate  ?? raw.purchaseDate    ?? raw.date  ?? null;
            if (price !== null && !isNaN(price) && parseFloat(price) > 0) {
                result = { price: parseFloat(price), date };
            }
        }
        lastPriceCache.set(itemId, result);
        return result;
    } catch (_) {
        lastPriceCache.set(itemId, 'none');
        return 'none';
    }
}

/* ═══ كاش أسماء الأصناف للاستخدام في اللصق ═══ */
let allItemsMapCache = null;
let allItemsMapPromise = null;

async function loadAllItemsMap() {
    if (allItemsMapCache) return allItemsMapCache;
    if (allItemsMapPromise) return allItemsMapPromise;
    allItemsMapPromise = (async () => {
        try {
            const data = await App.fetch('/api/items/search?size=2000&isActive=true');
            const map = new Map();
            if (data?.content) {
                data.content.forEach(item => {
                    map.set(item.itemName.trim().toLowerCase(), item);
                });
            }
            allItemsMapCache = map;
            return map;
        } catch (_) {
            allItemsMapCache = new Map();
            return allItemsMapCache;
        } finally {
            allItemsMapPromise = null;
        }
    })();
    return allItemsMapPromise;
}

function findItemInMap(map, name) {
    if (!name) return null;
    const key = name.trim().toLowerCase();
    if (map.has(key)) return map.get(key);
    for (const [k, item] of map) {
        if (k.includes(key)) return item;
    }
    return null;
}

/* ✨ helper: HTML escape محلي */
const escapeHtmlLocal = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

let currentPage = 0;
const pageSize = 15;
let formRowCounter = 0;
let editingPurchaseId = null;

/* ✨ منع الإرسال المزدوج لفاتورة الشراء */
let isSavingInvoice = false;

let itemSearchAbort = null;
let itemSearchTimer = null;

document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

const showToast = (msg, type) => App.notify(msg, type || 'success');

/* ═══════════════════════════════════════════════════════════════
   ✨ أدوات مساعدة: تطبيع الردود + استخراج array
   ═══════════════════════════════════════════════════════════════ */

function extractItemsArray(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.content)) return data.content;
    if (data && Array.isArray(data.items)) return data.items;
    if (data && Array.isArray(data.data)) return data.data;
    return [];
}

function normalizeItem(item) {
    if (!item) return null;
    return {
        itemId:    item.itemId    ?? item.id        ?? null,
        itemName:  item.itemName  ?? item.name      ?? null,
        reorderLevel: item.reorderLevel ?? item.reorder_level ?? null,
        isActive:  item.isActive  ?? true
    };
}

async function filterItemsByStockClientSide(type) {
    try {
        const data = await App.fetch('/api/items/search?size=2000&isActive=true');
        const rawItems = extractItemsArray(data).map(normalizeItem).filter(it => it && it.itemId && it.itemName);
        if (rawItems.length === 0) return [];

        const itemIds = rawItems.map(it => it.itemId);
        let quantitiesMap = {};
        try {
            quantitiesMap = await App.fetch('/api/items/quantities/bulk', {
                method: 'POST',
                body: JSON.stringify(itemIds)
            }) || {};
        } catch (e) {
            console.warn('فشل جلب الكميات bulk:', e);
        }

        return rawItems.filter(it => {
            const qty = Number(quantitiesMap[it.itemId]) || 0;
            const reorder = Number(it.reorderLevel) || 0;

            if (type === 'out') return qty === 0;
            if (type === 'low') return qty > 0 && reorder > 0 && qty <= reorder;
            return false;
        });
    } catch (e) {
        console.warn('فشل الفلترة المحلية:', e);
        return [];
    }
}

/* ═══════════════════════════════════════════════════════════════
   توليد رقم دفعة
   ═══════════════════════════════════════════════════════════════ */
function generateBatchNumber() {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear()).slice(-2);
    const dateStr = day + month + year;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let randomPart = '';
    for (let i = 0; i < 4; i++) {
        randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `NB-${dateStr}-${randomPart}`;
}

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

async function searchInvoices(page = 0) {
    currentPage = page;
    const supplier = document.getElementById('searchSupplier').value.trim();
    const invoiceNumber = document.getElementById('searchInvoiceNumber').value.trim();
    const fromDate = document.getElementById('searchFromDate').value;
    const toDate = document.getElementById('searchToDate').value;
    const deleted = document.getElementById('searchDeleted').value;
    const createdBy = document.getElementById('searchCreatedBy').value.trim();

    let url = `/api/purchase-invoices/search/summary?page=${page}&size=${pageSize}`;
    if (supplier) url += `&supplier=${encodeURIComponent(supplier)}`;
    if (invoiceNumber) url += `&supplierInvoiceNumber=${encodeURIComponent(invoiceNumber)}`;
    if (fromDate) url += `&dateFrom=${fromDate}`;
    if (toDate) url += `&dateTo=${toDate}`;
    if (deleted !== '') url += `&deleted=${deleted}`;
    if (createdBy) url += `&createdBy=${encodeURIComponent(createdBy)}`;

    try {
        const data = await App.fetch(url);
        renderInvoices(data);
        renderPagination('invoicesPagination', data.number, data.totalPages, p => searchInvoices(p));
    } catch (e) {
        showToast('فشل تحميل الفواتير: ' + e.message, 'error');
        document.getElementById('invoicesBody').innerHTML = `<tr><td colspan="8" class="empty-row">فشل التحميل</td></tr>`;
        document.getElementById('invoicesPagination').innerHTML = '';
    }
}

function renderInvoices(data) {
    const tbody = document.getElementById('invoicesBody');
    if (!data?.content?.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد فواتير</td></tr>`;
        return;
    }
    tbody.innerHTML = data.content.map((inv, idx) => {
        const isDeleted = inv.deleted === true;
        const statusBadge = isDeleted
            ? `<span class="badge-deleted">ملغاة</span>`
            : `<span style="color:var(--success);font-weight:700;">نشطة</span>`;

        let actionButton = '';
        if (isDeleted) {
            actionButton = `
                <button class="btn-outline-sm" style="padding:0.2rem 0.5rem;font-size:0.7rem;color:var(--success);border-color:var(--success);" onclick="restoreInvoice(${inv.purchaseId})">
                    <i class="fas fa-undo"></i> استعادة
                </button>
                <button class="btn-permanent-delete" onclick="permanentDeleteInvoice(${inv.purchaseId})">
                    <i class="fas fa-trash-alt"></i> حذف نهائي
                </button>
            `;
        } else {
            actionButton = `
                <button class="btn-edit-sm" onclick="editInvoice(${inv.purchaseId})">
                    <i class="fas fa-edit"></i> تعديل
                </button>
                <button class="btn-danger-sm" onclick="cancelInvoice(${inv.purchaseId})">
                    <i class="fas fa-times"></i> إلغاء
                </button>
            `;
        }

        const actions = `
            <button class="btn-outline-sm" style="padding:0.2rem 0.5rem;font-size:0.7rem;" onclick="viewInvoice(${inv.purchaseId})">
                <i class="fas fa-eye"></i>
            </button>
            ${actionButton}
        `;
        const date = inv.purchaseDate ? new Date(inv.purchaseDate).toLocaleDateString('ar-EG') : '-';
        const createdBy = inv.createdByUsername || '-';
        return `<tr>
            <td>${idx + 1 + (currentPage * pageSize)}</td>
            <td>${date}</td>
            <td>${inv.supplier || '-'}</td>
            <td>${inv.supplierInvoiceNumber || '-'}</td>
            <td>${inv.totalAmount || 0}</td>
            <td>${createdBy}</td>
            <td>${statusBadge}</td>
            <td>${actions}</td>
        </tr>`;
    }).join('');
}

function resetSearch() {
    ['searchSupplier','searchInvoiceNumber','searchFromDate','searchToDate','searchCreatedBy'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('searchDeleted').value = '';
    searchInvoices(0);
}

/* ═══ View ═══ */
async function viewInvoice(id) {
    try {
        const data = await App.fetch(`/api/purchase-invoices/${id}`);
        document.getElementById('viewId').textContent = data.purchaseId;
        document.getElementById('viewDate').textContent = data.purchaseDate ? new Date(data.purchaseDate).toLocaleDateString('ar-EG') : '-';
        document.getElementById('viewSupplier').textContent = data.supplier || '-';
        document.getElementById('viewSupplierInvoice').textContent = data.supplierInvoiceNumber || '-';
        document.getElementById('viewStatus').textContent = data.deleted ? 'ملغاة' : 'نشطة';
        document.getElementById('viewCreatedBy').textContent = data.createdByUsername || '-';

        const tbody = document.getElementById('viewItemsBody');
        if (data.items && data.items.length > 0) {
            tbody.innerHTML = data.items.map((item, idx) => `
                <tr>
                    <td>${idx + 1}</td>
                    <td>${item.itemName || '-'}</td>
                    <td>${item.batchNumber || '-'}</td>
                    <td>${item.quantity || 0}</td>
                    <td>${item.unitPurchasePrice || 0}</td>
                    <td>${item.minSalePrice || 0}</td>
                    <td>${item.subtotal || 0}</td>
                </tr>
            `).join('');
        } else {
            tbody.innerHTML = `<tr><td colspan="7" class="empty-row">لا توجد أصناف</td></tr>`;
        }
        document.getElementById('viewTotal').textContent = `الإجمالي: ${data.totalAmount || 0} ج.م`;
        document.getElementById('viewModal').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل الفاتورة: ' + e.message);
    }
}

function closeViewModal() {
    document.getElementById('viewModal').classList.remove('active');
}

/* ═══ Cancel / Restore / Permanent Delete ═══ */
async function cancelInvoice(id) {
    const confirmed = await App.confirm({
        title: 'تأكيد الإلغاء',
        html: 'هل أنت متأكد من إلغاء هذه الفاتورة؟<br><br><span style="color:#bf616a;font-weight:700;">سيتم عكس جميع كمياتها من المخزون.</span>',
        confirmText: 'نعم، ألغِ',
        danger: true
    });
    if (!confirmed) return;
    try {
        await App.fetch(`/api/purchase-invoices/${id}`, { method: 'DELETE' });
        App.success('تم إلغاء الفاتورة وعكس كمياتها');
        searchInvoices(currentPage);
    } catch (e) { App.error('فشل الإلغاء: ' + e.message); }
}

async function restoreInvoice(id) {
    const confirmed = await App.confirm({
        title: 'تأكيد الاستعادة',
        html: 'هل أنت متأكد من استعادة هذه الفاتورة الملغاة؟',
        confirmText: 'نعم، استعد'
    });
    if (!confirmed) return;
    try {
        await App.fetch(`/api/purchase-invoices/${id}`, { method: 'PATCH' });
        App.success('تم استعادة الفاتورة');
        searchInvoices(currentPage);
    } catch (e) { App.error('فشل الاستعادة: ' + e.message); }
}

async function permanentDeleteInvoice(id) {
    const confirmed = await App.confirm({
        title: '⚠️ تحذير: حذف نهائي',
        html: `هل أنت متأكد من <b>حذف الفاتورة رقم ${id} نهائياً</b>؟<br><br><span style="color:red;">هذا الإجراء لا يمكن التراجع عنه!</span>`,
        confirmText: 'نعم، احذف نهائياً',
        danger: true
    });
    if (!confirmed) return;

    const { value: confirmText } = await Swal.fire({
        title: 'تأكيد نهائي',
        text: 'اكتب "حذف" في الخانة أدناه لتأكيد الحذف النهائي.',
        input: 'text',
        inputPlaceholder: 'اكتب حذف',
        showCancelButton: true,
        confirmButtonColor: '#c0392b',
        confirmButtonText: 'تأكيد الحذف',
        cancelButtonText: 'إلغاء',
        preConfirm: (value) => {
            if (value !== 'حذف') Swal.showValidationMessage('الرجاء كتابة "حذف" بالضبط');
        }
    });
    if (!confirmText) return;

    try {
        await App.fetch(`/api/purchase-invoices/${id}/permanent`, { method: 'DELETE' });
        App.success('🗑️ تم حذف الفاتورة نهائياً');
        searchInvoices(currentPage);
    } catch (e) { App.error('فشل الحذف النهائي: ' + e.message); }
}

/* ═══ Open New Invoice Modal ✨ إصلاح: todayLocal + lastPriceCache.clear ═══ */
function openNewInvoiceModal() {
    editingPurchaseId = null;
    document.getElementById('invoiceModalTitle').textContent = 'فاتورة شراء جديدة';

    lastPriceCache.clear();
    document.getElementById('purchaseDate').value = todayLocal();
    document.getElementById('supplier').value = '';
    document.getElementById('supplierInvoiceNumber').value = '';

    const tbody = document.getElementById('formItemsBody');
    tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد أصناف. ابحث عن صنف وأضفه.</td></tr>`;
    formRowCounter = 0;
    updateFormTotal();
    document.getElementById('formRowCount').textContent = '0';
    document.getElementById('invoiceModal').classList.add('active');
    document.getElementById('itemSearchInput').value = '';
    document.getElementById('itemSearchInput').focus();
}

/* ✨ إصلاح: lastPriceCache.clear عند التعديل */
async function editInvoice(id) {
    try {
        const data = await App.fetch(`/api/purchase-invoices/${id}`);
        if (data.deleted) { App.error('لا يمكن تعديل فاتورة ملغاة'); return; }

        editingPurchaseId = id;
        lastPriceCache.clear();
        document.getElementById('invoiceModalTitle').textContent = `تعديل فاتورة شراء رقم #${id}`;
        document.getElementById('purchaseDate').value = data.purchaseDate || '';
        document.getElementById('supplier').value = data.supplier || '';
        document.getElementById('supplierInvoiceNumber').value = data.supplierInvoiceNumber || '';

        const tbody = document.getElementById('formItemsBody');
        tbody.innerHTML = '';
        formRowCounter = 0;

        if (data.items && data.items.length > 0) {
            data.items.forEach(item => {
                addFormRow(
                    { itemId: item.itemId, itemName: item.itemName },
                    {
                        batchNumber: item.batchNumber,
                        quantity: item.quantity,
                        unitPurchasePrice: item.unitPurchasePrice,
                        minSalePrice: item.minSalePrice
                    },
                    { skipLastPriceFetch: true, skipAutoFocus: true }
                );
            });
        } else {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد أصناف.</td></tr>`;
        }

        updateFormTotal();
        document.getElementById('formRowCount').textContent = (data.items || []).length;
        document.getElementById('invoiceModal').classList.add('active');
    } catch (e) {
        App.error('فشل تحميل الفاتورة: ' + e.message);
    }
}

function closeInvoiceModal() {
    document.getElementById('invoiceModal').classList.remove('active');
    editingPurchaseId = null;
    document.getElementById('invoiceModalTitle').textContent = 'فاتورة شراء جديدة';
}

/* ═══ Search-lite للأصناف ═══ */
async function searchItemsLite(query) {
    if (itemSearchAbort) try { itemSearchAbort.abort(); } catch(_) {}
    itemSearchAbort = new AbortController();
    try {
        const results = await App.fetch(
            `/api/items/search-lite?query=${encodeURIComponent(query)}&limit=20`,
            { signal: itemSearchAbort.signal }
        );
        if (Array.isArray(results)) {
            results.forEach(item => {
                const lp = item.lastPurchasePrice ?? item.lastPrice;
                if (lp !== undefined && !lastPriceCache.has(item.itemId)) {
                    if (lp === null || isNaN(lp) || parseFloat(lp) <= 0) {
                        lastPriceCache.set(item.itemId, 'none');
                    } else {
                        lastPriceCache.set(item.itemId, { price: parseFloat(lp), date: item.lastPurchaseDate ?? null });
                    }
                }
            });
        }
        return results || [];
    } catch (e) {
        if (e.name === 'AbortError') return [];
        return [];
    }
}

function isItemInTable(itemId) {
    const rows = document.querySelectorAll('#formItemsBody tr[data-row-id]');
    for (let row of rows) {
        const input = row.querySelector('.item-name-input');
        if (input && parseInt(input.dataset.itemId) === itemId) return row;
    }
    return null;
}

const searchInput = document.getElementById('itemSearchInput');
const dropdown = document.getElementById('autocompleteDropdown');

function clearDropdown() {
    dropdown.classList.remove('show');
    dropdown.innerHTML = '';
    delete dropdown.dataset.query;
}

let latestQueryToken = 0;

searchInput.addEventListener('input', function() {
    const query = this.value.trim();
    const myToken = ++latestQueryToken;

    clearDropdown();

    if (query.length < 1) return;

    clearTimeout(itemSearchTimer);
    itemSearchTimer = setTimeout(async () => {
        const suggestions = await searchItemsLite(query);

        if (myToken !== latestQueryToken) return;
        if (searchInput.value.trim() !== query) return;

        if (suggestions.length === 0) {
            clearDropdown();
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
                const existingRow = isItemInTable(itemId);

                clearDropdown();
                searchInput.value = '';

                if (existingRow) {
                    showToast('هذا الصنف موجود بالفعل في الفاتورة!', 'error');
                    const qtyInput = existingRow.querySelector('.qty-input');
                    if (qtyInput) qtyInput.focus();
                    return;
                }

                addFormRow({ itemId: itemId, itemName: this.dataset.itemName });
                searchInput.focus();
            });
            dropdown.appendChild(div);
        });

        dropdown.dataset.query = query;
        dropdown.classList.add('show');
    }, 300);
});

searchInput.addEventListener('blur', function() {
    setTimeout(() => clearDropdown(), 200);
});

searchInput.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        clearDropdown();
        return;
    }
    if (e.key !== 'Enter') return;

    e.preventDefault();

    if (e.repeat) return;
    if (e.isComposing) return;

    const inputQuery = searchInput.value.trim();
    if (!inputQuery) return;

    const dropdownMatchesInput =
        dropdown.classList.contains('show') &&
        dropdown.dataset.query === inputQuery;

    if (dropdownMatchesInput) {
        const firstOption = dropdown.querySelector('.item-option');
        if (firstOption) {
            firstOption.click();
            return;
        }
    }

    addItemFromSearch();
});

let isAddingItem = false;

async function addItemFromSearch() {
    if (isAddingItem) return;
    isAddingItem = true;
    try {
        const input = document.getElementById('itemSearchInput');
        const query = input.value.trim();
        if (!query) { showToast('الرجاء كتابة اسم الصنف', 'error'); return; }

        const suggestions = await searchItemsLite(query);

        if (input.value.trim() !== query) return;

        if (suggestions.length === 0) {
            showToast('لم يتم العثور على صنف', 'error');
            return;
        }

        const item = suggestions[0];
        const existingRow = isItemInTable(item.itemId);
        if (existingRow) {
            showToast('هذا الصنف موجود بالفعل في الفاتورة!', 'error');
            input.value = '';
            clearDropdown();
            return;
        }

        addFormRow(item);
        input.value = '';
        clearDropdown();
        input.focus();
    } finally {
        isAddingItem = false;
    }
}

/* ═══ مساعدات + تمييز + تنبيه ═══ */
function focusAndSelect(el) {
    if (!el) return;
    el.focus();
    setTimeout(() => {
        try { el.select(); } catch (_) {
            try { el.setSelectionRange(0, el.value.length); } catch (_) {}
        }
    }, 0);
}

function updateNumHighlight(cell, input, warnTh, alertTh) {
    if (!cell || !input) return;
    const val = parseFloat(input.value);
    cell.classList.remove('warn', 'alert');
    if (isNaN(val)) return;
    if (val > alertTh) cell.classList.add('alert');
    else if (val > warnTh) cell.classList.add('warn');
}

function updatePriceHighlight(cell, input) {
    updateNumHighlight(cell, input, priceSettings.warn, priceSettings.alert);
}
function updateQtyHighlight(cell, input) {
    updateNumHighlight(cell, input, priceSettings.qtyWarn, priceSettings.qtyAlert);
}

function updateLastPriceHint(row) {
    const hint = row.querySelector('.last-price-hint');
    const itemInput = row.querySelector('.item-name-input');
    const purchaseInput = row.querySelector('.purchase-input');
    if (!hint || !itemInput || !purchaseInput) return;

    if (!priceSettings.showLastPrice) {
        hint.textContent = '';
        hint.className = 'last-price-hint';
        return;
    }

    const itemId = parseInt(itemInput.dataset.itemId);
    if (!itemId) { hint.textContent = ''; return; }

    const cached = lastPriceCache.get(itemId);
    if (cached === 'loading' || cached === undefined) {
        hint.textContent = '...';
        hint.className = 'last-price-hint loading';
        return;
    }
    if (cached === 'none') {
        hint.textContent = '🆕 أول شراء';
        hint.className = 'last-price-hint neutral';
        return;
    }

    const oldPrice = cached.price;
    const currentPrice = parseFloat(purchaseInput.value);
    const oldStr = oldPrice.toFixed(2);

    let text = `آخر: ${oldStr}`;
    let cls = 'neutral';

    if (!isNaN(currentPrice) && currentPrice > 0 && oldPrice > 0.01) {
        const pct = ((currentPrice - oldPrice) / oldPrice) * 100;
        const absPct = Math.abs(pct);
        const sign = pct > 0 ? '+' : '';

        if (absPct >= priceSettings.lastPriceAlertPct) {
            cls = 'alert';
            text = `🔴 ${sign}${pct.toFixed(0)}% (آخر: ${oldStr})`;
        } else if (absPct >= priceSettings.lastPriceWarnPct) {
            cls = 'warn';
            text = `⚠️ ${sign}${pct.toFixed(0)}% (آخر: ${oldStr})`;
        } else if (absPct >= 0.5) {
            text = `${sign}${pct.toFixed(0)}% (آخر: ${oldStr})`;
        }
    }

    hint.textContent = text;
    hint.className = `last-price-hint ${cls}`;
}

/* ═══ Settings ═══ */
function openPriceSettingsModal() {
    document.getElementById('priceWarnInput').value  = priceSettings.warn;
    document.getElementById('priceAlertInput').value = priceSettings.alert;
    document.getElementById('qtyWarnInput').value  = priceSettings.qtyWarn;
    document.getElementById('qtyAlertInput').value = priceSettings.qtyAlert;
    document.getElementById('lastPriceWarnPctInput').value  = priceSettings.lastPriceWarnPct;
    document.getElementById('lastPriceAlertPctInput').value = priceSettings.lastPriceAlertPct;
    document.getElementById('showLastPriceToggle').checked = priceSettings.showLastPrice;
    document.getElementById('priceSettingsModal').classList.add('active');
    setTimeout(() => document.getElementById('priceWarnInput').focus(), 100);
}

function closePriceSettingsModal() {
    document.getElementById('priceSettingsModal').classList.remove('active');
}

function refreshAllHighlights() {
    document.querySelectorAll('#formItemsBody .price-cell').forEach(cell => {
        const input = cell.querySelector('input');
        if (input) updatePriceHighlight(cell, input);
    });
    document.querySelectorAll('#formItemsBody .qty-cell').forEach(cell => {
        const input = cell.querySelector('input');
        if (input) updateQtyHighlight(cell, input);
    });
    document.querySelectorAll('#formItemsBody tr[data-row-id]').forEach(row => {
        updateLastPriceHint(row);
    });
}

function savePriceSettings() {
    const pw  = parseFloat(document.getElementById('priceWarnInput').value);
    const pa  = parseFloat(document.getElementById('priceAlertInput').value);
    const qw  = parseFloat(document.getElementById('qtyWarnInput').value);
    const qa  = parseFloat(document.getElementById('qtyAlertInput').value);
    const lpW = parseFloat(document.getElementById('lastPriceWarnPctInput').value);
    const lpA = parseFloat(document.getElementById('lastPriceAlertPctInput').value);
    const slp = document.getElementById('showLastPriceToggle').checked;

    if (isNaN(pw) || pw < 0) { showToast('حد تحذير السعر غير صالح', 'error'); return; }
    if (isNaN(pa) || pa < 0) { showToast('حد إنذار السعر غير صالح', 'error'); return; }
    if (pa <= pw) { showToast('إنذار السعر لازم أكبر من التحذير', 'error'); return; }
    if (isNaN(qw) || qw < 0) { showToast('حد تحذير الكمية غير صالح', 'error'); return; }
    if (isNaN(qa) || qa < 0) { showToast('حد إنذار الكمية غير صالح', 'error'); return; }
    if (qa <= qw) { showToast('إنذار الكمية لازم أكبر من التحذير', 'error'); return; }
    if (isNaN(lpW) || lpW < 1) { showToast('نسبة تحذير آخر سعر غير صالحة', 'error'); return; }
    if (isNaN(lpA) || lpA < 1) { showToast('نسبة إنذار آخر سعر غير صالحة', 'error'); return; }
    if (lpA <= lpW) { showToast('إنذار آخر سعر لازم أكبر من التحذير', 'error'); return; }

    priceSettings.warn  = pw;
    priceSettings.alert = pa;
    priceSettings.qtyWarn  = qw;
    priceSettings.qtyAlert = qa;
    priceSettings.lastPriceWarnPct  = lpW;
    priceSettings.lastPriceAlertPct = lpA;
    priceSettings.showLastPrice = slp;

    localStorage.setItem('priceWarnThreshold', pw);
    localStorage.setItem('priceAlertThreshold', pa);
    localStorage.setItem('qtyWarnThreshold', qw);
    localStorage.setItem('qtyAlertThreshold', qa);
    localStorage.setItem('lastPriceWarnPct', lpW);
    localStorage.setItem('lastPriceAlertPct', lpA);
    localStorage.setItem('showLastPrice', slp ? 'true' : 'false');

    refreshAllHighlights();
    showToast('✅ تم حفظ الإعدادات');
    closePriceSettingsModal();
}

function resetPriceSettings() {
    priceSettings.warn  = DEFAULT_PRICE_WARN_THRESHOLD;
    priceSettings.alert = DEFAULT_PRICE_ALERT_THRESHOLD;
    priceSettings.qtyWarn  = DEFAULT_QTY_WARN_THRESHOLD;
    priceSettings.qtyAlert = DEFAULT_QTY_ALERT_THRESHOLD;
    priceSettings.lastPriceWarnPct  = DEFAULT_LAST_PRICE_WARN_PCT;
    priceSettings.lastPriceAlertPct = DEFAULT_LAST_PRICE_ALERT_PCT;
    priceSettings.showLastPrice = true;

    ['priceWarnThreshold','priceAlertThreshold','qtyWarnThreshold','qtyAlertThreshold','lastPriceWarnPct','lastPriceAlertPct','showLastPrice'].forEach(k => localStorage.removeItem(k));

    document.getElementById('priceWarnInput').value  = priceSettings.warn;
    document.getElementById('priceAlertInput').value = priceSettings.alert;
    document.getElementById('qtyWarnInput').value  = priceSettings.qtyWarn;
    document.getElementById('qtyAlertInput').value = priceSettings.qtyAlert;
    document.getElementById('lastPriceWarnPctInput').value  = priceSettings.lastPriceWarnPct;
    document.getElementById('lastPriceAlertPctInput').value = priceSettings.lastPriceAlertPct;
    document.getElementById('showLastPriceToggle').checked = true;

    refreshAllHighlights();
    showToast('تم الرجوع للقيم الافتراضية');
}

async function applyUnifiedBatch() {
    const rows = document.querySelectorAll('#formItemsBody tr[data-row-id]');
    if (rows.length === 0) {
        showToast('لا توجد أصناف لتطبيق الدفعة عليها', 'warning');
        return;
    }

    const suggested = generateBatchNumber();
    const { value: batch, isConfirmed } = await Swal.fire({
        title: '📋 رقم دفعة موحد',
        html: rows.length === 1
            ? `سيتم تطبيق رقم الدفعة على <b>1</b> صنف.`
            : `سيتم تطبيق رقم الدفعة على <b>${rows.length}</b> صنف.<br>
               <small style="color:var(--text-muted);line-height:1.6;">
               ⚠️ سيتم إضافة لاحقة رقمية لكل صف (مثل -1، -2، -3) لضمان التفرد،<br>
               لأن النظام لا يسمح بأرقام دفعات مكررة.
               </small>`,
        input: 'text',
        inputValue: suggested,
        inputPlaceholder: 'NB-...',
        showCancelButton: true,
        confirmButtonText: 'تطبيق',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#88c0d0',
        didOpen: () => {
            const input = Swal.getInput();
            if (input) setTimeout(() => input.select(), 100);
        },
        preConfirm: (v) => {
            if (!v || !v.trim()) {
                Swal.showValidationMessage('الرجاء إدخال رقم دفعة');
                return false;
            }
            return v.trim();
        }
    });

    if (!isConfirmed) return;

    const base = batch;
    rows.forEach((row, idx) => {
        const inp = row.querySelector('.batch-input');
        if (inp) {
            inp.value = rows.length === 1 ? base : `${base}-${idx + 1}`;
        }
    });
    showToast(`✅ تم تطبيق "${base}" على ${rows.length} صنف${rows.length > 1 ? ' (مع لاحقات للتفرد)' : ''}`);
}

/* ═══ استيراد من فاتورة سابقة ═══ */
let importSearchTimer = null;

function openImportModal() {
    document.getElementById('importSearch').value = '';
    document.getElementById('importInvoiceModal').classList.add('active');
    loadImportInvoices('');
}

function closeImportModal() {
    document.getElementById('importInvoiceModal').classList.remove('active');
}

function debouncedLoadImportInvoices() {
    clearTimeout(importSearchTimer);
    importSearchTimer = setTimeout(() => {
        const q = document.getElementById('importSearch').value.trim();
        loadImportInvoices(q);
    }, 350);
}

async function loadImportInvoices(query) {
    const container = document.getElementById('importInvoiceList');
    container.innerHTML = '<div style="padding:1rem;text-align:center;color:var(--text-muted);">جاري التحميل...</div>';
    try {
        let url = `/api/purchase-invoices/search/summary?page=0&size=50&deleted=false`;
        if (query) url += `&supplier=${encodeURIComponent(query)}`;
        const data = await App.fetch(url);
        if (!data?.content?.length) {
            container.innerHTML = '<div style="padding:1rem;text-align:center;color:var(--text-muted);">لا توجد فواتير مطابقة</div>';
            return;
        }
        container.innerHTML = data.content.map(inv => `
            <div class="import-invoice-item" onclick="importInvoiceById(${inv.purchaseId})">
                <div>
                    <strong>#${inv.purchaseId}</strong> — ${inv.supplier || '-'}
                    <div style="font-size:0.75rem;color:var(--text-muted);margin-top:2px;">
                        ${inv.purchaseDate ? new Date(inv.purchaseDate).toLocaleDateString('ar-EG') : '-'}
                        • ${inv.totalAmount || 0} ج.م
                        ${inv.supplierInvoiceNumber ? '• رقم: ' + inv.supplierInvoiceNumber : ''}
                    </div>
                </div>
                <i class="fas fa-chevron-left"></i>
            </div>
        `).join('');
    } catch (e) {
        container.innerHTML = '<div style="padding:1rem;text-align:center;color:var(--danger);">فشل التحميل</div>';
    }
}

async function importInvoiceById(id) {
    try {
        const data = await App.fetch(`/api/purchase-invoices/${id}`);
        if (!data.items || data.items.length === 0) {
            showToast('الفاتورة لا تحتوي على أصناف', 'error');
            return;
        }

        const confirmed = await App.confirm({
            title: '📋 استيراد من فاتورة سابقة',
            html: `سيتم استيراد <b>${data.items.length}</b> صنف من الفاتورة #${id}.<br><br>
                   <small style="color:var(--text-muted);line-height:1.6;">
                   • سيتم نسخ الكميات والأسعار<br>
                   • سيتم توليد أرقام دفعات جديدة<br>
                   • الأصناف المكررة في الفاتورة الحالية ستُتجاهل
                   </small>`,
            confirmText: 'استورد الآن'
        });
        if (!confirmed) return;

        let addedCount = 0, dupCount = 0;
        data.items.forEach(item => {
            if (isItemInTable(item.itemId)) { dupCount++; return; }
            addFormRow(
                { itemId: item.itemId, itemName: item.itemName },
                {
                    quantity: item.quantity,
                    unitPurchasePrice: item.unitPurchasePrice,
                    minSalePrice: item.minSalePrice
                },
                { skipAutoFocus: true }
            );
            addedCount++;
        });

        closeImportModal();
        let msg = `✅ تم استيراد ${addedCount} صنف`;
        if (dupCount > 0) msg += ` (تجاهل ${dupCount} مكرر)`;
        showToast(msg);
    } catch (e) {
        App.error('فشل الاستيراد: ' + e.message);
    }
}

/* ═══ لصق من Excel ═══ */
function openPasteModal() {
    document.getElementById('pasteTextarea').value = '';
    document.getElementById('pasteModal').classList.add('active');
    setTimeout(() => document.getElementById('pasteTextarea').focus(), 100);
}

function closePasteModal() {
    document.getElementById('pasteModal').classList.remove('active');
}

function parsePastedText(text) {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) return [];
    const sep = lines[0].includes('\t') ? '\t'
              : lines[0].includes(',')  ? ','
              : /\s{2,}/;
    return lines.map(l => l.split(sep).map(c => c.trim()));
}

function isNumericCell(v) {
    if (!v) return false;
    const cleaned = v.replace(/[,\s]/g, '');
    return /^-?\d+(\.\d+)?$/.test(cleaned);
}

function isHeaderRow(cells) {
    const first = (cells[0] || '').toLowerCase();
    return first.includes('صنف') || first.includes('اسم') ||
           first.includes('item') || first.includes('name') ||
           first.includes('الكمية') || first.includes('qty');
}

async function applyPaste() {
    const text = document.getElementById('pasteTextarea').value.trim();
    if (!text) { showToast('الصق البيانات أولاً', 'error'); return; }

    const rows = parsePastedText(text);
    if (rows.length === 0) { showToast('لا توجد بيانات صالحة', 'error'); return; }

    if (isHeaderRow(rows[0])) rows.shift();
    if (rows.length === 0) { showToast('لا توجد صفوف بيانات', 'error'); return; }

    const allFirstNumeric = rows.every(r => isNumericCell(r[0]));
    if (allFirstNumeric) {
        await applyPasteFill(rows);
    } else {
        await applyPasteAdd(rows);
    }
}

async function applyPasteFill(rows) {
    const formRows = Array.from(document.querySelectorAll('#formItemsBody tr[data-row-id]'));
    if (formRows.length === 0) {
        showToast('لا توجد صفوف لتعبئتها. أضف الأصناف أولاً أو الصق أسماء الأصناف', 'error');
        return;
    }

    const confirmed = await App.confirm({
        title: 'تأكيد التعبئة',
        html: `سيتم تعبئة <b>${Math.min(rows.length, formRows.length)}</b> صف من البيانات الملصقة.<br><br>
               <small style="color:var(--text-muted);">سيتم استبدال الكميات والأسعار الحالية.</small>`,
        confirmText: 'نعم، عبّئ',
        danger: true
    });
    if (!confirmed) return;

    let filled = 0;
    const limit = Math.min(rows.length, formRows.length);
    for (let i = 0; i < limit; i++) {
        const nums = rows[i].map(c => parseFloat(c.replace(/[^\d.\-]/g, ''))).filter(n => !isNaN(n));
        const row = formRows[i];
        const qtyInput = row.querySelector('.qty-input');
        const purchaseInput = row.querySelector('.purchase-input');
        const minSaleInput = row.querySelector('.min-sale-input');

        // ✨ إصلاح: مسح الحقول اللي مش في اللصقة
        qtyInput.value = nums.length >= 1 ? nums[0] : '';
        purchaseInput.value = nums.length >= 2 ? nums[1] : '';
        minSaleInput.value = nums.length >= 3 ? nums[2] : '';

        qtyInput.dispatchEvent(new Event('input', { bubbles: true }));
        purchaseInput.dispatchEvent(new Event('input', { bubbles: true }));
        minSaleInput.dispatchEvent(new Event('input', { bubbles: true }));
        filled++;
    }

    closePasteModal();
    showToast(`✅ تم تعبئة ${filled} صف`);
}

async function applyPasteAdd(rows) {
    const itemsMap = await loadAllItemsMap();
    let addedCount = 0;
    let skipped = 0;
    const notFound = [];

    for (const cells of rows) {
        const name = cells[0];
        if (!name) continue;

        let match = findItemInMap(itemsMap, name);
        if (!match) {
            try {
                const results = await searchItemsLite(name);
                match = results.find(r => r.itemName.trim().toLowerCase() === name.trim().toLowerCase()) || results[0];
            } catch (_) {}
        }

        if (!match) {
            notFound.push(name);
            continue;
        }
        if (isItemInTable(match.itemId)) {
            skipped++;
            continue;
        }

        let batch = null;
        let numericStart = 1;
        if (cells[1] && !isNumericCell(cells[1])) {
            batch = cells[1];
            numericStart = 2;
        }

        const nums = cells.slice(numericStart)
            .map(c => parseFloat(c.replace(/[^\d.\-]/g, '')))
            .filter(n => !isNaN(n));

        const qty = nums.length >= 1 ? nums[0] : null;
        const purchase = nums.length >= 2 ? nums[1] : null;
        const minSale = nums.length >= 3 ? nums[2] : null;

        addFormRow(
            { itemId: match.itemId, itemName: match.itemName },
            {
                batchNumber: batch,
                quantity: qty,
                unitPurchasePrice: purchase,
                minSalePrice: minSale
            },
            { skipAutoFocus: true }
        );
        addedCount++;
    }

    closePasteModal();
    let msg = `✅ تم إضافة ${addedCount} صنف`;
    if (skipped > 0) msg += ` • ${skipped} مكرر`;
    if (notFound.length > 0) msg += ` • ${notFound.length} غير موجود`;
    showToast(msg);

    if (notFound.length > 0) {
        console.warn('أصناف غير موجودة:', notFound);
    }
}

/* ═══════════════════════════════════════════════════════════════
   addFormRow
   ═══════════════════════════════════════════════════════════════ */
function addFormRow(item, initialValues = {}, options = {}) {
    if (!item || !item.itemId) {
        showToast('❌ خطأ: بيانات الصنف غير مكتملة.', 'error');
        return;
    }
    formRowCounter++;
    const tbody = document.getElementById('formItemsBody');

    const emptyTd = tbody.querySelector('.empty-row');
    if (emptyTd) {
        const emptyTr = emptyTd.closest('tr');
        if (emptyTr) emptyTr.remove();
    }

    const tr = document.createElement('tr');
    tr.dataset.rowId = formRowCounter;

    const tdNum = document.createElement('td');
    tdNum.textContent = tbody.children.length + 1;
    tdNum.style.textAlign = 'center';

    const tdItem = document.createElement('td');
    const itemInput = document.createElement('input');
    itemInput.type = 'text';
    itemInput.value = item.itemName;
    itemInput.dataset.itemId = item.itemId;
    itemInput.readOnly = true;
    itemInput.style.background = 'var(--bg-hover)';
    itemInput.className = 'item-name-input';
    tdItem.appendChild(itemInput);

    const tdBatch = document.createElement('td');
    const batchWrap = document.createElement('div');
    batchWrap.className = 'batch-input-wrap';

    const batchInput = document.createElement('input');
    batchInput.type = 'text';
    batchInput.readOnly = false;
    batchInput.className = 'batch-input';
    batchInput.value = initialValues.batchNumber || generateBatchNumber();
    batchInput.placeholder = 'NB-...';

    const regenBtn = document.createElement('button');
    regenBtn.type = 'button';
    regenBtn.className = 'btn-regen';
    regenBtn.title = 'توليد رقم جديد';
    regenBtn.innerHTML = '<i class="fas fa-sync-alt"></i>';
    regenBtn.addEventListener('click', function() {
        batchInput.value = generateBatchNumber();
    });

    batchWrap.appendChild(batchInput);
    batchWrap.appendChild(regenBtn);
    tdBatch.appendChild(batchWrap);

    const tdQty = document.createElement('td');
    const qtyCell = document.createElement('div');
    qtyCell.className = 'qty-cell';
    const qtyInput = document.createElement('input');
    qtyInput.type = 'number';
    qtyInput.step = '0.01';
    qtyInput.min = '0.01';
    qtyInput.placeholder = '0.00';
    qtyInput.className = 'qty-input';
    qtyInput.value = initialValues.quantity || '';
    const qtyFlag = document.createElement('span');
    qtyFlag.className = 'qty-flag';
    qtyFlag.textContent = '!';
    qtyFlag.title = 'الكمية مرتفعة';
    qtyCell.appendChild(qtyInput);
    qtyCell.appendChild(qtyFlag);
    tdQty.appendChild(qtyCell);

    const tdPurchase = document.createElement('td');
    const purchaseCell = document.createElement('div');
    purchaseCell.className = 'price-cell';
    const purchaseInput = document.createElement('input');
    purchaseInput.type = 'number';
    purchaseInput.step = '0.01';
    purchaseInput.min = '0.01';
    purchaseInput.placeholder = '0.00';
    purchaseInput.className = 'purchase-input';
    purchaseInput.value = initialValues.unitPurchasePrice || '';
    const purchaseFlag = document.createElement('span');
    purchaseFlag.className = 'price-flag';
    purchaseFlag.textContent = '!';
    purchaseFlag.title = 'السعر مرتفع';
    purchaseCell.appendChild(purchaseInput);
    purchaseCell.appendChild(purchaseFlag);
    tdPurchase.appendChild(purchaseCell);

    const hint = document.createElement('div');
    hint.className = 'last-price-hint';
    hint.textContent = '';
    tdPurchase.appendChild(hint);

    const tdMinSale = document.createElement('td');
    const minSaleCell = document.createElement('div');
    minSaleCell.className = 'price-cell';
    const minSaleInput = document.createElement('input');
    minSaleInput.type = 'number';
    minSaleInput.step = '0.01';
    minSaleInput.min = '0.01';
    minSaleInput.placeholder = '0.00';
    minSaleInput.className = 'min-sale-input';
    minSaleInput.value = initialValues.minSalePrice || '';
    const minSaleFlag = document.createElement('span');
    minSaleFlag.className = 'price-flag';
    minSaleFlag.textContent = '!';
    minSaleFlag.title = 'السعر مرتفع';
    minSaleCell.appendChild(minSaleInput);
    minSaleCell.appendChild(minSaleFlag);
    tdMinSale.appendChild(minSaleCell);

    const tdTotal = document.createElement('td');
    tdTotal.className = 'form-row-total';
    tdTotal.textContent = '0.00';
    tdTotal.style.fontWeight = '700';

    const tdAction = document.createElement('td');
    const removeBtn = document.createElement('button');
    removeBtn.className = 'btn-remove-row';
    removeBtn.innerHTML = '<i class="fas fa-times"></i>';
    removeBtn.addEventListener('click', () => removeFormRow(tr));
    tdAction.appendChild(removeBtn);

    tr.appendChild(tdNum); tr.appendChild(tdItem); tr.appendChild(tdBatch);
    tr.appendChild(tdQty); tr.appendChild(tdPurchase); tr.appendChild(tdMinSale);
    tr.appendChild(tdTotal); tr.appendChild(tdAction);
    tbody.appendChild(tr);

    const refreshRow = () => {
        updateFormRowTotal(tr);
        updateQtyHighlight(qtyCell, qtyInput);
        updatePriceHighlight(purchaseCell, purchaseInput);
        updatePriceHighlight(minSaleCell, minSaleInput);
        updateLastPriceHint(tr);
    };
    [qtyInput, purchaseInput, minSaleInput].forEach(el => {
        el.addEventListener('input', refreshRow);
        el.addEventListener('change', refreshRow);
    });

    const itemId = parseInt(item.itemId);
    if (!options.skipLastPriceFetch) {
        if (lastPriceCache.has(itemId) && lastPriceCache.get(itemId) !== 'loading') {
            updateLastPriceHint(tr);
        } else if (options.lazyLastPrice) {
            hint.textContent = '';
            hint.className = 'last-price-hint';
            purchaseInput.addEventListener('focus', () => {
                if (!lastPriceCache.has(itemId) || lastPriceCache.get(itemId) === 'loading') {
                    updateLastPriceHint(tr);
                    getLastPrice(itemId).then(() => updateLastPriceHint(tr));
                } else {
                    updateLastPriceHint(tr);
                }
            }, { once: true });
        } else {
            updateLastPriceHint(tr);
            getLastPrice(itemId).then(() => updateLastPriceHint(tr));
        }
    }

    /* Enter navigation */
    qtyInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
            e.preventDefault();
            focusAndSelect(purchaseInput);
        }
    });
    purchaseInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
            e.preventDefault();
            focusAndSelect(minSaleInput);
        }
    });
    minSaleInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
            e.preventDefault();
            const nextRow = tr.nextElementSibling;
            if (nextRow && nextRow.matches('tr[data-row-id]')) {
                const nextQty = nextRow.querySelector('.qty-input');
                if (nextQty) { focusAndSelect(nextQty); return; }
            }
            searchInput.value = '';
            clearDropdown();
            searchInput.focus();
        }
    });
    batchInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.repeat && !e.isComposing) {
            e.preventDefault();
            focusAndSelect(qtyInput);
        }
    });

    renumberFormRows();
    refreshRow();
    document.getElementById('formRowCount').textContent =
        tbody.querySelectorAll('tr[data-row-id]').length;

    if (!initialValues.quantity && !options.skipAutoFocus) {
        qtyInput.focus();
    }
}

function removeFormRow(tr) {
    const tbody = document.getElementById('formItemsBody');
    tr.remove();
    if (tbody.children.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد أصناف. ابحث عن صنف وأضفه.</td></tr>`;
    }
    renumberFormRows();
    updateFormTotal();
    document.getElementById('formRowCount').textContent =
        tbody.querySelectorAll('tr[data-row-id]').length;
}

function renumberFormRows() {
    const rows = document.querySelectorAll('#formItemsBody tr[data-row-id]');
    rows.forEach((row, index) => {
        const td = row.querySelector('td:first-child');
        if (td) td.textContent = index + 1;
    });
}

function updateFormRowTotal(tr) {
    const qtyInput = tr.querySelector('.qty-input');
    const purchaseInput = tr.querySelector('.purchase-input');
    const totalTd = tr.querySelector('.form-row-total');
    const qty = parseFloat(qtyInput.value) || 0;
    const price = parseFloat(purchaseInput.value) || 0;
    totalTd.textContent = (qty * price).toFixed(2);
    updateFormTotal();
}

function updateFormTotal() {
    const totals = document.querySelectorAll('#formItemsBody .form-row-total');
    let sum = 0;
    totals.forEach(td => { sum += parseFloat(td.textContent) || 0; });
    document.getElementById('formTotalAmount').textContent = sum.toFixed(2);
}

async function addAllItems() {
    try {
        const data = await App.fetch('/api/items/search?size=1000&isActive=true');
        if (!data?.content?.length) { showToast('لا توجد أصناف نشطة', 'error'); return; }
        let addedCount = 0;
        data.content.forEach(item => {
            if (!isItemInTable(item.itemId)) {
                addFormRow(item, {}, { lazyLastPrice: true, skipAutoFocus: true });
                addedCount++;
            }
        });
        if (addedCount === 0) showToast('جميع الأصناف موجودة بالفعل', 'warning');
        else showToast(`تم إضافة ${addedCount} صنف جديد`);
    } catch (e) { App.error('فشل تحميل الأصناف: ' + e.message); }
}

/* ═══ إضافة الأصناف المنتهية (API أولاً، fallback محلي) ═══ */
async function addOutOfStockItems() {
    try {
        showToast('جاري تحميل الأصناف المنتهية...', 'info');

        let items = [];
        try {
            const raw = await App.fetch('/api/items/out-of-stock');
            items = extractItemsArray(raw).map(normalizeItem).filter(it => it && it.itemId && it.itemName);
        } catch (e) {
            console.warn('out-of-stock endpoint فشل — fallback محلي:', e);
        }

        if (items.length === 0) {
            items = await filterItemsByStockClientSide('out');
        }

        await addItemsFromList(items, 'الأصناف المنتهية');
    } catch (e) {
        App.error('فشل تحميل الأصناف المنتهية: ' + e.message);
    }
}

/* ═══ إضافة الأصناف على وشك النفاد (API أولاً، fallback محلي) ═══ */
async function addLowStockItems() {
    try {
        showToast('جاري تحميل الأصناف على وشك النفاد...', 'info');

        let items = [];
        try {
            const raw = await App.fetch('/api/items/low-stock');
            items = extractItemsArray(raw).map(normalizeItem).filter(it => it && it.itemId && it.itemName);
        } catch (e) {
            console.warn('low-stock endpoint فشل — fallback محلي:', e);
        }

        if (items.length === 0) {
            items = await filterItemsByStockClientSide('low');
        }

        await addItemsFromList(items, 'الأصناف على وشك النفاد');
    } catch (e) {
        App.error('فشل تحميل الأصناف على وشك النفاد: ' + e.message);
    }
}

/* ═══ addItemsFromList — يعالج أي شكل رد ═══ */
async function addItemsFromList(items, listName) {
    items = extractItemsArray(items)
        .map(normalizeItem)
        .filter(it => it && it.itemId && it.itemName);

    if (items.length === 0) {
        showToast(`لا توجد ${listName} حالياً`, 'warning');
        return;
    }

    const toAdd = items.filter(it => !isItemInTable(it.itemId));
    const skipped = items.length - toAdd.length;

    if (toAdd.length === 0) {
        showToast(`جميع ${listName} موجودة بالفعل في الفاتورة`, 'warning');
        return;
    }

    const confirmHtml = `
        سيتم إضافة <b>${toAdd.length}</b> صنف إلى الفاتورة.
        ${skipped > 0 ? `<br><small style="color:var(--text-muted);">(${skipped} صنف موجود بالفعل — سيتم تجاهله)</small>` : ''}
        <br><br>
        <small style="color:var(--text-muted);line-height:1.6;">
        • سيتم إضافة الصنف بدون كميات أو أسعار<br>
        • تقدر تعدّل كل صنف بعد كده عادي
        </small>
    `;

    const confirmed = await App.confirm({
        title: `📋 إضافة ${listName}`,
        html: confirmHtml,
        confirmText: 'نعم، أضف'
    });

    if (!confirmed) return;

    toAdd.forEach(item => {
        addFormRow(
            { itemId: item.itemId, itemName: item.itemName },
            {},
            { lazyLastPrice: true, skipAutoFocus: true }
        );
    });

    showToast(`✅ تم إضافة ${toAdd.length} صنف${skipped > 0 ? ` • تجاهل ${skipped} مكرر` : ''}`);
}

function clearFormRows() {
    const tbody = document.getElementById('formItemsBody');
    const itemRows = tbody.querySelectorAll('tr[data-row-id]');
    if (itemRows.length === 0) {
        showToast('لا توجد أصناف لمسحها', 'warning');
        return;
    }
    App.confirm({
        title: 'تأكيد المسح',
        text: 'هل أنت متأكد من مسح جميع الأصناف من الفاتورة؟',
        confirmText: 'نعم، امسح',
        danger: true
    }).then(ok => {
        if (ok) {
            tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد أصناف. ابحث عن صنف وأضفه.</td></tr>`;
            formRowCounter = 0;
            updateFormTotal();
            document.getElementById('formRowCount').textContent = '0';
            showToast('تم مسح جميع الأصناف');
        }
    });
}

function getFormRowsData() {
    const tbody = document.getElementById('formItemsBody');
    const rows = tbody.querySelectorAll('tr[data-row-id]');
    const items = [];
    const errors = [];
    let firstErrorRowEl = null;

    rows.forEach((row, index) => {
        const rowNum = index + 1;
        const itemInput = row.querySelector('.item-name-input');
        const batchInput = row.querySelector('.batch-input');
        const qtyInput = row.querySelector('.qty-input');
        const purchaseInput = row.querySelector('.purchase-input');
        const minSaleInput = row.querySelector('.min-sale-input');

        let rowHasError = false;

        if (!itemInput) { errors.push(`❌ السطر ${rowNum}: حقل اسم الصنف مفقود.`); rowHasError = true; }
        else {
            const itemId = itemInput.dataset.itemId;
            if (!itemId) { errors.push(`❌ السطر ${rowNum}: معرف الصنف تالف.`); rowHasError = true; }
        }

        const batchNumber = batchInput?.value?.trim() || '';
        const quantity = parseFloat(qtyInput?.value);
        const unitPurchasePrice = parseFloat(purchaseInput?.value);
        const minSalePrice = parseFloat(minSaleInput?.value);

        if (!batchNumber) { errors.push(`⚠️ السطر ${rowNum}: رقم الدفعة مطلوب.`); rowHasError = true; }
        if (isNaN(quantity) || quantity <= 0) { errors.push(`⚠️ السطر ${rowNum}: الكمية يجب أن تكون أكبر من صفر.`); rowHasError = true; }
        if (isNaN(unitPurchasePrice) || unitPurchasePrice <= 0) { errors.push(`⚠️ السطر ${rowNum}: سعر الشراء يجب أن يكون أكبر من صفر.`); rowHasError = true; }
        if (isNaN(minSalePrice) || minSalePrice <= 0) { errors.push(`⚠️ السطر ${rowNum}: أقل سعر بيع يجب أن يكون أكبر من صفر.`); rowHasError = true; }
        if (!isNaN(unitPurchasePrice) && !isNaN(minSalePrice) && unitPurchasePrice > 0 && minSalePrice > 0) {
            if (minSalePrice < unitPurchasePrice) {
                errors.push(`❌ السطر ${rowNum}: أقل سعر بيع لا يمكن أن يكون أقل من سعر الشراء.`);
                rowHasError = true;
            }
        }

        if (rowHasError && !firstErrorRowEl) {
            firstErrorRowEl = row;
        }

        if (!rowHasError) {
            items.push({
                itemId: parseInt(itemInput.dataset.itemId),
                batchNumber, quantity,
                unitPurchasePrice, minSalePrice
            });
        }
    });

    if (errors.length > 0) return { success: false, errors, items: null, firstErrorRowEl };
    return { success: true, errors: [], items, firstErrorRowEl: null };
}

/* ═══════════════════════════════════════════════════════════════
   ✅ saveModalInvoice — مع حماية من الإرسال المزدوج
   ═══════════════════════════════════════════════════════════════ */
async function saveModalInvoice() {
    if (isSavingInvoice) return;
    isSavingInvoice = true;

    const saveBtn = document.querySelector('[onclick*="saveModalInvoice"]');
    const originalBtnHtml = saveBtn ? saveBtn.innerHTML : null;
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جارٍ الحفظ...';
    }

    try {
        const supplier = document.getElementById('supplier').value.trim();
        const purchaseDate = document.getElementById('purchaseDate').value;
        const supplierInvoiceNumber = document.getElementById('supplierInvoiceNumber').value.trim();

        if (!supplier) { App.error('الرجاء إدخال اسم المورد.'); return; }
        if (!purchaseDate) { App.error('الرجاء اختيار تاريخ الفاتورة.'); return; }

        const result = getFormRowsData();
        if (!result.success) {
            await Swal.fire({
                icon: 'error',
                title: '⚠️ توجد أخطاء في بيانات الأصناف',
                html: `<div style="text-align:right;font-size:0.95rem;direction:rtl;max-height:300px;overflow-y:auto;">${result.errors.map(e => '• ' + e).join('<br>')}</div>`,
                confirmButtonText: 'حسناً، سأصلحها',
                confirmButtonColor: '#bf616a'
            });

            if (result.firstErrorRowEl) {
                result.firstErrorRowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                result.firstErrorRowEl.classList.add('row-error-highlight');
                setTimeout(() => result.firstErrorRowEl.classList.remove('row-error-highlight'), 2600);
                const firstInput = result.firstErrorRowEl.querySelector('input:not([readonly])');
                if (firstInput) setTimeout(() => firstInput.focus(), 400);
            }
            return;
        }

        if (!result.items || result.items.length === 0) {
            App.error('الرجاء إضافة صنف واحد على الأقل.'); return;
        }

        const payload = {
            purchaseDate, supplier,
            supplierInvoiceNumber: supplierInvoiceNumber || null,
            items: result.items
        };

        const wasEditing = !!editingPurchaseId;
        const savedId = editingPurchaseId;
        const targetPage = wasEditing ? currentPage : 0;

        try {
            const url = wasEditing
                ? `/api/purchase-invoices/update/${savedId}`
                : '/api/purchase-invoices/create';
            const method = wasEditing ? 'PUT' : 'POST';

            const response = await App.fetch(url, { method, body: JSON.stringify(payload) });
            App.success(wasEditing
                ? `✅ تم تعديل الفاتورة رقم ${response.purchaseId}`
                : `✅ تم حفظ الفاتورة رقم ${response.purchaseId}`);
            closeInvoiceModal();
            searchInvoices(targetPage);
        } catch (e) {
            const msg = e?.message || 'خطأ غير معروف';

            if (msg.includes('مستخدمة في فاتورة صرف نشطة')
                || msg.includes('مستخدمة في صرفيات')) {
                await Swal.fire({
                    icon: 'warning',
                    title: '⚠️ لا يمكن تعديل الفاتورة',
                    html: `
                        <div style="text-align:right;direction:rtl;font-size:0.95rem;line-height:1.8;">
                            ${escapeHtmlLocal(msg)}
                            <hr style="margin:1rem 0;border-color:var(--border);">
                            <div style="color:var(--text-muted);font-size:0.85rem;text-align:right;">
                                <b>الحل:</b>
                                <ol style="margin:0.5rem 0 0 1rem;padding:0;">
                                    <li>افتح صفحة <b>الصادر</b></li>
                                    <li>ابحث عن فاتورة الصرف <b>النشطة</b> للدفعة المذكورة</li>
                                    <li>ألغِها (زر الإلغاء)</li>
                                    <li>ارجع هنا وأعد التعديل</li>
                                </ol>
                            </div>
                        </div>
                    `,
                    confirmButtonText: 'فهمت',
                    confirmButtonColor: '#d97706'
                });
            } else {
                App.error('فشل الحفظ: ' + msg);
            }
        }
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            if (originalBtnHtml !== null) saveBtn.innerHTML = originalBtnHtml;
        }
        isSavingInvoice = false;
    }
}

/* ═══ Init ═══ */
searchInvoices(0);

document.getElementById('invoiceModal').addEventListener('click', function(e) {
    if (e.target === this) closeInvoiceModal();
});
document.getElementById('viewModal').addEventListener('click', function(e) {
    if (e.target === this) closeViewModal();
});
document.getElementById('priceSettingsModal').addEventListener('click', function(e) {
    if (e.target === this) closePriceSettingsModal();
});
document.getElementById('importInvoiceModal').addEventListener('click', function(e) {
    if (e.target === this) closeImportModal();
});
document.getElementById('pasteModal').addEventListener('click', function(e) {
    if (e.target === this) closePasteModal();
});

/* Enter navigation في الإعدادات */
['priceWarnInput','priceAlertInput','qtyWarnInput','qtyAlertInput','lastPriceWarnPctInput'].forEach((id, idx, arr) => {
    document.getElementById(id).addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.repeat) {
            e.preventDefault();
            const next = arr[idx + 1];
            if (next) document.getElementById(next).focus();
            else savePriceSettings();
        }
    });
});
document.getElementById('lastPriceAlertPctInput').addEventListener('keydown', function(e) {
    if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); savePriceSettings(); }
});

/* Ctrl+V سريع في المودال الرئيسي */
document.getElementById('invoiceModal').addEventListener('paste', function(e) {
    const active = document.activeElement;
    if (active && active.id !== 'pasteTextarea') {
        const text = (e.clipboardData || window.clipboardData).getData('text');
        if (text && text.includes('\n') && text.split('\n').length >= 2) {
            e.preventDefault();
            document.getElementById('pasteTextarea').value = text;
            document.getElementById('pasteModal').classList.add('active');
        }
    }
});