package com.general.surgerycenter.staff.service;

import com.general.surgerycenter.staff.dto.StaffRequestDTO;
import com.general.surgerycenter.staff.dto.StaffResponseDTO;
import com.general.surgerycenter.staff.entity.Qualification;
import com.general.surgerycenter.staff.entity.StaffType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface StaffService {

    // ===================== العمليات الأساسية =====================
    StaffResponseDTO saveStaff(StaffRequestDTO dto);
    StaffResponseDTO updateStaff(Integer id, StaffRequestDTO dto);
    void deleteStaff(Integer id);
    void hardDeleteStaff(Integer id);
    StaffResponseDTO getStaffById(Integer id);

    // ✅ paginated
    Page<StaffResponseDTO> getAllStaff(Pageable pageable);

    // ===================== عمليات بحث مخصصة =====================
    List<StaffResponseDTO> getActiveStaff();
    List<StaffResponseDTO> getStaffByType(StaffType staffType);
    List<StaffResponseDTO> getStaffByTypeAndActive(StaffType staffType, Boolean isActive);

    // ===================== عمليات التحقق من الفريدية =====================
    boolean existsByNationalId(String nationalId);
    boolean existsByPhone(String phone);

    // ===================== البحث الديناميكي الكامل — paginated =====================
    Page<StaffResponseDTO> searchStaff(
            Integer id,
            String name,
            String phone,
            String nationalId,
            LocalDate dateOfBirth,
            StaffType staffType,
            BigDecimal minMorningSalary,
            BigDecimal minMidSalary,
            BigDecimal minNightSalary,
            Boolean isActive,
            Qualification qualification,
            String syndicateNumber,
            LocalDate hireDateFrom,
            LocalDate hireDateTo,
            String emergencyContactName,
            String emergencyContactPhone,
            LocalDate licenseExpiryFrom,
            LocalDate licenseExpiryTo,
            Integer fromAge,
            Integer toAge,
            Pageable pageable
    );

    // ===================== الطاقم الطبي — paginated =====================
    Page<StaffResponseDTO> getMedicalStaff(Pageable pageable);
}