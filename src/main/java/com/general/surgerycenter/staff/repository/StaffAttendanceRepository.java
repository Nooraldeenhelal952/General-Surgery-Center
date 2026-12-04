package com.general.surgerycenter.staff.repository;

import com.general.surgerycenter.staff.entity.ShiftType;
import com.general.surgerycenter.staff.entity.StaffAttendance;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Repository
public interface StaffAttendanceRepository extends JpaRepository<StaffAttendance, Integer> {

    boolean existsByStaff_StaffIdAndAttendanceDateAndShiftType(
            Integer staffId, LocalDate attendanceDate, ShiftType shiftType);

    // ✅ JOIN FETCH createdBy لتجنب N+1 في mapToDTO
    // ManyToOne فقط — آمن مع pagination (مش collection)
    @Query(value = """
        SELECT a FROM StaffAttendance a
        LEFT JOIN FETCH a.createdBy
        WHERE a.staff.staffId = :staffId
          AND a.attendanceDate BETWEEN :from AND :to
        ORDER BY a.attendanceDate DESC, a.attendanceId DESC
    """,
            countQuery = """
        SELECT COUNT(a) FROM StaffAttendance a
        WHERE a.staff.staffId = :staffId
          AND a.attendanceDate BETWEEN :from AND :to
    """)
    Page<StaffAttendance> findByStaffAndDateRange(
            @Param("staffId") Integer staffId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to,
            Pageable pageable);

    @Query("""
        SELECT COALESCE(SUM(a.shiftPrice), 0)
        FROM StaffAttendance a
        WHERE a.staff.staffId = :staffId
          AND a.attendanceDate BETWEEN :from AND :to
    """)
    BigDecimal sumEarnings(
            @Param("staffId") Integer staffId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(DISTINCT a.attendanceDate)
        FROM StaffAttendance a
        WHERE a.staff.staffId = :staffId
          AND a.attendanceDate BETWEEN :from AND :to
    """)
    long countDistinctDays(
            @Param("staffId") Integer staffId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(a)
        FROM StaffAttendance a
        WHERE a.staff.staffId = :staffId
          AND a.attendanceDate BETWEEN :from AND :to
    """)
    long countShifts(
            @Param("staffId") Integer staffId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(a)
        FROM StaffAttendance a
        WHERE a.staff.staffId = :staffId
          AND a.attendanceDate BETWEEN :from AND :to
          AND a.flagged = true
    """)
    long countFlagged(
            @Param("staffId") Integer staffId,
            @Param("from") LocalDate from,
            @Param("to") LocalDate to);

    @Query("""
        SELECT COALESCE(SUM(a.shiftPrice), 0)
        FROM StaffAttendance a
        WHERE a.attendanceDate BETWEEN :from AND :to
    """)
    BigDecimal sumAllEarnings(@Param("from") LocalDate from,
                              @Param("to") LocalDate to);

    @Query("""
        SELECT COUNT(a)
        FROM StaffAttendance a
        WHERE a.attendanceDate BETWEEN :from AND :to
    """)
    long countAllShifts(@Param("from") LocalDate from,
                        @Param("to") LocalDate to);

    @Query(value = """
        SELECT a FROM StaffAttendance a
        JOIN FETCH a.staff s
        LEFT JOIN FETCH a.createdBy
        WHERE a.attendanceDate BETWEEN :from AND :to
        ORDER BY a.attendanceDate DESC, a.attendanceId DESC
    """,
            countQuery = """
        SELECT COUNT(a) FROM StaffAttendance a
        WHERE a.attendanceDate BETWEEN :from AND :to
    """)
    Page<StaffAttendance> findAllBetween(@Param("from") LocalDate from,
                                         @Param("to") LocalDate to,
                                         Pageable pageable);

    @Query("""
        SELECT YEAR(a.attendanceDate), MONTH(a.attendanceDate),
               COALESCE(SUM(a.shiftPrice), 0), COUNT(a)
        FROM StaffAttendance a
        WHERE a.attendanceDate BETWEEN :from AND :to
        GROUP BY YEAR(a.attendanceDate), MONTH(a.attendanceDate)
        ORDER BY YEAR(a.attendanceDate), MONTH(a.attendanceDate)
    """)
    List<Object[]> sumByMonth(@Param("from") LocalDate from,
                              @Param("to") LocalDate to);

    @Modifying
    @Transactional
    @Query("DELETE FROM StaffAttendance a WHERE a.staff.staffId = :staffId")
    void deleteByStaffId(@Param("staffId") Integer staffId);

    @Modifying
    @Transactional
    @Query("UPDATE StaffAttendance a SET a.createdBy = null WHERE a.createdBy.userId = :userId")
    void nullifyCreatedByForUser(@Param("userId") Integer userId);
}