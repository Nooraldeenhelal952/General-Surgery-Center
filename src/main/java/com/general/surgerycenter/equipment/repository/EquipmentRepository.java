package com.general.surgerycenter.equipment.repository;

import com.general.surgerycenter.equipment.entity.Equipment;
import com.general.surgerycenter.equipment.entity.EquipmentStatus;
import org.springframework.data.domain.Pageable;                       // ✅ ضروري
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;                  // ✅ ضروري
import org.springframework.data.repository.query.Param;                // ✅ ضروري
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface EquipmentRepository extends JpaRepository<Equipment, Integer>,
        JpaSpecificationExecutor<Equipment> {

    List<Equipment> findByStatus(EquipmentStatus status);

    // دوال التحقق من التكرار
    boolean existsByEquipmentName(String equipmentName);
    boolean existsByEquipmentNameAndEquipmentIdNot(String equipmentName, Integer equipmentId);

    // اختياري: منع تكرار الرقم التسلسلي أيضاً
    boolean existsBySerialNumber(String serialNumber);
    boolean existsBySerialNumberAndEquipmentIdNot(String serialNumber, Integer equipmentId);

    // ═══════════════════════════════════════════════════════════
    //  ✅ Search-lite للـ autocomplete
    // ═══════════════════════════════════════════════════════════
    @Query("""
        SELECT e FROM Equipment e
        WHERE e.status = com.general.surgerycenter.equipment.entity.EquipmentStatus.Working
          AND LOWER(e.equipmentName) LIKE LOWER(CONCAT('%', :query, '%'))
        ORDER BY e.equipmentName
    """)
    List<Equipment> searchLite(@Param("query") String query, Pageable pageable);
}