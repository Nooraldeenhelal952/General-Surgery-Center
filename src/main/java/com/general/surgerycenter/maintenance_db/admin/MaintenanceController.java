package com.general.surgerycenter.maintenance_db.admin;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.sql.ResultSet;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@RestController
@RequestMapping("/api/admin/maintenance")
// ✨ إصلاح #3: SUPER_ADMIN كمان
@PreAuthorize("hasAnyRole('ADMIN', 'SUPER_ADMIN')")
public class MaintenanceController {

    @PersistenceContext
    private EntityManager em;

    @Value("${spring.datasource.url}")
    private String dbUrl;

    // ✨ إصلاح #6: تحقق دفاعي من أسماء الجداول
    private static final Pattern SAFE_IDENTIFIER = Pattern.compile("^[A-Za-z0-9_]+$");

    // ✨ Cache للـ row counts — 30 ثانية TTL
    private static final Map<String, RowCountCache> ROW_COUNT_CACHE = new ConcurrentHashMap<>();
    private static final long CACHE_TTL_MS = 30_000;

    private record RowCountCache(long count, long timestamp) {}

    private long getExactRowCount(String tableName) {
        // ✨ إصلاح #6: دفاع ضد SQL injection
        if (tableName == null || !SAFE_IDENTIFIER.matcher(tableName).matches()) {
            log.warn("Unsafe table name for row count: {}", tableName);
            return 0L;
        }
        RowCountCache cached = ROW_COUNT_CACHE.get(tableName);
        if (cached != null && (System.currentTimeMillis() - cached.timestamp()) < CACHE_TTL_MS) {
            return cached.count();
        }
        try {
            Object count = em.createNativeQuery(
                    "SELECT COUNT(*) FROM `" + tableName + "`").getSingleResult();
            long c = ((Number) count).longValue();
            ROW_COUNT_CACHE.put(tableName, new RowCountCache(c, System.currentTimeMillis()));
            return c;
        } catch (Exception e) {
            log.warn("Failed to count rows for {}: {}", tableName, e.getMessage());
            return 0L;
        }
    }

    // ✨ إصلاح #4: إبطال كاش information_schema (MySQL 8+)
    private void invalidateInfoSchemaCache() {
        try {
            em.createNativeQuery("SET SESSION information_schema_stats_expiry = 0")
                    .executeUpdate();
        } catch (Exception e) {
            log.debug("information_schema_stats_expiry not supported (MySQL < 8)");
        }
    }

