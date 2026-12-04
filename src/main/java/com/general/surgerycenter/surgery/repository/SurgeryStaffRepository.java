package com.general.surgerycenter.surgery.repository;

import com.general.surgerycenter.surgery.entity.SurgeryStaff;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface SurgeryStaffRepository extends JpaRepository<SurgeryStaff, Integer> {

    // ✅ LEFT JOIN FETCH — لأن staff أو doctor ممكن يكون null
    @Query("SELECT ss FROM SurgeryStaff ss " +
            "LEFT JOIN FETCH ss.staff " +
            "LEFT JOIN FETCH ss.doctor " +
            "WHERE ss.surgery.surgeryId = :surgeryId")
    List<SurgeryStaff> findBySurgerySurgeryId(@Param("surgeryId") Integer surgeryId);

    // ✅ مسح الطاقم عند حذف العملية
    //    clearAutomatically + flushAutomatically لتفريغ الـ persistence context
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM SurgeryStaff ss WHERE ss.surgery.surgeryId = :surgeryId")
    void deleteBySurgerySurgeryId(@Param("surgeryId") Integer surgeryId);

    // ✅ هل فيه دكتور معين مسجّل كعضو في طاقم العملية؟
    boolean existsBySurgerySurgeryIdAndDoctorDoctorId(Integer surgeryId, Integer doctorId);
}