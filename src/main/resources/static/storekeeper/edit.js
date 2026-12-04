/* ═══ Helpers ═══ */
const escapeHtml = App.escapeHtml;

/* ═══ Tabs ═══ */
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = {
    items: document.getElementById('tab-items'),
    equipment: document.getElementById('tab-equipment'),
    categories: document.getElementById('tab-categories'),
    types: document.getElementById('tab-types'),
    units: document.getElementById('tab-units')
};
const loadedTabs = { items: true, equipment: false };

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        const tab = btn.dataset.tab;
        Object.keys(tabContents).forEach(key => {
            tabContents[key].classList.toggle('active', key === tab);
        });
        if (tab === 'equipment' && !loadedTabs.equipment) {
            loadEquipment(0);
            loadedTabs.equipment = true;
        }
        if (tab === 'categories') loadCategories();
        if (tab === 'types') loadTypes();
        if (tab === 'units') loadUnitTypes();
    });
});

/* ═══ State ═══ */
let allCategories = [], allTypes = [], allUnitTypes = [];
let equipPage = 0, equipSize = 10;
let categoriesData = [], typesData = [], unitTypesData = [];

/* ═══ Load Select Data ═══ */
async function loadSelectData() {
    try {
        const [cats, typs, units] = await Promise.all([
            App.fetch('/api/categories').catch(() => []),
            App.fetch('/api/types').catch(() => []),
            App.fetch('/api/unit-types').catch(() => [])
        ]);
        allCategories = cats || [];
        allTypes = typs || [];
        allUnitTypes = units || [];
        populateSelects();
        loadCategories();
        loadTypes();
        loadUnitTypes();
    } catch (e) {
        App.error('فشل تحميل البيانات الأساسية');
    }
}

function populateSelects() {
    const catSel = document.getElementById('categoryId');
    catSel.innerHTML = '';
    allCategories.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.categoryId;
        opt.textContent = c.categoryName;
        catSel.appendChild(opt);
    });

    const typeSel = document.getElementById('typeId');
    typeSel.innerHTML = '<option value="">---</option>';
    allTypes.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t.typeId;
        opt.textContent = t.typeName;
        typeSel.appendChild(opt);
    });

    const unitSel = document.getElementById('unitTypeId');
    unitSel.innerHTML = '';
    allUnitTypes.forEach(u => {
        const opt = document.createElement('option');
        opt.value = u.unitTypeId;
        opt.textContent = u.unitName;
        unitSel.appendChild(opt);
    });
}

/* ═══════════════════════════════════════════════════════════════
   ✅ الأصناف — بدون pagination (بنجيب الكل مرة واحدة)
   ✨ إصلاح: size=2000 بدل 10000
   ═══════════════════════════════════════════════════════════════ */
async function loadItems(page = 0) {
    const name = document.getElementById('itemSearchName').value;
    const cat = document.getElementById('itemSearchCategory').value;
    const type = document.getElementById('itemSearchType').value;
    const status = document.getElementById('itemSearchStatus').value;

    let url = `/api/items/search?page=0&size=2000`
            + `&name=${encodeURIComponent(name)}`
            + `&category=${encodeURIComponent(cat)}`
            + `&type=${encodeURIComponent(type)}`;
    if (status === 'true') url += `&isActive=true`;
    else if (status === 'false') url += `&isActive=false`;

    try {
        const data = await App.fetch(url);
        renderItems(data);
    } catch (e) {
        App.error('فشل تحميل الأصناف');
        document.getElementById('itemsTableBody').innerHTML =
            `<tr><td colspan="8" class="empty-row">فشل التحميل</td></tr>`;
    }
}

