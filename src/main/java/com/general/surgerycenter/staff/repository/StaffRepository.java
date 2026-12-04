package com.general.surgerycenter.staff.repository;

import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface StaffRepository extends JpaRepository<Staff, Integer>,
        JpaSpecificationExecutor<Staff> {

    // ═══════════════════════════════════════════════════════
    //  التحقق من الوجود
    // ═══════════════════════════════════════════════════════

    boolean existsByStaffNationalID(String nationalId);
    boolean existsByStaffPhone(String phone);

    // ═══════════════════════════════════════════════════════
    //  البحث بـ Field واحد
    // ═══════════════════════════════════════════════════════

    Optional<Staff> findByStaffNationalID(String staffNationalID);
    Optional<Staff> findByStaffPhone(String staffPhone);   // ← ✨ جديد

    // ═══════════════════════════════════════════════════════
    //  البحث بـ Status / Type
    // ═══════════════════════════════════════════════════════

    List<Staff> findByIsActiveTrue();
    List<Staff> findByStaffType(StaffType staffType);
    List<Staff> findByStaffTypeAndIsActive(StaffType staffType, Boolean isActive);
    List<Staff> findByStaffTypeInOrderByStaffIdAsc(Collection<StaffType> types);
}