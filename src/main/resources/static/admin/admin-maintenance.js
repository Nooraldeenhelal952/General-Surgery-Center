/* ═══════════════════════════════════════════════════════════
   admin-maintenance.js — v10
   ✨ إصلاحات: onclick مع quotes، dead code للـ dependencies
   ═══════════════════════════════════════════════════════════ */

console.log('[Maintenance] v10 loaded');

const escapeHtml = (window.App && App.escapeHtml)
    ? App.escapeHtml
    : (s => String(s ?? '').replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

const MAINT_API = '/api/admin/maintenance';
const BACKUP_API = '/api/admin/backups';

let tablesData = [];
let selectedTables = new Set();

/* ═══ Init ═══ */
document.addEventListener('DOMContentLoaded', () => {
    console.log('[Maintenance] init...');

    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try { await App.fetch('/api/users/logout', { method: 'POST' }); } catch (e) { }
            finally { window.location.href = '../index.html'; }
        });
    }

    document.querySelectorAll('.tab-btn').forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    document.getElementById('refreshAllBtn').addEventListener('click', loadAll);
    document.getElementById('createBackupBtn').addEventListener('click', createBackup);
    document.getElementById('toggleSettingsBtn').addEventListener('click', toggleSettings);
    document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);

    document.getElementById('optimizeAllBtn').addEventListener('click', () => runCommand('optimize-all', 'OPTIMIZE'));
    document.getElementById('analyzeAllBtn').addEventListener('click', () => runCommand('analyze-all', 'ANALYZE'));
    document.getElementById('checkAllBtn').addEventListener('click', () => runCommand('check-all', 'CHECK'));

    document.getElementById('resetAllBtn')?.addEventListener('click', openResetAllModal);

    setupToggle('toggleTruncateBtn', 'truncateContent', 'toggleTruncateText',
                'عرض الجداول', 'إخفاء الجداول');
    setupToggle('toggleTablesBtn', 'tablesDetailsContent', 'toggleTablesText',
                'عرض التفاصيل', 'إخفاء التفاصيل');

    document.getElementById('selectAllBtn')?.addEventListener('click', () => {
        tablesData.forEach(cat => cat.tables.forEach(t => selectedTables.add(t.name)));
        renderTablesSelection();
    });
    document.getElementById('deselectAllBtn')?.addEventListener('click', () => {
        selectedTables.clear();
        renderTablesSelection();
    });
    document.getElementById('truncateBtn')?.addEventListener('click', openTruncateModal);

    loadAll();
});

/* ═══ Tabs ═══ */
function switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(t => {
        t.classList.toggle('active', t.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-content').forEach(c => {
        c.classList.toggle('active', c.id === 'tab' + capitalize(tabName));
    });
}

function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ═══ Toggle ═══ */
function setupToggle(btnId, contentId, textId, openText, closeText) {
    const btn = document.getElementById(btnId);
    const content = document.getElementById(contentId);
    const text = document.getElementById(textId);
    if (!btn || !content) return;

    btn.addEventListener('click', () => {
        const isOpen = content.classList.toggle('open');
        btn.classList.toggle('open', isOpen);
        if (text) text.textContent = isOpen ? closeText : openText;
    });
}

/* ═══ Load All ═══ */
async function loadAll() {
    await Promise.all([
        loadStats(),
        loadBackups(),
        loadTables(),
        loadTablesSelection()
    ]);
}

/* ═══ Stats ═══ */
async function loadStats() {
    try {
        const s = await App.fetch(`${MAINT_API}/stats`);

        document.getElementById('statDataSize').textContent = humanBytes(s.dataSizeBytes) || '—';
        document.getElementById('statIndexSize').textContent = humanBytes(s.indexSizeBytes) || '—';
        document.getElementById('statDbSize').textContent = s.totalSizeHuman || '—';
        document.getElementById('statTableCount').textContent = s.tableCount ?? '—';
        document.getElementById('statTotalRows').textContent = (s.totalRows ?? 0).toLocaleString('en-EG');
    } catch (e) {
        console.error('[Maintenance] stats:', e);
        document.getElementById('statDataSize').textContent = '—';
        document.getElementById('statIndexSize').textContent = '—';
        document.getElementById('statDbSize').textContent = '—';
        document.getElementById('statTableCount').textContent = '—';
        document.getElementById('statTotalRows').textContent = '—';
    }
}

