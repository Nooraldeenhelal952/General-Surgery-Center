package com.general.surgerycenter.surgery.service;

import com.general.surgerycenter.surgery.dto.SurgeryTypeRequestDTO;
import com.general.surgerycenter.surgery.dto.SurgeryTypeResponseDTO;

import java.util.List;

public interface SurgeryTypeService {
    SurgeryTypeResponseDTO createSurgeryType(SurgeryTypeRequestDTO dto);
    SurgeryTypeResponseDTO updateSurgeryType(Integer id, SurgeryTypeRequestDTO dto);
    void deleteSurgeryType(Integer id);
    SurgeryTypeResponseDTO getSurgeryTypeById(Integer id);
    List<SurgeryTypeResponseDTO> getAllSurgeryTypes();
    List<SurgeryTypeResponseDTO> getActiveSurgeryTypesBySpecialization(Integer specializationId);
    void hardDeleteSurgeryType(Integer id);
    SurgeryTypeResponseDTO toggleSurgeryTypeStatus(Integer id);

    // ✨ أنواع التخدير النشطة
    List<SurgeryTypeResponseDTO> getAnesthesiaTypes();

    // ✨ جديد — أنواع العمليات الجراحية (يستبعد تخصص التخدير)
    List<SurgeryTypeResponseDTO> getSurgicalTypes();
}