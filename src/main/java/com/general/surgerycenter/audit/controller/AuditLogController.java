package com.general.surgerycenter.audit.controller;

import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.audit.entity.AuditLog;
import com.general.surgerycenter.audit.repository.AuditLogRepository;
import com.general.surgerycenter.audit.service.AuditService;
import com.general.surgerycenter.user.entity.UserRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/audit-logs")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AuditLogController {

    private final AuditLogRepository repo;
    private final AuditService auditService;

    // ═══════════════════════════════════════════════════════
    //  Search
    // ═══════════════════════════════════════════════════════
    @GetMapping("/search")
    public ResponseEntity<Page<AuditLog>> search(
            @RequestParam(required = false) UserRole role,
            @RequestParam(required = false) Integer userId,
            @RequestParam(required = false) AuditAction action,
            @RequestParam(required = false) String entityType,
            @RequestParam(required = false) Integer entityId,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
            @RequestParam(required = false) Boolean success,
            @PageableDefault(size = 50, sort = "createdAt",
                    direction = Sort.Direction.DESC) Pageable pageable) {

        LocalDateTime fromDt = from == null ? null : from.atStartOfDay();
        LocalDateTime toDt   = to   == null ? null : to.atTime(23, 59, 59);

        return ResponseEntity.ok(repo.search(
                role, userId, action, entityType, entityId,
                fromDt, toDt, success, pageable));
    }

    // ═══════════════════════════════════════════════════════
    //  Single
    // ═══════════════════════════════════════════════════════
    @GetMapping("/{id}")
    public ResponseEntity<AuditLog> getOne(@PathVariable Long id) {
        return repo.findById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    // ═══════════════════════════════════════════════════════
    //  Stats
    // ═══════════════════════════════════════════════════════
    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getStats(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {

        LocalDateTime fromDt = from == null ? LocalDate.now().atStartOfDay() : from.atStartOfDay();
        LocalDateTime toDt   = to   == null ? LocalDate.now().atTime(23, 59, 59) : to.atTime(23, 59, 59);

        var all = repo.search(null, null, null, null, null, fromDt, toDt, null,
                Pageable.ofSize(10000)).getContent();

        Map<String, Object> perRole = new LinkedHashMap<>();
        for (UserRole role : new UserRole[]{UserRole.ADMIN, UserRole.RECEPTIONIST,
                UserRole.STOREKEEPER, UserRole.ACCOUNTANT}) {
            var list = all.stream()
                    .filter(l -> l.getRole() == role)
                    .toList();
            long total = list.size();
            long success = list.stream().filter(l -> Boolean.TRUE.equals(l.getSuccess())).count();
            perRole.put(role.name(), Map.of(
                    "total", total,
                    "success", success,
                    "failed", total - success
            ));
        }

        long totalAll = all.size();
        long successAll = all.stream().filter(l -> Boolean.TRUE.equals(l.getSuccess())).count();

        return ResponseEntity.ok(Map.of(
                "perRole", perRole,
                "overall", Map.of(
                        "total", totalAll,
                        "success", successAll,
                        "failed", totalAll - successAll
                )
        ));
    }

    // ═══════════════════════════════════════════════════════
    //  ✨ جديد: عدّاد السجلات قبل تاريخ
    // ═══════════════════════════════════════════════════════
    @GetMapping("/count")
    public ResponseEntity<Map<String, Object>> count(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate before) {

        long count;
        if (before != null) {
            count = repo.countByCreatedAtBefore(before.atStartOfDay());
        } else {
            count = repo.count();
        }

        return ResponseEntity.ok(Map.of("count", count));
    }

    // ═══════════════════════════════════════════════════════
    //  ✨ جديد: تفريغ السجلات
    // ═══════════════════════════════════════════════════════
    @DeleteMapping("/cleanup")
    @Transactional
    public ResponseEntity<Map<String, Object>> cleanup(
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate before,
            @RequestParam(defaultValue = "false") Boolean confirmAll) {

        // ═══ Safety check ═══
        if (before == null && !Boolean.TRUE.equals(confirmAll)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "message",
                    "يجب تحديد تاريخ 'before' أو تأكيد حذف الكل بـ confirmAll=true"
            ));
        }

        int deleted;
        String scope;

        if (before != null) {
            LocalDateTime cutoff = before.atStartOfDay();
            deleted = repo.deleteOlderThan(cutoff);
            scope = "الأقدم من " + before;
        } else {
            deleted = repo.deleteAllLogs();
            scope = "كل السجلات";
        }

        // ✅ سجّل عملية التفريغ نفسها (بتتنفذ async في transaction منفصلة)
        auditService.log(AuditLog.builder()
                .action(AuditAction.HARD_DELETE)
                .entityType("AuditLog")
                .description("تفريغ سجل العمليات — " + scope + " — " + deleted + " سجل محذوف")
                .success(true)
                .build());

        return ResponseEntity.ok(Map.of(
                "deleted", deleted,
                "scope", scope,
                "message", "تم حذف " + deleted + " سجل بنجاح"
        ));
    }
}