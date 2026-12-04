package com.general.surgerycenter.surgery.repository;

import com.general.surgerycenter.surgery.dto.SurgerySummaryDTO;
import com.general.surgerycenter.surgery.entity.Surgery;
import com.general.surgerycenter.surgery.entity.SurgeryPhase;
import com.general.surgerycenter.surgery.entity.SurgeryStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

@Repository
public interface SurgeryRepository extends JpaRepository<Surgery, Integer>,
        JpaSpecificationExecutor<Surgery> {

    List<Surgery> findBySurgeryStatusNotIn(List<SurgeryStatus> statuses);
    List<Surgery> findBySurgeryStatus(SurgeryStatus status);

    @EntityGraph(attributePaths = {
            "doctor", "patient", "operationRoom",
            "recoveryRoom", "surgeryType", "anesthesiaType", "createdBy"
    })
    Page<Surgery> findBySurgeryStatusNotIn(List<SurgeryStatus> statuses, Pageable pageable);

    @EntityGraph(attributePaths = {
            "doctor", "patient", "operationRoom",
            "recoveryRoom", "surgeryType", "anesthesiaType", "createdBy"
    })
    @Query("SELECT s FROM Surgery s " +
            "WHERE s.surgeryStatus NOT IN :statuses " +
            "AND s.deleted = false")
    Page<Surgery> findActiveByStatusNotIn(
            @Param("statuses") List<SurgeryStatus> statuses,
            Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {
            "doctor", "patient", "operationRoom",
            "recoveryRoom", "surgeryType", "anesthesiaType", "createdBy"
    })
    Page<Surgery> findAll(@Nullable Specification<Surgery> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {
            "doctor", "patient", "operationRoom",
            "recoveryRoom", "surgeryType", "anesthesiaType", "createdBy"
    })
    Optional<Surgery> findById(Integer id);

    boolean existsBySurgeryType_SurgeryTypeId(Integer surgeryTypeId);
    boolean existsByOperationRoom_RoomId(Integer roomId);
    boolean existsByRecoveryRoom_RoomId(Integer roomId);

    boolean existsByPatient_PatientID(Integer patientId);
    long countByPatient_PatientID(Integer patientId);

    // ✨ جديد — self-heal في startSurgery: تحقق من الجداول الحقيقية بدل الـ cached status
    boolean existsByDoctorDoctorIdAndPhaseAndDeletedFalse(
            Integer doctorId, SurgeryPhase phase);

    boolean existsByOperationRoomRoomIdAndPhaseAndDeletedFalse(
            Integer roomId, SurgeryPhase phase);

    // ═══════════════════════════════════════════════════════════
    //  ✨ جديد — Bulk delete by id (يتفادى TransientObjectException)
    //     clearAutomatically + flushAutomatically لتفريغ الـ persistence context
    // ═══════════════════════════════════════════════════════════
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM Surgery s WHERE s.surgeryId = :id")
    void deleteByIdBulk(@Param("id") Integer id);

    @Query("SELECT COUNT(s) > 0 FROM Surgery s " +
            "WHERE s.surgeryType.surgeryTypeId = :surgeryTypeId " +
            "AND s.deleted = false")
    boolean existsActiveBySurgeryTypeId(@Param("surgeryTypeId") Integer surgeryTypeId);

    @Query("""
        SELECT COUNT(s) > 0 FROM Surgery s
        WHERE s.operationRoom.roomId = :roomId
          AND s.surgeryDate = :date
          AND s.phase IN (com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_ONE,
                          com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_TWO)
          AND s.deleted = false
    """)
    boolean isRoomBusyOnDate(@Param("roomId") Integer roomId,
                             @Param("date") LocalDate date);

    @Query("""
        SELECT COUNT(s) > 0 FROM Surgery s
        WHERE s.doctor.doctorId = :doctorId
          AND s.surgeryDate = :date
          AND s.phase IN (com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_ONE,
                          com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_TWO)
          AND s.deleted = false
    """)
    boolean isDoctorBusyOnDate(@Param("doctorId") Integer doctorId,
                               @Param("date") LocalDate date);

    /**
     * ✅ ملاحظة:
     * تمت إضافة شرط استبعاد أي عملية يكون جراحها الأساسي طبيب تخدير
     * (doctorRole = ANESTHESIOLOGIST) حتى لا تظهر في أي مرحلة.
     * هذا يمنع العمليات القديمة أو الشاذة من الظهور.
     */
    @Query("""
        SELECT new com.general.surgerycenter.surgery.dto.SurgerySummaryDTO(
            s.surgeryId,
            p.patientFullName,
            d.doctorFullName,
            st.surgeryTypeName,
            opr.roomNumber,
            rr.roomNumber,
            s.surgeryDate,
            s.surgeryStatus,
            s.phase,
            s.cancelReason,
            s.notes,
            s.deleted,
            cu.username,
            at.surgeryTypeName
        )
        FROM Surgery s
        LEFT JOIN s.patient p
        LEFT JOIN s.doctor d
        LEFT JOIN s.surgeryType st
        LEFT JOIN s.operationRoom opr
        LEFT JOIN s.recoveryRoom rr
        LEFT JOIN s.createdBy cu
        LEFT JOIN s.anesthesiaType at
        WHERE s.phase IN :phases
          AND d.doctorRole <> com.general.surgerycenter.doctor.entity.DoctorRole.ANESTHESIOLOGIST
          AND (:showDeleted = true OR s.deleted = false)
          AND (:surgeryId IS NULL OR s.surgeryId = :surgeryId)
          AND (:patientName IS NULL OR LOWER(p.patientFullName) LIKE LOWER(CONCAT('%', :patientName, '%')))
          AND (:doctorName IS NULL OR LOWER(d.doctorFullName) LIKE LOWER(CONCAT('%', :doctorName, '%')))
        ORDER BY s.surgeryDate DESC, s.surgeryId DESC
    """)
    Page<SurgerySummaryDTO> findSummariesByPhases(
            @Param("phases") List<SurgeryPhase> phases,
            @Param("showDeleted") boolean showDeleted,
            @Param("surgeryId") Integer surgeryId,
            @Param("patientName") String patientName,
            @Param("doctorName") String doctorName,
            Pageable pageable);

    boolean existsByOperationRoom_RoomIdOrRecoveryRoom_RoomId(Integer opRoomId, Integer recRoomId);

    /**
     * ✨ جديد: إخفاء/إظهار عملية من شاشة الصرف
     */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Surgery s SET s.hiddenFromDispense = :hidden WHERE s.surgeryId = :surgeryId")
    void setHiddenFromDispense(@Param("surgeryId") Integer surgeryId,
                               @Param("hidden") Boolean hidden);
}