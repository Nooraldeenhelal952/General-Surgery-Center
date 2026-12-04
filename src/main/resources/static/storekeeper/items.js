    const escapeHtml = App.escapeHtml;

    function fmtNum(v) {
        if (v === null || v === undefined) return '0';
        const n = Number(v);
        if (Number.isNaN(n)) return '0';
        return n % 1 === 0 ? String(n) : n.toFixed(2);
    }

    async function loadCategories() {
        try {
            const cats = await App.fetch('/api/categories') || [];
            const sel = document.getElementById('filterCategory');
            sel.innerHTML = '<option value="">كل الفئات</option>' +
                cats.map(c => `<option value="${escapeHtml(c.categoryName)}">${escapeHtml(c.categoryName)}</option>`).join('');
        } catch (e) { console.warn('فشل تحميل الفئات', e); }
    }

    function getIconColor(name) {
        const colors = [
            'linear-gradient(135deg, #5c8a6f, #7aa382)',
            'linear-gradient(135deg, #5e81ac, #81a1c1)',
            'linear-gradient(135deg, #c08a5e, #d4a17f)',
            'linear-gradient(135deg, #8f6e9e, #b48ad9)',
            'linear-gradient(135deg, #bf616a, #8f3d46)',
            'linear-gradient(135deg, #d4a94b, #b8862b)',
        ];
        if (!name) return colors[0];
        let hash = 0;
        for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
        return colors[Math.abs(hash) % colors.length];
    }

    async function loadItems() {
        const name = document.getElementById('searchName').value.trim();
        const category = document.getElementById('filterCategory').value;
        const status = document.getElementById('filterStatus').value;
        const stockFilter = document.getElementById('filterStock').value;

        const grid = document.getElementById('itemsGrid');
        grid.innerHTML = `
            <div class="skeleton-card"><div class="skeleton-line" style="width:60%;"></div><div class="skeleton-line" style="width:80%;"></div><div class="skeleton-line" style="width:40%;"></div></div>
            <div class="skeleton-card"><div class="skeleton-line" style="width:60%;"></div><div class="skeleton-line" style="width:80%;"></div><div class="skeleton-line" style="width:40%;"></div></div>
            <div class="skeleton-card"><div class="skeleton-line" style="width:60%;"></div><div class="skeleton-line" style="width:80%;"></div><div class="skeleton-line" style="width:40%;"></div></div>
        `;

        try {
            const params = new URLSearchParams();
            params.append('size', '1000');
            if (name) params.append('name', name);
            if (category) params.append('category', category);
            if (status !== '') params.append('isActive', status);

            const data = await App.fetch('/api/items/search?' + params.toString());
            const items = data?.content || [];

            if (items.length === 0) {
                grid.innerHTML = `<div class="empty-state">
                    <i class="fas fa-cube"></i>
                    <strong>لا توجد أصناف مطابقة</strong>
                </div>`;
                document.getElementById('totalCount').textContent = '0';
                updateStats([]);
                return;
            }

            // ✅ request واحد للكميات
            const itemIds = items.map(it => it.itemId);
            let quantitiesMap = {};
            try {
                quantitiesMap = await App.fetch('/api/items/quantities/bulk', {
                    method: 'POST',
                    body: JSON.stringify(itemIds)
                }) || {};
            } catch (e) {
                console.warn('فشل جلب الكميات:', e);
            }

            let enriched = items.map(it => ({
                ...it,
                qty: Number(quantitiesMap[it.itemId]) || 0
            }));

            // ✅ إصلاح: الإحصائيات على نتيجة البحث الكاملة (قبل فلتر المخزون)
            updateStats(enriched);

            const totalMatching = enriched.length;

            // فلتر حالة المخزون
            if (stockFilter) {
                enriched = enriched.filter(it => {
                    const qty = Number(it.qty) || 0;
                    const reorder = Number(it.reorderLevel) || 0;
                    const isActive = it.isActive !== false;

                    if (!isActive) return false;

                    if (stockFilter === 'out') {
                        return qty === 0;
                    }
                    if (stockFilter === 'low') {
                        return qty > 0 && reorder > 0 && qty <= reorder;
                    }
                    if (stockFilter === 'available') {
                        return qty > 0 && (reorder === 0 || qty > reorder);
                    }
                    return true;
                });
            }

            // ✅ إصلاح: البادج يعكس "المعروض من الإجمالي" لما يكون فيه فلتر نشط
            const badgeEl = document.getElementById('totalCount');
            if (stockFilter && enriched.length < totalMatching) {
                badgeEl.textContent = `${enriched.length} من ${totalMatching}`;
            } else {
                badgeEl.textContent = enriched.length;
            }

            renderItems(enriched);
        } catch (err) {
            grid.innerHTML = `<div class="empty-state" style="color:var(--danger);">
                <i class="fas fa-exclamation-circle"></i>
                <strong>فشل التحميل</strong>
                ${escapeHtml(err.message)}
            </div>`;
        }
    }

    function updateStats(items) {
        const active = items.filter(i => i.isActive !== false);
        const available = active.filter(i => {
            const qty = Number(i.qty) || 0;
            const reorder = Number(i.reorderLevel) || 0;
            return qty > 0 && (reorder === 0 || qty > reorder);
        });
        const low = active.filter(i => {
            const qty = Number(i.qty) || 0;
            const reorder = Number(i.reorderLevel) || 0;
            return qty > 0 && reorder > 0 && qty <= reorder;
        });
        const out = active.filter(i => (Number(i.qty) || 0) === 0);

        document.getElementById('statTotal').textContent = items.length;
        document.getElementById('statAvailable').textContent = available.length;
        document.getElementById('statLow').textContent = low.length;
        document.getElementById('statOut').textContent = out.length;
    }

    function renderItems(items) {
        const grid = document.getElementById('itemsGrid');

        grid.innerHTML = items.map(it => {
            const qty = Number(it.qty) || 0;
            const reorder = Number(it.reorderLevel) || 0;
            const isActive = it.isActive !== false;

            let statusCls = '';
            let statusBadge = '';
            let qtyCls = '';

            if (!isActive) {
                statusCls = 'inactive';
                statusBadge = '<span class="badge badge-muted">موقوف</span>';
                qtyCls = 'out';
            } else if (qty === 0) {
                statusCls = 'out-of-stock';
                statusBadge = '<span class="badge badge-muted">خلص</span>';
                qtyCls = 'out';
            } else if (reorder > 0 && qty <= reorder) {
                statusCls = 'low-stock';
                statusBadge = '<span class="badge badge-danger">مخزون منخفض</span>';
                qtyCls = 'low';
            } else {
                statusBadge = '<span class="badge badge-success">متوفر</span>';
            }

            const iconBg = isActive ? getIconColor(it.categoryName) : 'linear-gradient(135deg, #7b88a1, #4c566a)';

            return `
                <a href="item-details.html?id=${it.itemId}" class="item-card ${statusCls}">
                    <div class="item-header">
                        <div class="item-icon" style="background: ${iconBg};">
                            <i class="fas fa-cube"></i>
                        </div>
                        <div class="item-name-block">
                            <div class="item-name" title="${escapeHtml(it.itemName)}">${escapeHtml(it.itemName)}</div>
                            <div class="item-id">#${it.itemId}</div>
                        </div>
                    </div>
                    <div class="item-badges">
                        ${it.categoryName ? `<span class="badge badge-cat"><i class="fas fa-tag" style="font-size:0.6rem;margin-left:0.15rem;"></i> ${escapeHtml(it.categoryName)}</span>` : ''}
                        ${it.typeName ? `<span class="badge badge-type">${escapeHtml(it.typeName)}</span>` : ''}
                        ${it.unitTypeName ? `<span class="badge badge-unit">${escapeHtml(it.unitTypeName)}</span>` : ''}
                    </div>
                    <div class="item-qty-block">
                        <div class="item-qty-info">
                            <span class="item-qty-label">الرصيد الحالي</span>
                            <span>
                                <span class="item-qty-value ${qtyCls}">${fmtNum(qty)}</span>
                                ${it.unitTypeName ? `<span class="item-qty-unit">${escapeHtml(it.unitTypeName)}</span>` : ''}
                            </span>
                        </div>
                        <div class="item-status-block">${statusBadge}</div>
                    </div>
                </a>
            `;
        }).join('');
    }

    function resetFilters() {
        document.getElementById('searchName').value = '';
        document.getElementById('filterCategory').value = '';
        document.getElementById('filterStatus').value = 'true';
        document.getElementById('filterStock').value = '';
        loadItems();
    }

    // Event Listeners
    document.getElementById('searchName').addEventListener('keypress', e => {
        if (e.key === 'Enter') loadItems();
    });
    document.getElementById('searchName').addEventListener('input', debounce(loadItems, 400));
    document.getElementById('filterCategory').addEventListener('change', loadItems);
    document.getElementById('filterStatus').addEventListener('change', loadItems);
    document.getElementById('filterStock').addEventListener('change', loadItems);

    function debounce(fn, delay) {
        let timer;
        return function () {
            clearTimeout(timer);
            timer = setTimeout(fn, delay);
        };
    }

    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) {}
        finally { window.location.href = '../index.html'; }
    });

    loadCategories();
    loadItems();