    // ═══════════════════════════════════════════════════════
    //  📊 إحصائيات عامة
    // ═══════════════════════════════════════════════════════
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> stats() {
        invalidateInfoSchemaCache();   // ✨
        String dbName = extractDbName();

        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                SELECT
                    COUNT(*) AS table_count,
                    COALESCE(SUM(data_length), 0) AS data_bytes,
                    COALESCE(SUM(index_length), 0) AS index_bytes,
                    COALESCE(SUM(data_length + index_length), 0) AS total_bytes
                FROM information_schema.tables
                WHERE table_schema = ?1
                """)
                .setParameter(1, dbName)
                .getResultList();

        Object[] r = rows.get(0);
        long totalBytes = ((Number) r[3]).longValue();
        long tableCount = ((Number) r[0]).longValue();

        @SuppressWarnings("unchecked")
        List<String> tables = em.createNativeQuery("""
                SELECT table_name FROM information_schema.tables
                WHERE table_schema = ?1 AND table_type = 'BASE TABLE'
                """)
                .setParameter(1, dbName)
                .getResultList();

        long totalRows = 0;
        for (String tName : tables) {
            totalRows += getExactRowCount(tName);
        }

        Map<String, Object> response = new HashMap<>();
        response.put("databaseName", dbName);
        response.put("tableCount", tableCount);
        response.put("totalRows", totalRows);
        response.put("dataSizeBytes", ((Number) r[1]).longValue());
        response.put("indexSizeBytes", ((Number) r[2]).longValue());
        response.put("totalSizeBytes", totalBytes);
        response.put("totalSizeHuman", humanSize(totalBytes));

        return ResponseEntity.ok(response);
    }

    // ═══════════════════════════════════════════════════════
    //  ✨ تفاصيل كل جدول
    // ═══════════════════════════════════════════════════════
    @GetMapping("/tables")
    public ResponseEntity<List<Map<String, Object>>> tables() {
        invalidateInfoSchemaCache();   // ✨
        String dbName = extractDbName();

        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery("""
                SELECT
                    table_name,
                    COALESCE(data_length, 0),
                    COALESCE(index_length, 0),
                    COALESCE(data_length + index_length, 0)
                FROM information_schema.tables
                WHERE table_schema = ?1 AND table_type = 'BASE TABLE'
                ORDER BY (data_length + index_length) DESC
                """)
                .setParameter(1, dbName)
                .getResultList();

        List<Map<String, Object>> result = new ArrayList<>();
        for (Object[] r : rows) {
            String tableName = r[0].toString();
            long rowCount = getExactRowCount(tableName);
            long total = ((Number) r[3]).longValue();

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("tableName", tableName);
            m.put("rowCount", rowCount);
            m.put("dataSizeBytes", ((Number) r[1]).longValue());
            m.put("indexSizeBytes", ((Number) r[2]).longValue());
            m.put("totalSizeBytes", total);
            m.put("totalSizeHuman", humanSize(total));
            result.add(m);
        }
        return ResponseEntity.ok(result);
    }

    // ═══════════════════════════════════════════════════════
    //  🔧 OPTIMIZE / ANALYZE / CHECK
    // ═══════════════════════════════════════════════════════
    @PostMapping("/optimize-all")
    public ResponseEntity<Map<String, Object>> optimizeAll() {
        return ResponseEntity.ok(runOnAll("OPTIMIZE TABLE"));
    }

    // ✨ إصلاح #1: قراءة نتيجة MySQL الحقيقية
    @PostMapping("/optimize/{tableName}")
    public ResponseEntity<Map<String, Object>> optimizeOne(@PathVariable String tableName) {
        if (!isValidTable(tableName)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "error", "اسم جدول غير صالح"
            ));
        }

        long start = System.currentTimeMillis();
        final boolean[] ok = { false };
        final String[] errMsg = { null };

        try {
            em.unwrap(org.hibernate.Session.class).doWork(connection -> {
                try (Statement stmt = connection.createStatement()) {
                    stmt.setQueryTimeout(600);   // ✨ 10 دقائق حد أقصى
                    boolean hasRs = stmt.execute("OPTIMIZE TABLE `" + tableName + "`");
                    if (hasRs) {
                        try (ResultSet rs = stmt.getResultSet()) {
                            if (rs != null) {
                                while (rs.next()) {
                                    String msgType = rs.getString("Msg_type");
                                    String msgText = rs.getString("Msg_text");
                                    if ("error".equalsIgnoreCase(msgType)) {
                                        errMsg[0] = msgText;
                                    } else if ("status".equalsIgnoreCase(msgType)
                                            && "OK".equalsIgnoreCase(msgText)) {
                                        ok[0] = true;
                                    }
                                }
                            }
                        }
                    } else {
                        ok[0] = true;
                    }
                }
            });

            long duration = System.currentTimeMillis() - start;

            if (errMsg[0] != null) {
                log.error("OPTIMIZE {} failed: {}", tableName, errMsg[0]);
                return ResponseEntity.internalServerError().body(Map.of(
                        "success", false,
                        "table", tableName,
                        "error", errMsg[0],
                        "durationMs", duration
                ));
            }
            if (!ok[0]) {
                return ResponseEntity.internalServerError().body(Map.of(
                        "success", false,
                        "table", tableName,
                        "error", "MySQL لم يُرجع حالة OK",
                        "durationMs", duration
                ));
            }

            log.info("OPTIMIZE {} — done in {}ms", tableName, duration);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "table", tableName,
                    "durationMs", duration
            ));
        } catch (Exception e) {
            log.error("OPTIMIZE {} failed", tableName, e);
            return ResponseEntity.internalServerError().body(Map.of(
                    "success", false,
                    "table", tableName,
                    "error", e.getMessage() == null ? "خطأ غير معروف" : e.getMessage()
            ));
        }
    }

    @PostMapping("/analyze-all")
    public ResponseEntity<Map<String, Object>> analyzeAll() {
        return ResponseEntity.ok(runOnAll("ANALYZE TABLE"));
    }

    @PostMapping("/check-all")
    public ResponseEntity<Map<String, Object>> checkAll() {
        return ResponseEntity.ok(runOnAll("CHECK TABLE"));
    }

    // ═══════════════════════════════════════════════════════
    //  ✨ جداول التفريغ الانتقائي
    // ═══════════════════════════════════════════════════════
    @GetMapping("/tables-with-data")
    public ResponseEntity<Map<String, Object>> tablesWithData() {
        invalidateInfoSchemaCache();   // ✨
        String dbName = extractDbName();

        @SuppressWarnings("unchecked")
        List<String> tables = em.createNativeQuery("""
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = ?1 AND table_type = 'BASE TABLE'
                """)
                .setParameter(1, dbName)
                .getResultList();

        Map<String, Long> counts = new HashMap<>();
        for (String tName : tables) {
            counts.put(tName, getExactRowCount(tName));
        }

        // ✨ إصلاح #2: Map<String, List<Map<String, Object>>> لدعم dependencies
        Map<String, List<Map<String, Object>>> categories = new LinkedHashMap<>();

        categories.put("بيانات المرضى", List.of(
                entry("patients", "المرضى", "low"),
                entry("patient_allergies", "حساسية المرضى", "low"),
                entry("patient_chronic_diseases", "الأمراض المزمنة", "low"),
                entry("patient_emergency_contact", "جهات طوارئ المرضى", "low")
        ));

        categories.put("بيانات العمليات", List.of(
                parent("surgeries", "العمليات الجراحية", List.of(
                        "surgery_staff", "surgery_doctors", "patient_invoice",
                        "patient_vip_payment", "doctor_center_dues", "export_invoice"
                )),
                entry("surgery_staff", "طاقم العمليات", "low"),
                entry("surgery_doctors", "أطباء العمليات", "low"),
                entry("shift_logs", "سجلات الورديات", "low")
        ));

        categories.put("الفواتير والمدفوعات", List.of(
                entry("patient_invoice", "فواتير المرضى", "low"),
                entry("patient_vip_payment", "مدفوعات VIP", "low"),
                entry("doctor_center_dues", "مستحقات الأطباء", "low"),
                entry("doctor_dues_payment", "مدفوعات مستحقات الأطباء", "low"),
                parent("export_invoice", "فواتير الصرف", List.of(
                        "export_invoice_item", "export_invoice_equipment", "export_batch_deduction"
                )),
                entry("export_invoice_item", "أصناف فواتير الصرف", "low"),
                entry("export_invoice_equipment", "أجهزة فواتير الصرف", "low"),
                entry("export_batch_deduction", "خصومات دفعات الصرف", "low")
        ));

        categories.put("المخزون والمشتريات", List.of(
                parent("item_batch", "دفعات الأصناف", List.of(
                        "inventory", "purchase_invoice_item", "export_batch_deduction"
                )),
                entry("inventory", "حركات المخزون", "low"),
                parent("purchase_invoice", "فواتير الشراء", List.of("purchase_invoice_item")),
                entry("purchase_invoice_item", "أصناف فواتير الشراء", "low")
        ));

        categories.put("الموظفين والرواتب", List.of(
                entry("staff_salaries", "رواتب الموظفين", "low"),
                entry("staff_attendance", "حضور الموظفين", "low"),
                entry("staff_loan", "سلف الموظفين", "low"),
                entry("loan_repayment", "سدادات السلف", "low")
        ));

        categories.put("الأطباء والعملاء", List.of(
                entry("doctors", "الأطباء", "low"),
                entry("customers", "العملاء", "low")
        ));

        categories.put("الصيانة", List.of(
                entry("maintenances", "الصيانات", "low"),
                entry("maintenance_records", "سجلات الصيانة", "low")
        ));

        // ✨ إصلاح #8: patient_invoice_backup
        categories.put("السجلات", List.of(
                entry("audit_log", "سجل العمليات", "low"),
                entry("patient_invoice_backup", "نسخة احتياطية للفواتير", "low")
        ));

        categories.put("المرجعيات (حذر)", List.of(
                entry("specializations", "التخصصات", "medium"),
                entry("surgery_types", "أنواع العمليات", "medium"),
                entry("job_titles", "المسميات الوظيفية", "medium"),
                entry("item_category", "فئات الأصناف", "medium"),
                entry("item_type", "أنواع الأصناف", "medium"),
                entry("unit_type", "وحدات القياس", "medium"),
                entry("room_price_settings", "أسعار الغرف", "medium"),
                entry("maintenance_types", "أنواع الصيانة", "medium")
        ));

        categories.put("⚠️ بيانات حساسة", List.of(
                entry("user_accounts", "حسابات المستخدمين", "high"),
                entry("staff", "الموظفين", "high"),
                entry("rooms", "الغرف", "high"),
                entry("item", "الأصناف", "high"),
                entry("equipment", "الأجهزة", "high")
        ));

        List<Map<String, Object>> result = new ArrayList<>();
        for (Map.Entry<String, List<Map<String, Object>>> catEntry : categories.entrySet()) {
            List<Map<String, Object>> tablesInCat = new ArrayList<>();

            for (Map<String, Object> def : catEntry.getValue()) {
                String name = (String) def.get("name");
                if (!counts.containsKey(name)) continue;

                Map<String, Object> t = new HashMap<>();
                t.put("name", name);
                t.put("label", def.get("label"));
                t.put("rowCount", counts.get(name));
                t.put("danger", def.get("danger"));
                t.put("defaultSelected", "low".equals(def.get("danger")));

                // ✨ نسخ الحقول الإضافية (isParent, dependencies)
                if (def.containsKey("isParent")) {
                    t.put("isParent", def.get("isParent"));
                    t.put("dependencies", def.get("dependencies"));
                }
                tablesInCat.add(t);
            }

            if (!tablesInCat.isEmpty()) {
                Map<String, Object> c = new HashMap<>();
                c.put("name", catEntry.getKey());
                c.put("tables", tablesInCat);
                result.add(c);
            }
        }

        return ResponseEntity.ok(Map.of("categories", result));
    }

    // ✨ entry بدون dependencies
    private Map<String, Object> entry(String name, String label, String danger) {
        Map<String, Object> m = new HashMap<>();
        m.put("name", name);
        m.put("label", label);
        m.put("danger", danger);
        return m;
    }

    // ✨ entry مع dependencies (جدول أساسي)
    private Map<String, Object> parent(String name, String label, List<String> deps) {
        Map<String, Object> m = entry(name, label, "low");
        m.put("isParent", true);
        m.put("dependencies", deps);
        return m;
    }

    // ═══════════════════════════════════════════════════════
    //  ✨ تفريغ الجداول المختارة
    // ═══════════════════════════════════════════════════════
    // ✨ إصلاح #5: شيلنا @Transactional (TRUNCATE مش rollback-able)
    @PostMapping("/truncate")
    public ResponseEntity<Map<String, Object>> truncateTables(@RequestBody Map<String, Object> body) {
        @SuppressWarnings("unchecked")
        List<String> requested = (List<String>) body.get("tables");

        if (requested == null || requested.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "لم يتم تحديد أي جداول"
            ));
        }

        List<String> validTables = getAllTableNames();
        List<String> tablesToTruncate = new ArrayList<>();
        List<String> skipped = new ArrayList<>();

        for (String t : requested) {
            if (t != null && validTables.contains(t)) {
                tablesToTruncate.add(t);
            } else {
                skipped.add(String.valueOf(t));
            }
        }

        if (tablesToTruncate.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "لا توجد جداول صالحة للتفريغ"
            ));
        }

        long start = System.currentTimeMillis();

        Map<String, Long> rowsBeforeMap = new LinkedHashMap<>();
        for (String table : tablesToTruncate) {
            rowsBeforeMap.put(table, getExactRowCount(table));
        }

        List<String> truncated = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        em.unwrap(org.hibernate.Session.class).doWork(connection -> {
            boolean fkDisabled = false;
            try (Statement stmt = connection.createStatement()) {
                stmt.execute("SET FOREIGN_KEY_CHECKS = 0");
                fkDisabled = true;

                for (String table : tablesToTruncate) {
                    try {
                        stmt.execute("TRUNCATE TABLE `" + table + "`");
                        truncated.add(table);
                        log.info("TRUNCATE {} — done", table);
                    } catch (Exception e) {
                        errors.add(table + ": " + e.getMessage());
                        log.warn("Failed to truncate {}: {}", table, e.getMessage());
                    }
                }
            } finally {
                if (fkDisabled) {
                    try (Statement stmt2 = connection.createStatement()) {
                        stmt2.execute("SET FOREIGN_KEY_CHECKS = 1");
                    } catch (Exception e) {
                        log.error("CRITICAL: Failed to re-enable FK checks", e);
                    }
                }
            }
        });

        truncated.forEach(ROW_COUNT_CACHE::remove);

        long totalRowsFreed = 0;
        for (String t : truncated) {
            totalRowsFreed += rowsBeforeMap.getOrDefault(t, 0L);
        }

        long duration = System.currentTimeMillis() - start;

        Map<String, Object> res = new HashMap<>();
        res.put("success", errors.isEmpty());
        res.put("tablesCount", truncated.size());
        res.put("totalRowsFreed", totalRowsFreed);
        res.put("durationMs", duration);
        res.put("truncated", truncated);
        res.put("skipped", skipped);
        if (!errors.isEmpty()) {
            res.put("errors", errors);
        }
        res.put("message", "تم تفريغ " + truncated.size() + " جدول (" + totalRowsFreed + " سجل)");
        return ResponseEntity.ok(res);
    }

    // ═══════════════════════════════════════════════════════
    //  🔥 مسح شامل — KEEP_TABLES (15 جدول)
    // ═══════════════════════════════════════════════════════
    // ✨ إصلاح #5: شيلنا @Transactional
    @PostMapping("/reset-transactional")
    public ResponseEntity<Map<String, Object>> resetTransactional(
            @RequestParam(defaultValue = "false") Boolean confirmReset) {

        if (!Boolean.TRUE.equals(confirmReset)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "يجب تأكيد العملية بـ confirmReset=true"
            ));
        }

        java.util.Set<String> KEEP_TABLES = java.util.Set.of(
                "user_accounts", "staff", "rooms", "item", "equipment",
                "item_category", "item_type", "unit_type",
                "job_titles", "room_price_settings",
                "specializations", "surgery_types", "doctors",
                "maintenance_types", "staff_salaries"
        );

        List<String> allTables = getAllTableNames();
        List<String> tablesToTruncate = allTables.stream()
                .filter(t -> !KEEP_TABLES.contains(t))
                .toList();

        if (tablesToTruncate.isEmpty()) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "tablesCount", 0,
                    "totalRowsFreed", 0,
                    "keptTables", List.copyOf(KEEP_TABLES),
                    "message", "لا توجد جداول للمسح"
            ));
        }

        long start = System.currentTimeMillis();

        Map<String, Long> rowsBefore = new LinkedHashMap<>();
        for (String table : tablesToTruncate) {
            rowsBefore.put(table, getExactRowCount(table));
        }

        List<String> truncated = new ArrayList<>();
        List<String> errors = new ArrayList<>();

        em.unwrap(org.hibernate.Session.class).doWork(connection -> {
            boolean fkDisabled = false;
            try (Statement stmt = connection.createStatement()) {
                stmt.execute("SET FOREIGN_KEY_CHECKS = 0");
                fkDisabled = true;

                for (String table : tablesToTruncate) {
                    try {
                        stmt.execute("TRUNCATE TABLE `" + table + "`");
                        truncated.add(table);
                        log.info("RESET-TX TRUNCATE {} — done", table);
                    } catch (Exception e) {
                        errors.add(table + ": " + e.getMessage());
                        log.warn("Failed to truncate {}: {}", table, e.getMessage());
                    }
                }
            } finally {
                if (fkDisabled) {
                    try (Statement stmt2 = connection.createStatement()) {
                        stmt2.execute("SET FOREIGN_KEY_CHECKS = 1");
                    } catch (Exception e) {
                        log.error("CRITICAL: Failed to re-enable FK checks", e);
                    }
                }
            }
        });

        truncated.forEach(ROW_COUNT_CACHE::remove);

        long totalFreed = truncated.stream()
                .mapToLong(t -> rowsBefore.getOrDefault(t, 0L))
                .sum();

        long duration = System.currentTimeMillis() - start;

        Map<String, Object> res = new HashMap<>();
        res.put("success", errors.isEmpty());
        res.put("tablesCount", truncated.size());
        res.put("totalRowsFreed", totalFreed);
        res.put("durationMs", duration);
        res.put("truncated", truncated);
        res.put("keptTables", List.copyOf(KEEP_TABLES));
        if (!errors.isEmpty()) res.put("errors", errors);
        res.put("message", "تم مسح " + truncated.size() + " جدول (" + totalFreed + " سجل)");

        log.warn("RESET-TX completed: {} tables, {} rows in {}ms",
                truncated.size(), totalFreed, duration);

        return ResponseEntity.ok(res);
    }

    // ═══════════════════════════════════════════════════════
    //  Helpers
    // ═══════════════════════════════════════════════════════
    // ✨ إصلاح #1: قراءة Msg_type + timeout
    private Map<String, Object> runOnAll(String command) {
        List<String> tables = getAllTableNames();
        long start = System.currentTimeMillis();
        int success = 0, failed = 0;
        List<Map<String, Object>> errors = new ArrayList<>();

        for (String table : tables) {
            final String sql = command + " `" + table + "`";
            final boolean[] ok = { false };
            final String[] errMsg = { null };

            try {
                em.unwrap(org.hibernate.Session.class).doWork(connection -> {
                    try (Statement stmt = connection.createStatement()) {
                        stmt.setQueryTimeout(600);
                        boolean hasRs = stmt.execute(sql);
                        if (hasRs) {
                            try (ResultSet rs = stmt.getResultSet()) {
                                if (rs != null) {
                                    boolean sawAnyRow = false;
                                    while (rs.next()) {
                                        sawAnyRow = true;
                                        String msgType = rs.getString("Msg_type");
                                        String msgText = rs.getString("Msg_text");
                                        if ("error".equalsIgnoreCase(msgType)) {
                                            errMsg[0] = msgText;
                                        } else if ("status".equalsIgnoreCase(msgType)
                                                && "OK".equalsIgnoreCase(msgText)) {
                                            ok[0] = true;
                                        }
                                    }
                                    if (!sawAnyRow) ok[0] = true;
                                }
                            }
                        } else {
                            ok[0] = true;
                        }
                    }
                });

                if (ok[0] && errMsg[0] == null) {
                    success++;
                } else {
                    failed++;
                    Map<String, Object> err = new HashMap<>();
                    err.put("table", table);
                    err.put("error", errMsg[0] != null ? errMsg[0] : "MySQL لم يُرجع حالة OK");
                    errors.add(err);
                    log.warn("{} {} — FAILED: {}", command, table, errMsg[0]);
                }
            } catch (Exception e) {
                failed++;
                Map<String, Object> err = new HashMap<>();
                err.put("table", table);
                err.put("error", e.getMessage() == null ? "خطأ غير معروف" : e.getMessage());
                errors.add(err);
                log.error("{} {} — EXCEPTION", command, table, e);
            }
        }

        long duration = System.currentTimeMillis() - start;
        log.info("{} — done. {} ok, {} failed in {}ms", command, success, failed, duration);

        Map<String, Object> res = new HashMap<>();
        res.put("command", command);
        res.put("total", tables.size());
        res.put("success", success);
        res.put("failed", failed);
        res.put("durationMs", duration);
        res.put("errors", errors);
        return res;
    }

    @SuppressWarnings("unchecked")
    private List<String> getAllTableNames() {
        String dbName = extractDbName();
        return em.createNativeQuery("""
                SELECT table_name FROM information_schema.tables
                WHERE table_schema = ?1 AND table_type = 'BASE TABLE'
                """)
                .setParameter(1, dbName)
                .getResultList();
    }

    private boolean isValidTable(String tableName) {
        return tableName != null && SAFE_IDENTIFIER.matcher(tableName).matches()
                && getAllTableNames().contains(tableName);
    }

    private String extractDbName() {
        Matcher m = Pattern.compile("//[^/]+/([^?;]+)").matcher(dbUrl);
        if (m.find()) return m.group(1);
        throw new IllegalStateException("Cannot extract DB name from: " + dbUrl);
    }

    private String humanSize(long bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return String.format("%.1f KB", bytes / 1024.0);
        if (bytes < 1024L * 1024 * 1024) return String.format("%.2f MB", bytes / (1024.0 * 1024));
        return String.format("%.2f GB", bytes / (1024.0 * 1024 * 1024));
    }
}