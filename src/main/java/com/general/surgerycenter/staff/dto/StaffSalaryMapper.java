package com.general.surgerycenter.staff.dto;

import com.general.surgerycenter.staff.dto.StaffSalaryRequestDTO;
import com.general.surgerycenter.staff.dto.StaffSalaryResponseDTO;
import com.general.surgerycenter.staff.entity.Staff;
import com.general.surgerycenter.staff.entity.StaffSalary;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

@Component
public class StaffSalaryMapper {

    public StaffSalary toEntity(StaffSalaryRequestDTO dto, Staff staff) {
        if (dto == null || staff == null) {
            return null;
        }

        return StaffSalary.builder()
                .staff(staff)
                .shiftMorningSalary(dto.getShiftMorningSalary())
                .shiftMidSalary(dto.getShiftMidSalary())
                .shiftNightSalary(dto.getShiftNightSalary())
                .effectiveDate(dto.getEffectiveDate() != null ? dto.getEffectiveDate() : LocalDate.now())
                .isCurrent(dto.getIsCurrent() != null ? dto.getIsCurrent() : false)
                .build();
    }

    public StaffSalaryResponseDTO toResponseDTO(StaffSalary entity) {
        if (entity == null) {
            return null;
        }

        return new StaffSalaryResponseDTO(
                entity.getStaffSalaryId(),
                entity.getStaff().getStaffId(),
                entity.getStaff().getStaffFullName(),
                entity.getShiftMorningSalary(),
                entity.getShiftMidSalary(),
                entity.getShiftNightSalary(),
                entity.getEffectiveDate(),
                entity.getIsCurrent()
        );
    }

    // دالة لتحديث الراتب الحالي (تستخدم عند إضافة راتب جديد وجعله هو الحالي)
    public void updateEntityFromDTO(StaffSalaryRequestDTO dto, StaffSalary existingSalary) {
        if (dto == null || existingSalary == null) {
            return;
        }

        if (dto.getShiftMorningSalary() != null) {
            existingSalary.setShiftMorningSalary(dto.getShiftMorningSalary());
        }
        if (dto.getShiftMidSalary() != null) {
            existingSalary.setShiftMidSalary(dto.getShiftMidSalary());
        }
        if (dto.getShiftNightSalary() != null) {
            existingSalary.setShiftNightSalary(dto.getShiftNightSalary());
        }
        if (dto.getEffectiveDate() != null) {
            existingSalary.setEffectiveDate(dto.getEffectiveDate());
        }
        if (dto.getIsCurrent() != null) {
            existingSalary.setIsCurrent(dto.getIsCurrent());
        }
    }
}