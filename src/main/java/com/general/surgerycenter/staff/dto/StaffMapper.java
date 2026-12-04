package com.general.surgerycenter.staff.dto;

import com.general.surgerycenter.staff.entity.Staff;
import org.springframework.beans.BeanUtils;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.Period;

@Component
public class StaffMapper {

    // 1. تحويل DTO الطلب -> Entity (للتخزين)
    public Staff toEntity(StaffRequestDTO dto) {
        if (dto == null) {
            return null;
        }
        Staff staff = new Staff();
        BeanUtils.copyProperties(dto, staff);
        return staff;
    }

    // 2. تحويل Entity -> DTO الرد (للرد على العميل)
    public StaffResponseDTO toResponseDTO(Staff entity) {
        if (entity == null) {
            return null;
        }
        StaffResponseDTO dto = new StaffResponseDTO();
        BeanUtils.copyProperties(entity, dto);

        // ✨ حساب العمر
        if (entity.getStaffDateOfBirth() != null) {
            dto.setAge(Period.between(
                    entity.getStaffDateOfBirth(),
                    LocalDate.now()
            ).getYears());
        }

        // ✨ حساب مدة الخدمة
        if (entity.getHireDate() != null) {
            dto.setYearsOfService(Period.between(
                    entity.getHireDate(),
                    LocalDate.now()
            ).getYears());
        }

        return dto;
    }

    // 3. تحديث Entity موجود من DTO (التحديث الجزئي)
    public void updateEntityFromDTO(StaffRequestDTO dto, Staff existingStaff) {
        if (dto == null || existingStaff == null) {
            return;
        }

        if (dto.getStaffFullName() != null) {
            existingStaff.setStaffFullName(dto.getStaffFullName());
        }
        if (dto.getStaffPhone() != null) {
            existingStaff.setStaffPhone(dto.getStaffPhone());
        }
        if (dto.getStaffNationalID() != null) {
            existingStaff.setStaffNationalID(dto.getStaffNationalID());
        }
        if (dto.getStaffAddress() != null) {
            existingStaff.setStaffAddress(dto.getStaffAddress());
        }
        if (dto.getStaffDateOfBirth() != null) {
            existingStaff.setStaffDateOfBirth(dto.getStaffDateOfBirth());
        }
        if (dto.getStaffGender() != null) {
            existingStaff.setStaffGender(dto.getStaffGender());
        }
        if (dto.getStaffType() != null) {
            existingStaff.setStaffType(dto.getStaffType());
        }
        if (dto.getIsActive() != null) {
            existingStaff.setIsActive(dto.getIsActive());
        }

        // ═══════════════════════════════════════════════════════════
        //  ✨ الحقول الجديدة
        // ═══════════════════════════════════════════════════════════
        if (dto.getQualification() != null) {
            existingStaff.setQualification(dto.getQualification());
        }
        if (dto.getEmergencyContactName() != null) {
            existingStaff.setEmergencyContactName(dto.getEmergencyContactName());
        }
        if (dto.getEmergencyContactPhone() != null) {
            existingStaff.setEmergencyContactPhone(dto.getEmergencyContactPhone());
        }
        if (dto.getSyndicateNumber() != null) {
            existingStaff.setSyndicateNumber(dto.getSyndicateNumber());
        }
        if (dto.getLicenseExpiryDate() != null) {
            existingStaff.setLicenseExpiryDate(dto.getLicenseExpiryDate());
        }
        if (dto.getHireDate() != null) {
            existingStaff.setHireDate(dto.getHireDate());
        }
    }
}