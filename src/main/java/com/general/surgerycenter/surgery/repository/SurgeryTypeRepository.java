package com.general.surgerycenter.surgery.repository;

import com.general.surgerycenter.surgery.entity.SurgeryType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface SurgeryTypeRepository extends JpaRepository<SurgeryType, Integer>,
        JpaSpecificationExecutor<SurgeryType> {

    Optional<SurgeryType> findBySurgeryTypeNameIgnoreCase(String name);

    List<SurgeryType> findBySpecialization_IdAndIsActiveTrue(Integer specializationId);

    boolean existsBySurgeryTypeNameIgnoreCaseAndSpecialization_Id(String name, Integer specializationId);

    boolean existsBySurgeryTypeNameIgnoreCaseAndSpecialization_IdAndSurgeryTypeIdNot(
            String name, Integer specializationId, Integer surgeryTypeId);

    // ✨ إصلاح: specialization.name (مش specializationName)
    @Query("""
        SELECT st FROM SurgeryType st
        WHERE st.specialization.name = 'تخدير'
          AND st.isActive = true
        ORDER BY st.surgeryTypeName ASC
    """)
    List<SurgeryType> findAllActiveAnesthesiaTypes();
    // ✨ جديد — أنواع العمليات الجراحية فقط (يستبعد تخصص "تخدير")
    @Query("""
    SELECT st FROM SurgeryType st
    WHERE st.isActive = true
      AND (st.specialization.name IS NULL OR st.specialization.name <> 'تخدير')
    ORDER BY st.surgeryTypeName ASC
""")
    List<SurgeryType> findAllActiveSurgicalTypes();
}