package com.general.surgerycenter.surgery.dto;

import com.general.surgerycenter.doctor.entity.Specialization;
import com.general.surgerycenter.surgery.entity.SurgeryType;
import org.springframework.stereotype.Component;

@Component
public class SurgeryTypeMapper {

    public SurgeryType toEntity(SurgeryTypeRequestDTO dto, Specialization specialization) {
        if (dto == null) return null;
        return SurgeryType.builder()
                .surgeryTypeName(dto.getSurgeryTypeName())
                .specialization(specialization)
                .isActive(dto.getIsActive() != null ? dto.getIsActive() : true)
                .build();
    }

    public SurgeryTypeResponseDTO toResponseDTO(SurgeryType entity) {
        if (entity == null) return null;
        return SurgeryTypeResponseDTO.builder()
                .surgeryTypeId(entity.getSurgeryTypeId())
                .surgeryTypeName(entity.getSurgeryTypeName())
                .specializationId(entity.getSpecialization() != null ? entity.getSpecialization().getId() : null)
                .specializationName(entity.getSpecialization() != null ? entity.getSpecialization().getName() : null)
                .isActive(entity.getIsActive())
                .build();
    }
}