function renderItems(data) {
    const tbody = document.getElementById('itemsTableBody');
    if (!data?.content?.length) {
        tbody.innerHTML = `<tr><td colspan="8" class="empty-row">لا توجد أصناف</td></tr>`;
        return;
    }
    tbody.innerHTML = data.content.map((item, idx) => {
        const badge = item.isActive
            ? `<span class="badge active">نشط</span>`
            : `<span class="badge inactive">موقف</span>`;
        let actions = `<button class="btn-edit-sm" onclick="openEditItemModal(${item.itemId})"><i class="fas fa-edit"></i></button>`;
        if (item.isActive) {
            actions += ` <button class="btn-danger-sm" onclick="deactivateItem(${item.itemId})"><i class="fas fa-stop"></i> إيقاف</button>`;
        } else {
            actions += ` <button class="btn-success-sm" onclick="reactivateItem(${item.itemId})"><i class="fas fa-undo"></i> إعادة تنشيط</button>`;
            actions += ` <button class="btn-danger-permanent" onclick="permanentDeleteItem(${item.itemId})"><i class="fas fa-trash-alt"></i> مسح نهائي</button>`;
        }
        return `<tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(item.itemName)}</td>
            <td>${escapeHtml(item.categoryName) || '-'}</td>
            <td>${escapeHtml(item.typeName) || '-'}</td>
            <td>${escapeHtml(item.unitTypeName) || '-'}</td>
            <td>${badge}</td>
            <td>${escapeHtml(item.createdByUsername) || '-'}</td>
            <td>${actions}</td>
        </tr>`;
    }).join('');
}

function openItemModal(title, data = null) {
    document.getElementById('itemModalTitle').textContent = title;
    document.getElementById('itemId').value = data?.itemId || '';
    document.getElementById('itemName').value = data?.itemName || '';
    document.getElementById('categoryId').value = data?.categoryId || (allCategories.length ? allCategories[0].categoryId : '');
    document.getElementById('typeId').value = data?.typeId || '';
    document.getElementById('unitTypeId').value = data?.unitTypeId || (allUnitTypes.length ? allUnitTypes[0].unitTypeId : '');
    document.getElementById('shelfLifeValue').value = data?.shelfLifeValue || '';
    document.getElementById('shelfLifeUnit').value = data?.shelfLifeUnit || 'MONTHS';
    document.getElementById('reorderLevel').value = data?.reorderLevel || '';
    document.getElementById('itemModal').classList.add('active');
}

function closeItemModal() {
    document.getElementById('itemModal').classList.remove('active');
    document.getElementById('itemForm').reset();
    document.getElementById('itemId').value = '';
}

function openAddItemModal() { openItemModal('إضافة صنف جديد'); }

async function openEditItemModal(id) {
    try {
        const item = await App.fetch(`/api/items/${id}`);
        openItemModal('تعديل الصنف', {
            itemId: item.itemId, itemName: item.itemName,
            categoryId: item.categoryId, typeId: item.typeId,
            unitTypeId: item.unitTypeId, shelfLifeValue: item.shelfLifeValue,
            shelfLifeUnit: item.shelfLifeUnit, reorderLevel: item.reorderLevel
        });
    } catch (e) {
        App.error('فشل تحميل الصنف: ' + e.message);
    }
}