/* ═══ Backups ═══ */
async function loadBackups() {
    const container = document.getElementById('backupsList');
    if (!container) return;   // ✨ إصلاح #9c

    container.innerHTML = '<div class="empty-state">جاري التحميل...</div>';
    try {
        const list = await App.fetch(`${BACKUP_API}/list`);

        if (list && list.length > 0) {
            const last = list[0];
            document.getElementById('statLastBackup').textContent =
                last.createdAt ? new Date(last.createdAt).toLocaleDateString('ar-EG') : '—';
        } else {
            document.getElementById('statLastBackup').textContent = 'لا توجد';
        }

        if (!list || list.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-inbox"></i>
                    لا توجد نسخ احتياطية بعد
                </div>`;
            return;
        }

        // ✨ إصلاح #7: data-* بدل onclick
        container.innerHTML = list.map(b => `
            <div class="backup-item">
                <div class="backup-info">
                    <h4><i class="fas fa-file-code" style="color: var(--accent);"></i> ${escapeHtml(b.fileName)}</h4>
                    <small>
                        <i class="fas fa-hdd"></i> ${escapeHtml(b.fileSizeHuman || '—')} •
                        <i class="fas fa-clock"></i> ${b.createdAt ? new Date(b.createdAt).toLocaleString('ar-EG') : '—'}
                    </small>
                </div>
                <div class="backup-actions">
                    <button class="btn-sm btn-restore" data-action="restore" data-file="${escapeHtml(b.fileName)}">
                        <i class="fas fa-undo"></i> استعادة
                    </button>
                    <button class="btn-sm btn-download" data-action="download" data-file="${escapeHtml(b.fileName)}">
                        <i class="fas fa-download"></i> تحميل
                    </button>
                    <button class="btn-sm btn-delete" data-action="delete" data-file="${escapeHtml(b.fileName)}">
                        <i class="fas fa-trash"></i> حذف
                    </button>
                </div>
            </div>
        `).join('');

        container.querySelectorAll('[data-action]').forEach(btn => {
            btn.addEventListener('click', () => {
                const action = btn.dataset.action;
                const file = btn.dataset.file;
                if (action === 'restore') restoreBackup(file);
                else if (action === 'download') downloadBackup(file);
                else if (action === 'delete') deleteBackup(file);
            });
        });
    } catch (e) {
        container.innerHTML = `<div class="empty-state" style="color: var(--danger);">
            فشل التحميل: ${escapeHtml(e.message || '')}
        </div>`;
    }
}

async function createBackup() {
    const btn = document.getElementById('createBackupBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الإنشاء...';

    try {
        const res = await App.fetch(`${BACKUP_API}/create`, { method: 'POST' });
        await Swal.fire({
            icon: 'success',
            title: '✅ تم إنشاء النسخة',
            html: `<p><b>${escapeHtml(res.fileName)}</b></p>
                   <p style="color: #666; font-size: 13px;">الحجم: ${escapeHtml(res.fileSizeHuman)}</p>
                   <p style="color: #666; font-size: 13px;">المدة: ${res.durationMs}ms</p>`,
            timer: 3000,
            showConfirmButton: true
        });
        loadBackups();
        loadStats();
    } catch (err) {
        Swal.fire('فشل', err.message || 'خطأ غير متوقع', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-plus-circle"></i> إنشاء نسخة';
    }
}

function downloadBackup(fileName) {
    window.location.href = `${BACKUP_API}/download/${encodeURIComponent(fileName)}`;
}

async function deleteBackup(fileName) {
    const confirm = await Swal.fire({
        title: 'حذف النسخة؟',
        html: `سيتم حذف <b>${escapeHtml(fileName)}</b> نهائيًا`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#bf616a',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'نعم، احذف',
        cancelButtonText: 'إلغاء'
    });
    if (!confirm.isConfirmed) return;

    try {
        await App.fetch(`${BACKUP_API}/${encodeURIComponent(fileName)}`, { method: 'DELETE' });
        Swal.fire({ icon: 'success', title: 'تم', timer: 1500, showConfirmButton: false });
        loadBackups();
    } catch (err) {
        Swal.fire('فشل', err.message, 'error');
    }
}

/* ═══ Settings ═══ */
async function toggleSettings() {
    const content = document.getElementById('settingsContent');
    const isOpen = content.classList.toggle('open');
    if (isOpen) await loadSettings();
}

async function loadSettings() {
    try {
        const s = await App.fetch(`${BACKUP_API}/settings`);
        document.getElementById('settingsDirectory').value = s.directory || '';
        document.getElementById('settingsMaxKeep').value = s.maxKeep ?? 10;
        document.getElementById('settingsMysqldump').value = s.mysqldumpPath || '';
        document.getElementById('settingsMysql').value = s.mysqlPath || '';
    } catch (e) {
        console.error('[Maintenance] loadSettings failed:', e);
        // ✨ إصلاح #9b: إظهار للمستخدم
        Swal.fire('فشل التحميل', e.message || 'تعذر جلب الإعدادات', 'error');
    }
}

async function saveSettings() {
    const btn = document.getElementById('saveSettingsBtn');
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> جاري الحفظ...';

    try {
        const dto = {
            directory: document.getElementById('settingsDirectory').value.trim() || 'backups',
            maxKeep: parseInt(document.getElementById('settingsMaxKeep').value) || 10,
            mysqldumpPath: document.getElementById('settingsMysqldump').value.trim() || 'mysqldump',
            mysqlPath: document.getElementById('settingsMysql').value.trim() || 'mysql'
        };

        const res = await App.fetch(`${BACKUP_API}/settings`, {
            method: 'PUT',
            body: JSON.stringify(dto)
        });

        if (res.directoryValid) {
            Swal.fire({
                icon: 'success',
                title: '✅ تم الحفظ',
                html: `<p>المسار: <code>${escapeHtml(res.directory)}</code></p>
                       <p style="font-size:13px;color:#666;">الحد الأقصى: ${res.maxKeep} نسخة</p>`,
                timer: 2500,
                showConfirmButton: false
            });
            loadBackups();
        } else {
            Swal.fire({
                icon: 'error',
                title: 'فشل',
                text: res.directoryError || 'المسار غير صالح'
            });
        }
    } catch (err) {
        Swal.fire('فشل', err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-save"></i> حفظ الإعدادات';
    }
}

/* ═══ Restore ═══ */
async function restoreBackup(fileName) {
    const confirm1 = await Swal.fire({
        icon: 'error',
        title: '⚠️ استعادة قاعدة البيانات',
        html: `
            <div style="text-align:right;">
                <div class="restore-warning">
                    <b>⚠️ تحذير شديد:</b>
                    <ul style="margin:8px 18px 0 0; padding:0;">
                        <li>سيتم <b>حذف جميع البيانات الحالية</b> واستبدالها بمحتوى النسخة</li>
                        <li>سيتم عمل <b>نسخة أمان تلقائية</b> قبل الاستعادة</li>
                        <li>لن يعمل النظام بشكل صحيح بعد الاستعادة — <b>يجب إعادة تشغيل التطبيق</b></li>
                        <li>أي مستخدمين متصلين سيتم فصلهم</li>
                    </ul>
                </div>
                <p style="margin-top:15px;">النسخة: <code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;direction:ltr;display:inline-block;">${escapeHtml(fileName)}</code></p>
                <p style="margin-top:15px;color:#666;font-size:13px;">
                    للتأكيد، اكتب <code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;direction:ltr;">RESTORE</code>:
                </p>
                <input id="swal-restore-confirm" class="swal2-input"
                       placeholder="RESTORE"
                       style="text-align:center;font-weight:bold;direction:ltr;">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'متابعة',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#bf616a',
        cancelButtonColor: '#6c757d',
        preConfirm: () => {
            const v = document.getElementById('swal-restore-confirm').value.trim();
            if (v !== 'RESTORE') {
                Swal.showValidationMessage('اكتب RESTORE بحروف كبيرة');
                return false;
            }
            return true;
        }
    });
    if (!confirm1.isConfirmed) return;

    const confirm2 = await Swal.fire({
        icon: 'warning',
        title: 'تأكيد نهائي',
        text: 'هذه آخر فرصة للإلغاء. سيتم الآن استعادة البيانات.',
        showCancelButton: true,
        confirmButtonText: 'نعم، استعد الآن',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#bf616a',
        cancelButtonColor: '#6c757d'
    });
    if (!confirm2.isConfirmed) return;

    try {
        Swal.fire({
            title: 'جاري الاستعادة...',
            html: 'يتم عمل نسخة أمان + استعادة البيانات<br>لا تغلق الصفحة',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        const res = await App.fetch(
            `${BACKUP_API}/restore/${encodeURIComponent(fileName)}?confirmRestore=true`,
            { method: 'POST' }
        );

        if (res.success) {
            await Swal.fire({
                icon: 'success',
                title: '✅ تمت الاستعادة',
                html: `
                    <p><b>تم الاستعادة بنجاح</b></p>
                    <div style="background:#fff3cd;padding:10px;border-radius:6px;margin:10px 0;font-size:13px;color:#92400e;text-align:right;">
                        <i class="fas fa-exclamation-triangle"></i>
                        <b>الخطوة التالية:</b>
                        يجب إعادة تشغيل التطبيق الآن للحصول على اتصال صحيح بقاعدة البيانات.
                    </div>
                    <p style="font-size:12px;color:#666;">${escapeHtml(res.message || '')}</p>
                `,
                confirmButtonText: 'حسنًا',
                allowOutsideClick: false
            });
            setTimeout(() => window.location.reload(), 500);
        } else {
            await Swal.fire({
                icon: 'error',
                title: 'فشل الاستعادة',
                html: `<p>${escapeHtml(res.message || 'خطأ غير معروف')}</p>`,
                allowOutsideClick: false
            });
        }
    } catch (err) {
        Swal.fire({
            icon: 'error',
            title: 'فشل الاستعادة',
            text: err.message || 'حدث خطأ غير متوقع',
            allowOutsideClick: false
        });
    }
}

/* ═══ Reset All ═══ */
async function openResetAllModal() {
    const confirm1 = await Swal.fire({
        icon: 'error',
        title: '🔥 مسح شامل للبيانات',
        html: `
            <div style="text-align:right;">
                <div class="restore-warning">
                    <b>⚠️ تحذير شديد:</b>
                    <ul style="margin:8px 18px 0 0; padding:0; line-height:1.9;">
                        <li>سيتم <b>مسح جميع البيانات</b> من كل الجداول</li>
                        <li><b>ما عدا:</b>
                            <span class="keep-badge">المستخدمين</span>
                            <span class="keep-badge">الموظفين</span>
                            <span class="keep-badge">الغرف</span>
                            <span class="keep-badge">الأصناف</span>
                            <span class="keep-badge">الأجهزة</span>
                        </li>
                        <li style="font-size:13px;">
                            <b>+ الجداول المرجعية والإعدادات:</b>
                            <span class="keep-badge">فئات الأصناف</span>
                            <span class="keep-badge">أنواع الأصناف</span>
                            <span class="keep-badge">وحدات القياس</span>
                            <span class="keep-badge">المسميات الوظيفية</span>
                            <span class="keep-badge">أسعار الغرف</span>
                            <span class="keep-badge">التخصصات</span>
                            <span class="keep-badge">أنواع العمليات</span>
                            <span class="keep-badge">الأطباء</span>
                            <span class="keep-badge">أنواع الصيانة</span>
                            <span class="keep-badge">رواتب الموظفين</span>
                        </li>
                        <li>سيتم مسح: المرضى، العمليات، الفواتير، السلف، الصيانات، كل شيء آخر</li>
                        <li style="color:#dc2626;font-weight:700;">لا يمكن التراجع — اعمل نسخة احتياطية أولاً</li>
                    </ul>
                </div>
                <p style="margin-top:15px;color:#666;font-size:13px;">
                    للتأكيد، اكتب <code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;direction:ltr;">RESET ALL</code>:
                </p>
                <input id="swal-reset-confirm" class="swal2-input"
                       placeholder="RESET ALL"
                       style="text-align:center;font-weight:bold;direction:ltr;">
            </div>
        `,
        showCancelButton: true,
        confirmButtonText: 'متابعة',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#6c757d',
        preConfirm: () => {
            const v = document.getElementById('swal-reset-confirm').value.trim();
            if (v !== 'RESET ALL') {
                Swal.showValidationMessage('اكتب RESET ALL بحروف كبيرة');
                return false;
            }
            return true;
        }
    });
    if (!confirm1.isConfirmed) return;

    const confirm2 = await Swal.fire({
        icon: 'warning',
        title: 'تأكيد نهائي',
        html: `
            <p style="font-size:15px;margin-bottom:10px;">هل عملت <b>نسخة احتياطية</b>؟</p>
            <p style="font-size:13px;color:#666;">هذه آخر فرصة للإلغاء.</p>
        `,
        showCancelButton: true,
        confirmButtonText: 'نعم، امسح الآن',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#6c757d'
    });
    if (!confirm2.isConfirmed) return;

    try {
        Swal.fire({
            title: 'جاري المسح الشامل...',
            html: 'يتم مسح البيانات<br>لا تغلق الصفحة',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        const res = await App.fetch(`${MAINT_API}/reset-transactional?confirmReset=true`, {
            method: 'POST'
        });

        await Swal.fire({
            icon: res.success ? 'success' : 'warning',
            title: res.success ? '✅ تم المسح الشامل' : '⚠️ تم المسح جزئياً',
            html: `
                <div style="text-align:right;">
                    <p style="font-size:16px;margin-bottom:8px;">
                        تم مسح <b style="color:#dc2626;font-size:22px;">${res.tablesCount}</b> جدول
                    </p>
                    <p style="color:#666;font-size:14px;margin-bottom:15px;">
                        تم تحرير <b>${(res.totalRowsFreed || 0).toLocaleString('en-EG')}</b> سجل
                        — المدة: ${res.durationMs || 0}ms
                    </p>
                    <div style="background:#d1fae5;padding:12px;border-radius:8px;font-size:13px;border-right:4px solid #10b981;">
                        <b style="color:#065f46;">✅ الجداول المحفوظة:</b><br>
                        <div style="margin-top:6px;">
                            ${(res.keptTables || []).map(t =>
                                `<code style="background:#fff;padding:2px 8px;border-radius:4px;margin:2px;display:inline-block;font-size:11px;">${t}</code>`
                            ).join(' ')}
                        </div>
                    </div>
                    ${res.errors && res.errors.length > 0 ? `
                        <div style="background:#fee2e2;padding:10px;border-radius:6px;margin-top:10px;font-size:12px;color:#991b1b;border-right:4px solid #dc2626;">
                            <b>⚠️ أخطاء:</b><br>
                            ${res.errors.map(e => escapeHtml(e)).join('<br>')}
                        </div>
                    ` : ''}
                </div>
            `,
            confirmButtonText: 'تم',
            confirmButtonColor: '#10b981'
        });

        loadStats();
        loadTables();
        loadTablesSelection();
    } catch (err) {
        Swal.fire({
            icon: 'error',
            title: 'فشل المسح',
            text: err.message || 'حدث خطأ غير متوقع'
        });
    }
}

/* ═══ Maintenance Commands ═══ */
async function runCommand(endpoint, label) {
    const btnMap = {
        'optimize-all': 'optimizeAllBtn',
        'analyze-all': 'analyzeAllBtn',
        'check-all': 'checkAllBtn'
    };
    const btn = document.getElementById(btnMap[endpoint]);
    const originalHTML = btn.innerHTML;

    const confirm = await Swal.fire({
        title: `تشغيل ${label}؟`,
        text: `سيتم تنفيذ ${label} على كل الجداول`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'نعم، ابدأ',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#5e81ac',
        cancelButtonColor: '#6c757d'
    });
    if (!confirm.isConfirmed) return;

    btn.disabled = true;
    btn.classList.add('running');
    btn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> جاري التنفيذ...`;

    try {
        Swal.fire({
            title: `${label} قيد التنفيذ...`,
            html: 'لا تغلق الصفحة',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        const res = await App.fetch(`${MAINT_API}/${endpoint}`, { method: 'POST' });
        const failedCount = res.failed ?? 0;
        const icon = failedCount === 0 ? 'success' : 'warning';
        await Swal.fire({
            icon,
            title: `اكتمل ${label}`,
            html: `
                <p>تم على <b>${res.success ?? 0}</b> من أصل <b>${res.total ?? 0}</b> جدول</p>
                <p style="color: #666; font-size: 13px;">المدة: ${res.durationMs ?? 0}ms</p>
                ${failedCount > 0 ? `<p style="color: #bf616a; font-size: 13px;">فشل: ${failedCount}</p>` : ''}
            `
        });

        loadStats();
        loadTables();
    } catch (err) {
        Swal.fire('فشل', err.message, 'error');
    } finally {
        btn.disabled = false;
        btn.classList.remove('running');
        btn.innerHTML = originalHTML;
    }
}

/* ═══ Tables Details ═══ */
async function loadTables() {
    const tbody = document.getElementById('tablesBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;">جاري التحميل...</td></tr>';
    try {
        const list = await App.fetch(`${MAINT_API}/tables`);
        if (!list || list.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:2rem;">لا توجد جداول</td></tr>';
            return;
        }

        const maxSize = Math.max(...list.map(t => t.totalSizeBytes || 0), 1);

        tbody.innerHTML = list.map(t => {
            const barWidth = Math.max(2, (t.totalSizeBytes / maxSize) * 100);
            return `
                <tr>
                    <td><code>${escapeHtml(t.tableName)}</code></td>
                    <td><b>${(t.rowCount || 0).toLocaleString('en-EG')}</b> <small style="color:var(--text-muted);">سجل</small></td>
                    <td>${humanBytes(t.dataSizeBytes)}</td>
                    <td>${humanBytes(t.indexSizeBytes)}</td>
                    <td>
                        <div class="table-size-bar">
                            <span>${escapeHtml(t.totalSizeHuman)}</span>
                            <div class="size-bar">
                                <div class="size-bar-fill" style="width: ${barWidth}%"></div>
                            </div>
                        </div>
                    </td>
                    <td>
                        <button class="btn-sm btn-download"
                                data-optimize="${escapeHtml(t.tableName)}"
                                title="OPTIMIZE هذا الجدول">
                            <i class="fas fa-compress-arrows-alt"></i>
                        </button>
                    </td>
                </tr>
            `;
        }).join('');

        // ✨ إصلاح #7: addEventListener بدل onclick
        tbody.querySelectorAll('[data-optimize]').forEach(btn => {
            btn.addEventListener('click', () => optimizeOne(btn.dataset.optimize));
        });
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;padding:2rem;color:var(--danger);">
            فشل التحميل: ${escapeHtml(e.message || '')}
        </td></tr>`;
    }
}

async function optimizeOne(tableName) {
    const confirm = await Swal.fire({
        title: `تحسين ${tableName}؟`,
        text: 'سيتم إعادة بناء الجدول وتحديث إحصائياته',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'نعم',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#5e81ac',
        cancelButtonColor: '#6c757d'
    });
    if (!confirm.isConfirmed) return;

    try {
        Swal.fire({ title: 'جاري التنفيذ...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        const res = await App.fetch(`${MAINT_API}/optimize/${encodeURIComponent(tableName)}`, { method: 'POST' });
        Swal.fire({
            icon: 'success',
            title: 'تم',
            text: `${tableName} — ${res.durationMs}ms`,
            timer: 2000,
            showConfirmButton: false
        });
        loadTables();
        loadStats();
    } catch (err) {
        Swal.fire('فشل', err.message, 'error');
    }
}

/* ═══ Tables Selection ═══ */
async function loadTablesSelection() {
    const container = document.getElementById('tablesSelection');
    if (!container) return;

    container.innerHTML = '<div class="empty-state">جاري التحميل...</div>';

    try {
        const data = await App.fetch(`${MAINT_API}/tables-with-data`);
        tablesData = data.categories || [];

        selectedTables.clear();
        tablesData.forEach(cat => {
            cat.tables.forEach(t => {
                if (t.defaultSelected) selectedTables.add(t.name);
            });
        });

        renderTablesSelection();
    } catch (e) {
        console.error('[Maintenance] tables-with-data failed:', e);
        container.innerHTML = `<div class="empty-state" style="color:var(--danger);">
            فشل التحميل: ${escapeHtml(e.message || '')}
        </div>`;
    }
}

function renderTablesSelection() {
    const container = document.getElementById('tablesSelection');
    if (!container) return;

    if (tablesData.length === 0) {
        container.innerHTML = '<div class="empty-state">لا توجد جداول</div>';
        return;
    }

    container.innerHTML = tablesData.map(cat => {
        const isCritical = cat.name.includes('حساسة');
        const isReference = cat.name.includes('مرجعية') || cat.name.includes('حذر');
        const catClass = isCritical ? 'critical' : (isReference ? 'reference' : '');
        const catIcon = isCritical ? 'fa-exclamation-triangle'
                     : isReference ? 'fa-tags'
                     : 'fa-table';

        const totalRows = cat.tables.reduce((s, t) => s + (t.rowCount || 0), 0);

        return `
            <div class="tables-category ${catClass}">
                <div class="tables-category-header">
                    <h3>
                        <i class="fas ${catIcon}"></i>
                        ${escapeHtml(cat.name)}
                        <span class="count">(${cat.tables.length} جدول — ${totalRows.toLocaleString('en-EG')} سجل)</span>
                    </h3>
                    <button class="btn-cat-toggle" data-category="${escapeHtml(cat.name)}">
                        <i class="fas fa-check-square"></i> تحديد / إلغاء
                    </button>
                </div>
                <div class="tables-checkboxes">
                    ${cat.tables.map(t => {
                        const checked = selectedTables.has(t.name);
                        const dangerClass = t.danger === 'high' ? 'danger-high' : '';
                        const isParent = t.isParent === true;
                        const deps = Array.isArray(t.dependencies) ? t.dependencies : [];

                        let warningHtml = '';
                        if (isParent && checked && deps.length > 0) {
                            const missingDeps = deps.filter(d =>
                                tablesData.flatMap(c => c.tables).some(tt => tt.name === d)
                                && !selectedTables.has(d)
                            );
                            if (missingDeps.length > 0) {
                                warningHtml = `
                                    <div class="dep-warning">
                                        <i class="fas fa-exclamation-triangle"></i>
                                        ${missingDeps.length} جدول مرتبط مش مختار
                                    </div>
                                `;
                            }
                        }

                        let icon = '';
                        if (t.danger === 'high') {
                            icon = '<i class="fas fa-exclamation-triangle danger-icon" title="حساس"></i>';
                        } else if (t.danger === 'medium') {
                            icon = '<i class="fas fa-info-circle warn-icon" title="بيانات مرجعية"></i>';
                        }

                        let addLinkedBtn = '';
                        if (isParent && deps.length > 0) {
                            addLinkedBtn = `
                                <button class="btn-add-linked"
                                        data-table="${escapeHtml(t.name)}"
                                        title="إضافة الجداول المرتبطة">
                                    <i class="fas fa-link"></i> أضف المرتبط (${deps.length})
                                </button>
                            `;
                        }

                        return `
                            <div class="table-checkbox-wrapper">
                                <label class="table-checkbox ${checked ? 'checked' : ''} ${dangerClass}">
                                    <input type="checkbox"
                                           data-table="${escapeHtml(t.name)}"
                                           ${checked ? 'checked' : ''}>
                                    <div class="table-info">
                                        <span class="table-label">
                                            ${isParent ? '<i class="fas fa-link parent-icon" title="جدول أساسي"></i> ' : ''}
                                            ${escapeHtml(t.label || t.name)}
                                        </span>
                                        <span class="table-meta">
                                            <code>${escapeHtml(t.name)}</code>
                                            <span>${(t.rowCount || 0).toLocaleString('en-EG')} سجل</span>
                                        </span>
                                    </div>
                                    ${icon}
                                </label>
                                ${addLinkedBtn}
                                ${warningHtml}
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }).join('');

    container.querySelectorAll('.table-checkbox input[type="checkbox"]').forEach(cb => {
        cb.addEventListener('change', (e) => {
            const name = e.target.dataset.table;
            if (e.target.checked) {
                selectedTables.add(name);
            } else {
                selectedTables.delete(name);
            }
            renderTablesSelection();
        });
    });

    container.querySelectorAll('.btn-add-linked').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const tableName = btn.dataset.table;
            const table = tablesData.flatMap(c => c.tables).find(t => t.name === tableName);
            if (!table) return;

            const deps = Array.isArray(table.dependencies) ? table.dependencies : [];
            let addedCount = 0;
            deps.forEach(d => {
                if (!selectedTables.has(d)) {
                    selectedTables.add(d);
                    addedCount++;
                }
            });

            renderTablesSelection();

            if (addedCount > 0) {
                Swal.fire({
                    icon: 'success',
                    title: '✅ تمت الإضافة',
                    text: `تم إضافة ${addedCount} جدول مرتبط تلقائيًا`,
                    timer: 1500,
                    showConfirmButton: false
                });
            } else {
                Swal.fire({
                    icon: 'info',
                    title: 'الكل مضاف',
                    text: 'جميع الجداول المرتبطة مختارة بالفعل',
                    timer: 1500,
                    showConfirmButton: false
                });
            }
        });
    });

    container.querySelectorAll('.btn-cat-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            const catName = btn.dataset.category;
            const cat = tablesData.find(c => c.name === catName);
            if (!cat) return;

            const allSelected = cat.tables.every(t => selectedTables.has(t.name));
            cat.tables.forEach(t => {
                if (allSelected) {
                    selectedTables.delete(t.name);
                } else {
                    selectedTables.add(t.name);
                }
            });
            renderTablesSelection();
        });
    });
}

