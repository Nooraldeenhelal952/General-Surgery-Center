package com.general.surgerycenter.doctor.repository;

import com.general.surgerycenter.doctor.entity.Doctor;
import com.general.surgerycenter.doctor.entity.DoctorRole;
import com.general.surgerycenter.doctor.entity.DoctorWorkStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DoctorRepository extends JpaRepository<Doctor, Integer>,
        JpaSpecificationExecutor<Doctor> {

    Optional<Doctor> findByDoctorNationalID(String doctorNationalID);

    // ✅ تُستخدم في DoctorService.getAllActiveDoctors()
    @Query("SELECT d FROM Doctor d WHERE d.isActive = true")
    List<Doctor> findAllActive();

    // ✅ تُستخدم في DoctorService.getAvailableDoctorsBySpecialization()
    List<Doctor> findBySpecialization_IdAndIsActiveTrueAndWorkStatus(
            Integer specializationId, DoctorWorkStatus workStatus);

    // ✅ تُستخدم في DoctorService.getAvailableAnesthesiologists()
    List<Doctor> findByDoctorRoleAndIsActiveTrueAndWorkStatus(
            DoctorRole doctorRole, DoctorWorkStatus workStatus);

    // ✅ تُستخدم في SpecializationService.hardDeleteSpecialization()
    boolean existsBySpecialization_Id(Integer specializationId);

    // ═══════════════════════════════════════════════════════════════
    // ✨ NEW — Self-heal on startup
    //    يصلّح أي دكتور حالته BUSY وهميًا (مش مربوط بأي عملية فعلية):
    //      1. مش الجراح الأساسي لأي عملية PHASE_TWO
    //      2. ومش طبيب تخدير مسجّل في surgery_staff لعملية PHASE_TWO/THREE
    //    ملاحظة: نستخدم NOT EXISTS (مش NOT IN) لتجنّب NULL gotcha.
    //    clearAutomatically = true عشان نمسح الـ persistence context cache
    //    (آمن هنا لأننا في startup ومفيش أي pending changes).
    // ═══════════════════════════════════════════════════════════════
    @Modifying(clearAutomatically = true)
    @Query("UPDATE Doctor d SET d.workStatus = com.general.surgerycenter.doctor.entity.DoctorWorkStatus.AVAILABLE " +
            "WHERE d.workStatus = com.general.surgerycenter.doctor.entity.DoctorWorkStatus.BUSY " +
            "AND NOT EXISTS (SELECT s FROM Surgery s " +
            "  WHERE s.doctor.doctorId = d.doctorId " +
            "  AND s.phase = com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_TWO " +
            "  AND s.deleted = false) " +
            "AND NOT EXISTS (SELECT ss FROM SurgeryStaff ss " +
            "  WHERE ss.doctor.doctorId = d.doctorId " +
            "  AND ss.role = com.general.surgerycenter.surgery.entity.Roleinsurgery.ANESTHESIA_DOCTOR " +
            "  AND ss.surgery.phase IN (com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_TWO, " +
            "                           com.general.surgerycenter.surgery.entity.SurgeryPhase.PHASE_THREE) " +
            "  AND ss.surgery.deleted = false)")
    int healStaleBusyDoctors();
}