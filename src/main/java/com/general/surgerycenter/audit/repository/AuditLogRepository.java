package com.general.surgerycenter.audit.repository;

import com.general.surgerycenter.audit.entity.AuditAction;
import com.general.surgerycenter.audit.entity.AuditLog;
import com.general.surgerycenter.user.entity.UserRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface AuditLogRepository extends JpaRepository<AuditLog, Long> {

    boolean existsByUserId(Integer userId);

    @Query("""
            SELECT a FROM AuditLog a
            WHERE (:role     IS NULL OR a.role       = :role)
              AND (:userId   IS NULL OR a.userId     = :userId)
              AND (:action   IS NULL OR a.action     = :action)
              AND (:entity   IS NULL OR a.entityType = :entity)
              AND (:entityId IS NULL OR a.entityId   = :entityId)
              AND (:from     IS NULL OR a.createdAt >= :from)
              AND (:to       IS NULL OR a.createdAt <= :to)
              AND (:success  IS NULL OR a.success    = :success)
            """)
    Page<AuditLog> search(@Param("role")     UserRole role,
                          @Param("userId")   Integer userId,
                          @Param("action")   AuditAction action,
                          @Param("entity")   String entityType,
                          @Param("entityId") Integer entityId,
                          @Param("from")     LocalDateTime from,
                          @Param("to")       LocalDateTime to,
                          @Param("success")  Boolean success,
                          Pageable pageable);

    // ═══════════════════════════════════════════════════════
    //  ✨ جديد: عدّاد + حذف
    // ═══════════════════════════════════════════════════════

    /** عدّ السجلات الأقدم من تاريخ معين */
    long countByCreatedAtBefore(LocalDateTime cutoff);

    /** حذف السجلات الأقدم من تاريخ معين */
    @Modifying
    @Query("DELETE FROM AuditLog a WHERE a.createdAt < :cutoff")
    int deleteOlderThan(@Param("cutoff") LocalDateTime cutoff);

    /** حذف كل السجلات */
    @Modifying
    @Query("DELETE FROM AuditLog a")
    int deleteAllLogs();
}