/* ═══ Truncate Modal ═══ */
async function openTruncateModal() {
    if (selectedTables.size === 0) {
        Swal.fire('لا يوجد تحديد', 'اختر جدول واحد على الأقل', 'info');
        return;
    }

    const tablesArr = Array.from(selectedTables);
    const totalRows = tablesData
        .flatMap(c => c.tables)
        .filter(t => selectedTables.has(t.name))
        .reduce((s, t) => s + (t.rowCount || 0), 0);

    const criticalSelected = tablesArr.filter(t =>
        t === 'user_accounts' || t === 'staff'
    );

    const missingDeps = [];
    tablesData.flatMap(c => c.tables).forEach(t => {
        const deps = Array.isArray(t.dependencies) ? t.dependencies : [];
        if (t.isParent === true && selectedTables.has(t.name) && deps.length > 0) {
            const missing = deps.filter(d =>
                tablesData.flatMap(c => c.tables).some(tt => tt.name === d)
                && !selectedTables.has(d)
            );
            if (missing.length > 0) {
                missingDeps.push({ table: t.label || t.name, missing: missing });
            }
        }
    });

    if (missingDeps.length > 0) {
        let depsHtml = '';
        missingDeps.forEach(m => {
            depsHtml += `<div style="background:#fff3cd;padding:8px;border-radius:6px;margin:5px 0;font-size:13px;border-right:3px solid #d4a94b;text-align:right;">
                <b>${escapeHtml(m.table)}</b> مرتبط بـ:
                ${m.missing.map(d => `<code style="background:#fff;padding:1px 4px;border-radius:3px;font-size:11px;">${escapeHtml(d)}</code>`).join(' ')}
            </div>`;
        });

        const proceed = await Swal.fire({
            icon: 'warning',
            title: '⚠️ جداول مرتبطة مش مختارة',
            html: `
                <p style="text-align:right;font-size:14px;">الجداول التالية أساسية، لكن فيه أبناء مش مختارين — قد يسبب مشاكل في البيانات:</p>
                <div style="max-height:200px;overflow-y:auto;margin:10px 0;">${depsHtml}</div>
                <p style="margin-top:15px;color:#bf616a;font-size:13px;text-align:right;">
                    هل تريد المتابعة على أي حال؟
                </p>
            `,
            showCancelButton: true,
            confirmButtonText: 'نعم، امسح',
            cancelButtonText: 'إلغاء',
            confirmButtonColor: '#bf616a',
            cancelButtonColor: '#6c757d'
        });

        if (!proceed.isConfirmed) return;
    }

    const tablesDisplay = tablesData
        .flatMap(c => c.tables)
        .filter(t => selectedTables.has(t.name))
        .map(t => `• ${t.label || t.name}`)
        .join('<br>');

    let html = `
        <div style="text-align:right;">
            <p>سيتم تفريغ <b style="color:#bf616a;">${tablesArr.length}</b> جدول —
               حوالي <b style="color:#bf616a;">${totalRows.toLocaleString('en-EG')}</b> سجل سيتم حذفه نهائيًا.</p>
            <div style="max-height:180px;overflow-y:auto;background:#f9fafb;padding:12px;border-radius:8px;margin:10px 0;font-size:13px;border:1px solid #e5e7eb;line-height:1.7;">
                ${tablesDisplay}
            </div>
            ${criticalSelected.length > 0 ? `
                <div style="background:#fee2e2;padding:12px;border-radius:8px;border-right:4px solid #dc2626;margin-top:10px;">
                    <b style="color:#991b1b;">⚠️ تحذير حرج:</b>
                    <p style="color:#991b1b;font-size:13px;margin-top:5px;">
                        حددت بيانات حساسة (حسابات المستخدمين أو الموظفين) — ستفقد الوصول للنظام.
                        ستحتاج <b>إعادة تشغيل التطبيق</b> لإعادة إنشاء مستخدم root.
                    </p>
                </div>
            ` : ''}
            <p style="margin-top:15px;color:#666;font-size:13px;">
                للتأكيد النهائي، اكتب <code style="background:#f0f0f0;padding:2px 6px;border-radius:4px;direction:ltr;">TRUNCATE</code>:
            </p>
            <input id="swal-truncate-confirm" class="swal2-input"
                   placeholder="TRUNCATE"
                   style="text-align:center;font-weight:bold;direction:ltr;">
        </div>
    `;

    const result = await Swal.fire({
        title: '⚠️ تأكيد التفريغ',
        html,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'نعم، فرّغ الآن',
        cancelButtonText: 'إلغاء',
        confirmButtonColor: '#bf616a',
        cancelButtonColor: '#6c757d',
        preConfirm: () => {
            const v = document.getElementById('swal-truncate-confirm').value.trim();
            if (v !== 'TRUNCATE') {
                Swal.showValidationMessage('اكتب TRUNCATE بحروف كبيرة');
                return false;
            }
            return true;
        }
    });

    if (!result.isConfirmed) return;

    try {
        Swal.fire({
            title: 'جاري التفريغ...',
            html: `يتم تفريغ ${tablesArr.length} جدول، يرجى الانتظار`,
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        const res = await App.fetch(`${MAINT_API}/truncate`, {
            method: 'POST',
            body: JSON.stringify({ tables: tablesArr })
        });

        await Swal.fire({
            icon: 'success',
            title: '✅ تم التفريغ',
            html: `
                <p>تم تفريغ <b>${res.tablesCount}</b> جدول</p>
                <p style="color:#666;font-size:13px;">تم تحرير <b>${(res.totalRowsFreed || 0).toLocaleString('en-EG')}</b> سجل</p>
                <p style="color:#666;font-size:13px;">المدة: ${res.durationMs}ms</p>
                ${criticalSelected.length > 0 ? `
                    <p style="margin-top:10px;color:#991b1b;font-size:13px;background:#fee2e2;padding:8px;border-radius:6px;">
                        ⚠️ تم تفريغ بيانات حساسة — أعد تشغيل التطبيق لإعادة إنشاء مستخدم root.
                    </p>
                ` : ''}
            `
        });

        loadStats();
        loadTables();
        loadTablesSelection();
    } catch (err) {
        Swal.fire('فشل', err.message, 'error');
    }
}

/* ═══ Helpers ═══ */
function humanBytes(b) {
    if (b == null) return '—';
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    if (b < 1024 ** 3) return (b / 1024 / 1024).toFixed(2) + ' MB';
    return (b / 1024 ** 3).toFixed(2) + ' GB';
}