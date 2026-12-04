package com.general.surgerycenter.audit.aspect;

import com.general.surgerycenter.audit.entity.AuditLog;
import com.general.surgerycenter.audit.service.AuditService;
import com.general.surgerycenter.audit.util.RequestInfoExtractor;
import com.general.surgerycenter.config.SecurityUtils;
import com.general.surgerycenter.user.entity.UserRole;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

import java.lang.reflect.Method;

@Slf4j
@Aspect
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
@RequiredArgsConstructor
public class AuditAspect {

    private final AuditService auditService;
    private final SecurityUtils securityUtils;

    /**
     * Getters محتملة لاستخراج الـ entityId من الـ result (لعمليات CREATE)
     * بنجربهم بالترتيب لحد ما واحد ينجح
     */
    private static final String[] ID_GETTERS = {
            "getId",
            "getStaffId", "getDoctorId", "getPatientId", "getUserId",
            "getInvoiceId", "getItemId", "getBatchId", "getPurchaseId",
            "getSurgeryId", "getRoomId", "getLoanId", "getRepaymentId",
            "getSalaryId", "getEquipmentId", "getCustomerId",
            "getCategoryId", "getTypeId", "getUnitTypeId", "getAttendanceId",
            "getSpecializationId", "getSurgeryTypeId", "getMaintenanceId",
            "getDeductionId", "getPaymentId", "getAssignmentId", "getRecordId",
            "getLogId"
    };

    @Around("@annotation(auditable)")
    public Object around(ProceedingJoinPoint pjp, Auditable auditable) throws Throwable {
        long start = System.currentTimeMillis();
        Object result = null;
        Throwable thrown = null;

        try {
            result = pjp.proceed();           // ← نحتفظ بالـ result
            return result;
        } catch (Throwable t) {
            thrown = t;
            throw t;
        } finally {
            try {
                saveEntry(pjp, auditable, result, thrown,
                        System.currentTimeMillis() - start);
            } catch (Exception e) {
                log.warn("Audit aspect failed: {}", e.getMessage());
            }
        }
    }

    private void saveEntry(ProceedingJoinPoint pjp,
                           Auditable ann,
                           Object result,
                           Throwable thrown,
                           long durationMs) {

        AuditLog.AuditLogBuilder b = AuditLog.builder()
                .action(ann.action())
                .entityType(ann.entityType().isBlank()
                        ? inferEntityType(pjp)
                        : ann.entityType())
                .description(ann.description().isBlank() ? null : ann.description())
                .entityId(extractEntityId(pjp, ann, result))   // ← يستخرج من result
                .ipAddress(RequestInfoExtractor.clientIp())
                .userAgent(truncate(RequestInfoExtractor.userAgent(), 300))
                .success(thrown == null)
                .errorMessage(thrown == null ? null
                        : truncate(thrown.getClass().getSimpleName() + ": "
                        + thrown.getMessage(), 500))
                .durationMs(durationMs);

        // user + role
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated()
                && !"anonymousUser".equals(auth.getPrincipal())) {
            b.username(auth.getName());
            try { b.userId(securityUtils.getCurrentUserId()); } catch (Exception ignored) {}

            auth.getAuthorities().stream()
                    .map(a -> a.getAuthority())
                    .filter(a -> a.startsWith("ROLE_"))
                    .findFirst()
                    .ifPresent(a -> {
                        try {
                            b.role(UserRole.valueOf(a.substring(5)));
                        } catch (Exception ignored) {}
                    });
        }

        auditService.log(b.build());
    }

    private String inferEntityType(ProceedingJoinPoint pjp) {
        return pjp.getSignature().getDeclaringType().getSimpleName()
                .replace("Controller", "");
    }

    /**
     * ✅ يستخرج entityId من مكانين:
     *   1) من الـ path variable (idParam) — للـ UPDATE / DELETE
     *   2) من الـ result object (getters) — للـ CREATE
     */
    private Integer extractEntityId(ProceedingJoinPoint pjp,
                                    Auditable ann,
                                    Object result) {

        // ═══ 1) حاول من idParam (path variable) ═══
        if (!ann.idParam().isBlank()) {
            try {
                MethodSignature sig = (MethodSignature) pjp.getSignature();
                String[] names = sig.getParameterNames();
                Object[] args = pjp.getArgs();
                if (names != null) {
                    for (int i = 0; i < names.length; i++) {
                        if (names[i].equals(ann.idParam())
                                && args[i] instanceof Integer id) {
                            return id;
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        // ═══ 2) حاول من الـ result (للـ CREATE) ═══
        if (result == null) return null;

        // 2a) لو الـ result ResponseEntity — نفك الـ body
        Object target = result;
        if (result instanceof ResponseEntity<?> re && re.getBody() != null) {
            target = re.getBody();
        }

        // 2b) نجرب كل الـ getters
        for (String getter : ID_GETTERS) {
            try {
                Method m = target.getClass().getMethod(getter);
                Object v = m.invoke(target);
                if (v instanceof Integer i) return i;
                if (v instanceof Long l && l <= Integer.MAX_VALUE) {
                    return l.intValue();
                }
            } catch (NoSuchMethodException ignored) {
                // الجيتر مش موجود — نكمل
            } catch (Exception ignored) {
                // خطأ في الاستدعاء — نكمل
            }
        }

        return null;
    }

    private String truncate(String s, int max) {
        return s == null ? null : (s.length() <= max ? s : s.substring(0, max));
    }
}