async function saveItem(e) {
    e.preventDefault();
    const id = document.getElementById('itemId').value;
    const payload = {
        itemName: document.getElementById('itemName').value.trim(),
        categoryId: parseInt(document.getElementById('categoryId').value),
        typeId: document.getElementById('typeId').value ? parseInt(document.getElementById('typeId').value) : null,
        unitTypeId: parseInt(document.getElementById('unitTypeId').value),
        shelfLifeValue: parseInt(document.getElementById('shelfLifeValue').value),
        shelfLifeUnit: document.getElementById('shelfLifeUnit').value,
        reorderLevel: parseFloat(document.getElementById('reorderLevel').value) || null
    };

    if (!payload.itemName) { App.error('الرجاء إدخال اسم الصنف'); return; }
    if (isNaN(payload.categoryId) || payload.categoryId <= 0) { App.error('الرجاء اختيار الفئة'); return; }
    if (isNaN(payload.unitTypeId) || payload.unitTypeId <= 0) { App.error('الرجاء اختيار وحدة القياس'); return; }
    if (isNaN(payload.shelfLifeValue) || payload.shelfLifeValue <= 0) { App.error('الرجاء إدخال مدة صلاحية صحيحة'); return; }

    try {
        if (id) {
            await App.fetch(`/api/items/update/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            App.success('تم تحديث الصنف بنجاح');
        } else {
            await App.fetch('/api/items/create', { method: 'POST', body: JSON.stringify(payload) });
            App.success('تم إضافة الصنف بنجاح');
        }
        closeItemModal();
        loadItems(0);
    } catch (e) {
        App.error('فشل الحفظ: ' + e.message);
    }
}

async function deactivateItem(id) {
    const ok = await App.confirm({
        title: 'تأكيد الإيقاف',
        text: 'هل أنت متأكد من إيقاف هذا الصنف؟ (لا يمكن إيقافه إذا كان له رصيد في المخزن)',
        confirmText: 'نعم، أوقف',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/items/deactivate/${id}`, { method: 'PATCH' });
        App.success('تم إيقاف الصنف بنجاح');
        loadItems(0);
    } catch (e) { App.error('فشل الإيقاف: ' + e.message); }
}

async function reactivateItem(id) {
    const ok = await App.confirm({
        title: 'تأكيد إعادة التنشيط',
        text: 'هل أنت متأكد من إعادة تنشيط هذا الصنف؟',
        confirmText: 'نعم، أعد التنشيط'
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/items/reactivate/${id}`, { method: 'PATCH' });
        App.success('تم إعادة تنشيط الصنف بنجاح');
        loadItems(0);
    } catch (e) { App.error('فشل إعادة التنشيط: ' + e.message); }
}

async function permanentDeleteItem(id) {
    const ok = await App.confirm({
        title: '⚠️ تحذير! حذف نهائي',
        text: 'هل أنت متأكد من حذف هذا الصنف نهائياً؟ لا يمكن التراجع.',
        confirmText: 'نعم، احذف نهائياً',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/items/permanent/${id}`, { method: 'DELETE' });
        App.success('تم حذف الصنف نهائياً');
        loadItems(0);
    } catch (e) { App.error('فشل الحذف النهائي: ' + e.message); }
}

/* ═══ Equipment (بالـ pagination) ═══ */
async function loadEquipment(page = 0) {
    equipPage = page;
    const name = document.getElementById('equipSearchName').value;
    const type = document.getElementById('equipSearchType').value;
    const serial = document.getElementById('equipSearchSerial').value;
    const status = document.getElementById('equipSearchStatus').value;
    let url = `/api/equipments/search?page=${page}&size=${equipSize}&name=${encodeURIComponent(name)}&type=${encodeURIComponent(type)}&serialNumber=${encodeURIComponent(serial)}`;
    if (status) url += `&status=${status}`;
    try {
        const data = await App.fetch(url);
        renderEquipment(data);
        renderPagination('equipmentPagination', data.number, data.totalPages, p => loadEquipment(p));
    } catch (e) {
        App.error('فشل تحميل الأجهزة');
        document.getElementById('equipmentTableBody').innerHTML =
            `<tr><td colspan="9" class="empty-row">فشل التحميل</td></tr>`;
        document.getElementById('equipmentPagination').innerHTML = '';
    }
}

function renderEquipment(data) {
    const tbody = document.getElementById('equipmentTableBody');
    if (!data?.content?.length) {
        tbody.innerHTML = `<tr><td colspan="9" class="empty-row">لا توجد أجهزة</td></tr>`;
        return;
    }
    tbody.innerHTML = data.content.map((item, idx) => {
        let statusBadge = '';
        switch (item.status) {
            case 'Working': statusBadge = `<span class="badge working">يعمل</span>`; break;
            case 'Under_Maintenance': statusBadge = `<span class="badge maintenance">تحت الصيانة</span>`; break;
            case 'Out_of_Service': statusBadge = `<span class="badge out-of-service">متوقف</span>`; break;
            default: statusBadge = `<span class="badge">${escapeHtml(item.status) || '-'}</span>`;
        }
        const purchaseDate = item.purchaseDate ? new Date(item.purchaseDate).toLocaleDateString('ar-EG') : '-';
        const warrantyExpiry = item.warrantyExpiry ? new Date(item.warrantyExpiry).toLocaleDateString('ar-EG') : '-';
        let actions = `<button class="btn-edit-sm" onclick="openEditEquipmentModal(${item.equipmentId})"><i class="fas fa-edit"></i></button>`;
        if (item.status !== 'Out_of_Service') {
            actions += ` <button class="btn-danger-sm" onclick="deactivateEquipment(${item.equipmentId})"><i class="fas fa-stop"></i> إيقاف</button>`;
        } else {
            actions += ` <button class="btn-success-sm" onclick="reactivateEquipment(${item.equipmentId})"><i class="fas fa-undo"></i> تنشيط</button>`;
        }
        return `<tr>
            <td>${idx + 1 + (equipPage * equipSize)}</td>
            <td>${escapeHtml(item.equipmentName) || '-'}</td>
            <td>${escapeHtml(item.equipmentType) || '-'}</td>
            <td>${escapeHtml(item.serialNumber) || '-'}</td>
            <td>${statusBadge}</td>
            <td>${item.pricePerMinute || 0}</td>
            <td>${purchaseDate}</td>
            <td>${warrantyExpiry}</td>
            <td>${actions}</td>
        </tr>`;
    }).join('');
}

function openEquipmentModal(title, data = null) {
    document.getElementById('equipmentModalTitle').textContent = title;
    document.getElementById('equipmentId').value = data?.equipmentId || '';
    document.getElementById('equipName').value = data?.equipmentName || '';
    document.getElementById('equipType').value = data?.equipmentType || '';
    document.getElementById('equipSerial').value = data?.serialNumber || '';
    document.getElementById('equipPrice').value = data?.pricePerMinute || '';
    document.getElementById('equipPurchaseDate').value = data?.purchaseDate || '';
    document.getElementById('equipWarrantyExpiry').value = data?.warrantyExpiry || '';
    document.getElementById('equipStatus').value = data?.status || 'Working';
    document.getElementById('equipmentModal').classList.add('active');
}

function closeEquipmentModal() {
    document.getElementById('equipmentModal').classList.remove('active');
    document.getElementById('equipmentForm').reset();
    document.getElementById('equipmentId').value = '';
}

function openAddEquipmentModal() { openEquipmentModal('إضافة جهاز جديد'); }

async function openEditEquipmentModal(id) {
    try {
        const item = await App.fetch(`/api/equipments/${id}`);
        openEquipmentModal('تعديل الجهاز', {
            equipmentId: item.equipmentId, equipmentName: item.equipmentName,
            equipmentType: item.equipmentType, serialNumber: item.serialNumber,
            pricePerMinute: item.pricePerMinute, purchaseDate: item.purchaseDate,
            warrantyExpiry: item.warrantyExpiry, status: item.status
        });
    } catch (e) { App.error('فشل تحميل الجهاز: ' + e.message); }
}

async function deactivateEquipment(id) {
    const ok = await App.confirm({
        title: 'تأكيد الإيقاف',
        text: 'هل أنت متأكد من إيقاف هذا الجهاز؟',
        confirmText: 'نعم، أوقف',
        danger: true
    });
    if (!ok) return;
    try {
        const equip = await App.fetch(`/api/equipments/${id}`);
        await App.fetch(`/api/equipments/update/${id}`, {
            method: 'PUT',
            body: JSON.stringify({
                equipmentName: equip.equipmentName,
                equipmentType: equip.equipmentType,
                serialNumber: equip.serialNumber,
                pricePerMinute: equip.pricePerMinute,
                purchaseDate: equip.purchaseDate,
                warrantyExpiry: equip.warrantyExpiry,
                status: 'Out_of_Service'
            })
        });
        App.success('تم إيقاف الجهاز بنجاح');
        loadEquipment(equipPage);
    } catch (e) { App.error('فشل الإيقاف: ' + e.message); }
}

async function reactivateEquipment(id) {
    const ok = await App.confirm({
        title: 'تأكيد التنشيط',
        text: 'هل أنت متأكد من تنشيط هذا الجهاز؟',
        confirmText: 'نعم، نشط'
    });
    if (!ok) return;
    try {
        const equip = await App.fetch(`/api/equipments/${id}`);
        await App.fetch(`/api/equipments/update/${id}`, {
            method: 'PUT',
            body: JSON.stringify({
                equipmentName: equip.equipmentName,
                equipmentType: equip.equipmentType,
                serialNumber: equip.serialNumber,
                pricePerMinute: equip.pricePerMinute,
                purchaseDate: equip.purchaseDate,
                warrantyExpiry: equip.warrantyExpiry,
                status: 'Working'
            })
        });
        App.success('تم تنشيط الجهاز بنجاح');
        loadEquipment(equipPage);
    } catch (e) { App.error('فشل التنشيط: ' + e.message); }
}

async function saveEquipment(e) {
    e.preventDefault();
    const id = document.getElementById('equipmentId').value;
    const payload = {
        equipmentName: document.getElementById('equipName').value.trim(),
        equipmentType: document.getElementById('equipType').value.trim() || null,
        serialNumber: document.getElementById('equipSerial').value.trim() || null,
        pricePerMinute: parseFloat(document.getElementById('equipPrice').value) || 0,
        purchaseDate: document.getElementById('equipPurchaseDate').value || null,
        warrantyExpiry: document.getElementById('equipWarrantyExpiry').value || null,
        status: document.getElementById('equipStatus').value
    };
    try {
        if (id) {
            await App.fetch(`/api/equipments/update/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
            App.success('تم تحديث الجهاز بنجاح');
        } else {
            await App.fetch('/api/equipments/create', { method: 'POST', body: JSON.stringify(payload) });
            App.success('تم إضافة الجهاز بنجاح');
        }
        closeEquipmentModal();
        loadEquipment(equipPage);
    } catch (e) { App.error('فشل الحفظ: ' + e.message); }
}

/* ═══ Categories ═══ */
async function loadCategories() {
    try {
        categoriesData = await App.fetch('/api/categories') || [];
        renderCategories();
    } catch (e) {
        document.getElementById('categoriesTableBody').innerHTML =
            `<tr><td colspan="3" class="empty-row">فشل التحميل</td></tr>`;
    }
}

function renderCategories() {
    const search = document.getElementById('categorySearch').value.toLowerCase().trim();
    const filtered = categoriesData.filter(c => c.categoryName.toLowerCase().includes(search));
    const tbody = document.getElementById('categoriesTableBody');
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="3" class="empty-row">لا توجد فئات</td></tr>`;
        return;
    }
    tbody.innerHTML = filtered.map((c, i) =>
        `<tr><td>${i+1}</td><td>${escapeHtml(c.categoryName)}</td><td><button class="btn-danger-sm" onclick="deleteCategory(${c.categoryId})"><i class="fas fa-trash"></i></button></td></tr>`
    ).join('');
}

async function addCategory() {
    const { value: name } = await Swal.fire({
        title: 'إضافة فئة جديدة', input: 'text',
        inputLabel: 'أدخل اسم الفئة', inputPlaceholder: 'مثال: أدوية',
        showCancelButton: true, confirmButtonText: 'إضافة', cancelButtonText: 'إلغاء',
        inputValidator: (value) => { if (!value || !value.trim()) return 'الرجاء إدخال اسم الفئة'; }
    });
    if (!name || !name.trim()) return;
    try {
        const newCat = await App.fetch('/api/categories', {
            method: 'POST', body: JSON.stringify({ categoryName: name.trim() })
        });
        categoriesData.push(newCat);
        renderCategories();
        allCategories = await App.fetch('/api/categories');
        populateSelects();
        App.success('تم إضافة الفئة بنجاح');
    } catch (e) { App.error('فشل الإضافة: ' + e.message); }
}

async function deleteCategory(id) {
    const cat = categoriesData.find(c => c.categoryId === id);
    if (!cat) return;
    const ok = await App.confirm({
        title: 'حذف الفئة',
        text: `هل أنت متأكد من حذف الفئة "${cat.categoryName}"؟`,
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/categories/${id}`, { method: 'DELETE' });
        categoriesData = categoriesData.filter(c => c.categoryId !== id);
        renderCategories();
        allCategories = await App.fetch('/api/categories');
        populateSelects();
        App.success('تم حذف الفئة بنجاح');
    } catch (e) { App.error('فشل الحذف: ' + e.message); }
}

/* ═══ Types ═══ */
async function loadTypes() {
    try {
        typesData = await App.fetch('/api/types') || [];
        renderTypes();
    } catch (e) {
        document.getElementById('typesTableBody').innerHTML =
            `<tr><td colspan="3" class="empty-row">فشل التحميل</td></tr>`;
    }
}

function renderTypes() {
    const search = document.getElementById('typeSearch').value.toLowerCase().trim();
    const filtered = typesData.filter(t => t.typeName.toLowerCase().includes(search));
    const tbody = document.getElementById('typesTableBody');
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="3" class="empty-row">لا توجد أنواع</td></tr>`;
        return;
    }
    tbody.innerHTML = filtered.map((t, i) =>
        `<tr><td>${i+1}</td><td>${escapeHtml(t.typeName)}</td><td><button class="btn-danger-sm" onclick="deleteType(${t.typeId})"><i class="fas fa-trash"></i></button></td></tr>`
    ).join('');
}

async function addType() {
    const { value: name } = await Swal.fire({
        title: 'إضافة نوع جديد', input: 'text',
        inputLabel: 'أدخل اسم النوع', inputPlaceholder: 'مثال: مخدر',
        showCancelButton: true, confirmButtonText: 'إضافة', cancelButtonText: 'إلغاء',
        inputValidator: (value) => { if (!value || !value.trim()) return 'الرجاء إدخال اسم النوع'; }
    });
    if (!name || !name.trim()) return;
    try {
        const newType = await App.fetch('/api/types', {
            method: 'POST', body: JSON.stringify({ typeName: name.trim() })
        });
        typesData.push(newType);
        renderTypes();
        allTypes = await App.fetch('/api/types');
        populateSelects();
        App.success('تم إضافة النوع بنجاح');
    } catch (e) { App.error('فشل الإضافة: ' + e.message); }
}

async function deleteType(id) {
    const type = typesData.find(t => t.typeId === id);
    if (!type) return;
    const ok = await App.confirm({
        title: 'حذف النوع',
        text: `هل أنت متأكد من حذف النوع "${type.typeName}"؟`,
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/types/${id}`, { method: 'DELETE' });
        typesData = typesData.filter(t => t.typeId !== id);
        renderTypes();
        allTypes = await App.fetch('/api/types');
        populateSelects();
        App.success('تم حذف النوع بنجاح');
    } catch (e) { App.error('فشل الحذف: ' + e.message); }
}

/* ═══ Unit Types ═══ */
async function loadUnitTypes() {
    try {
        unitTypesData = await App.fetch('/api/unit-types') || [];
        renderUnitTypes();
    } catch (e) {
        document.getElementById('unitTypesTableBody').innerHTML =
            `<tr><td colspan="3" class="empty-row">فشل التحميل</td></tr>`;
    }
}

function renderUnitTypes() {
    const search = document.getElementById('unitTypeSearch').value.toLowerCase().trim();
    const filtered = unitTypesData.filter(u => u.unitName.toLowerCase().includes(search));
    const tbody = document.getElementById('unitTypesTableBody');
    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="3" class="empty-row">لا توجد وحدات</td></tr>`;
        return;
    }
    tbody.innerHTML = filtered.map((u, i) =>
        `<tr><td>${i+1}</td><td>${escapeHtml(u.unitName)}</td><td><button class="btn-danger-sm" onclick="deleteUnitType(${u.unitTypeId})"><i class="fas fa-trash"></i></button></td></tr>`
    ).join('');
}

async function addUnitType() {
    const { value: name } = await Swal.fire({
        title: 'إضافة وحدة قياس جديدة', input: 'text',
        inputLabel: 'أدخل اسم وحدة القياس', inputPlaceholder: 'مثال: أمبول، مل، علبة',
        showCancelButton: true, confirmButtonText: 'إضافة', cancelButtonText: 'إلغاء',
        inputValidator: (value) => { if (!value || !value.trim()) return 'الرجاء إدخال اسم الوحدة'; }
    });
    if (!name || !name.trim()) return;
    try {
        const newUnit = await App.fetch('/api/unit-types', {
            method: 'POST', body: JSON.stringify({ unitName: name.trim() })
        });
        unitTypesData.push(newUnit);
        renderUnitTypes();
        allUnitTypes = await App.fetch('/api/unit-types');
        populateSelects();
        App.success('تم إضافة وحدة القياس بنجاح');
    } catch (e) { App.error('فشل إضافة الوحدة: ' + e.message); }
}

async function deleteUnitType(id) {
    const unit = unitTypesData.find(u => u.unitTypeId === id);
    if (!unit) return;
    const ok = await App.confirm({
        title: 'حذف وحدة القياس',
        text: `هل أنت متأكد من حذف وحدة القياس "${unit.unitName}"؟`,
        confirmText: 'نعم، احذف',
        danger: true
    });
    if (!ok) return;
    try {
        await App.fetch(`/api/unit-types/${id}`, { method: 'DELETE' });
        unitTypesData = unitTypesData.filter(u => u.unitTypeId !== id);
        renderUnitTypes();
        allUnitTypes = await App.fetch('/api/unit-types');
        populateSelects();
        App.success('تم حذف وحدة القياس بنجاح');
    } catch (e) { App.error('فشل الحذف: ' + e.message); }
}

/* ═══ Pagination Helper (للمعدات فقط) ═══ */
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

    for (let i = start; i <= end; i++) {
        const btn = document.createElement('button');
        btn.textContent = i + 1;
        if (i === currentPage) btn.classList.add('active');
        btn.onclick = () => onPageClick(i);
        container.appendChild(btn);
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

/* ═══ Logout ═══ */
document.getElementById('logoutBtn').addEventListener('click', async () => {
    try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
    finally { window.location.href = '../index.html'; }
});

/* ═══ Modal Overlay Click ═══ */
document.getElementById('itemModal').addEventListener('click', function(e) {
    if (e.target === this) closeItemModal();
});
document.getElementById('equipmentModal').addEventListener('click', function(e) {
    if (e.target === this) closeEquipmentModal();
});

/* ═══ Enter Key Searches ═══ */
document.querySelectorAll('#itemSearchName, #itemSearchCategory, #itemSearchType').forEach(el => {
    el.addEventListener('keypress', e => { if (e.key === 'Enter') loadItems(0); });
});
document.querySelectorAll('#equipSearchName, #equipSearchType, #equipSearchSerial').forEach(el => {
    el.addEventListener('keypress', e => { if (e.key === 'Enter') loadEquipment(0); });
});

/* ═══════════════════════════════════════════════════════════════
   ✅ قراءة ?editItemId=X من الـ URL
   ═══════════════════════════════════════════════════════════════ */
function checkAutoOpenItemFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const editItemId = urlParams.get('editItemId');
    if (!editItemId || isNaN(parseInt(editItemId))) return;

    const id = parseInt(editItemId);

    const itemsTabBtn = document.querySelector('.tab-btn[data-tab="items"]');
    if (itemsTabBtn && !itemsTabBtn.classList.contains('active')) {
        itemsTabBtn.click();
    }

    let attempts = 0;
    const tryOpen = () => {
        attempts++;
        if ((allCategories.length && allUnitTypes.length) || attempts >= 20) {
            openEditItemModal(id);
            window.history.replaceState({}, '', 'edit.html');
        } else {
            setTimeout(tryOpen, 200);
        }
    };
    setTimeout(tryOpen, 200);
}

/* ✨ إصلاح: await الـ loadSelectData قبل فتح الـ modals */
async function init() {
    await loadSelectData();
    await loadItems(0);
    checkAutoOpenItemFromUrl();
}
init();

