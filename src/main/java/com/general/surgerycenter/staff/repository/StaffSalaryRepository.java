package com.general.surgerycenter.staff.repository;

import com.general.surgerycenter.staff.entity.StaffSalary;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface StaffSalaryRepository extends JpaRepository<StaffSalary, Integer> {

    // ═══════════════════════════════════════════════════════════
    //  الراتب الساري في تاريخ معين (الأحدث بـ effectiveDate <= date)
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT s FROM StaffSalary s
        WHERE s.staff.staffId = :staffId
          AND s.effectiveDate <= :date
        ORDER BY s.effectiveDate DESC, s.staffSalaryId DESC
    """)
    List<StaffSalary> findEffectiveSalaries(
            @Param("staffId") Integer staffId,
            @Param("date") LocalDate date,
            org.springframework.data.domain.Pageable pageable);

    // ═══════════════════════════════════════════════════════════
    //  helper method للاستخدام السريع
    // ═══════════════════════════════════════════════════════════
    default Optional<StaffSalary> findCurrentEffectiveSalary(
            Integer staffId, LocalDate date) {
        List<StaffSalary> results = findEffectiveSalaries(
                staffId, date, org.springframework.data.domain.PageRequest.of(0, 1));
        return results.isEmpty() ? Optional.empty() : Optional.of(results.get(0));
    }

    // ═══════════════════════════════════════════════════════════
    //  الراتب اللي عنده isCurrent=true (للتوافق مع الكود القديم)
    // ═══════════════════════════════════════════════════════════
    Optional<StaffSalary> findByStaff_StaffIdAndIsCurrentTrue(Integer staffId);

    // ═══════════════════════════════════════════════════════════
    //  كل رواتب موظف (مرتبة تنازلياً)
    // ═══════════════════════════════════════════════════════════
    List<StaffSalary> findByStaff_StaffIdOrderByEffectiveDateDesc(Integer staffId);

    boolean existsByStaff_StaffIdAndIsCurrentTrue(Integer staffId);

    // ═══════════════════════════════════════════════════════════
    //  التحقق من وجود راتب بنفس التاريخ لنفس الموظف
    // ═══════════════════════════════════════════════════════════
    boolean existsByStaff_StaffIdAndEffectiveDate(Integer staffId, LocalDate effectiveDate);

    // ═══════════════════════════════════════════════════════════
    //  جلب الراتب بنفس التاريخ لنفس الموظف (للـ upsert)
    // ═══════════════════════════════════════════════════════════
    Optional<StaffSalary> findByStaff_StaffIdAndEffectiveDate(
            Integer staffId, LocalDate effectiveDate);

    // ═══════════════════════════════════════════════════════════
    //  الراتب اللي ه يبدأ في المستقبل (مجدول)
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT s FROM StaffSalary s
        WHERE s.staff.staffId = :staffId
          AND s.effectiveDate > :today
        ORDER BY s.effectiveDate ASC
    """)
    List<StaffSalary> findFutureSalaries(
            @Param("staffId") Integer staffId,
            @Param("today") LocalDate today);

    // ═══════════════════════════════════════════════════════════
    //  إلغاء current من كل الرواتب (تُستخدم بحذر)
    // ═══════════════════════════════════════════════════════════
    @Modifying
    @Transactional
    @Query("""
        UPDATE StaffSalary s 
        SET s.isCurrent = false 
        WHERE s.staff.staffId = :staffId 
          AND s.isCurrent = true
    """)
    void setAllSalariesToNotCurrent(@Param("staffId") Integer staffId);

    // ═══════════════════════════════════════════════════════════
    //  ✅ جديد: جلب كل الرواتب الحالية لمجموعة موظفين (Batch Query)
    //  بدل N+1 requests
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT s FROM StaffSalary s
        JOIN FETCH s.staff st
        WHERE st.staffId IN :staffIds
          AND s.effectiveDate = (
              SELECT MAX(s2.effectiveDate) FROM StaffSalary s2
              WHERE s2.staff.staffId = st.staffId
                AND s2.effectiveDate <= :today
          )
    """)
    List<StaffSalary> findCurrentSalariesByStaffIds(
            @Param("staffIds") Collection<Integer> staffIds,
            @Param("today") LocalDate today);
}